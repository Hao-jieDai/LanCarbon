import { syncReceipt } from "../shared/syncReceipt";
import { checkPresentationSync } from "../shared/library";
import { CHUNK, fileRefs, fromBase64, sha256, toBase64, validateData, type TabletData } from "./model";
import type { TabletStorage } from "./storage";
export interface SyncWire {
  send(text: string): void; close(): void;
  onData?: (text: string) => void; onClose?: () => void;
}
interface Message { id: number; action?: string; value?: unknown; error?: string }
/** Guest side of the existing Windows sync RPC; the desktop remains merge coordinator. */
export class TabletSync {
  private seq = 0; private tail = ""; private closed = false;
  private pending = new Map<number, { done: (v: unknown) => void; fail: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  private queue: Promise<unknown> = Promise.resolve();
  private shutdown: Promise<void> = Promise.resolve();
  private session?: { data: TabletData; staged?: TabletData; committed?: boolean; source?: { hash: string; bytes: Uint8Array }; refs: Map<string, { hash: string; size: number }> };
  constructor(private wire: SyncWire, private store: TabletStorage, private hooks: { flush(): Promise<void>; locked(value: boolean): void; finished(message: string, completedAt?: string): Promise<void> }) {
    wire.onData = text => this.receive(text);
    wire.onClose = () => this.disconnect();
  }
  private send(message: Message) { if (this.closed) throw Error("Device disconnected"); this.wire.send(JSON.stringify(message) + "\n"); }
  private request(action: string, value?: unknown): Promise<unknown> {
    return new Promise((done, fail) => {
      const id = ++this.seq, timer = setTimeout(() => this.disconnect(), 180000);
      this.pending.set(id, { done, fail, timer });
      try { this.send({ id, action, value }); } catch { this.disconnect(); }
    });
  }
  trigger() { return this.request("trigger"); }
  disconnect(): Promise<void> {
    if (this.closed) return this.shutdown; this.closed = true; this.wire.close();
    for (const task of this.pending.values()) { clearTimeout(task.timer); task.fail(Error("Disconnected; reconnect and retry sync")); } this.pending.clear();
    // Wait for any atomic commit already underway before unlocking the editor.
    this.shutdown = this.queue.catch(() => {}).then(async () => { if (!this.session) return; this.session = undefined; this.hooks.locked(false); await this.hooks.finished("Disconnected; saved local content is retained."); }).catch(() => { this.hooks.locked(false); });
    return this.shutdown;
  }
  private receive(text: string) {
    if (this.closed) return;
    this.tail += text; if (this.tail.length > 96 * 1024 * 1024) { this.disconnect(); return; }
    let end: number;
    while ((end = this.tail.indexOf("\n")) >= 0) {
      const line = this.tail.slice(0, end); this.tail = this.tail.slice(end + 1);
      try {
        const m = JSON.parse(line) as Message; if (!Number.isSafeInteger(m.id)) throw Error("Invalid message");
        if (m.action) {
          const job = m.action === "chunk" ? this.handle(m.action, m.value) : this.queue.then(() => this.handle(m.action!, m.value));
          if (m.action !== "chunk") this.queue = job.catch(() => undefined);
          void job.then(value => this.send({ id: m.id, value }), e => this.send({ id: m.id, error: e instanceof Error ? e.message : "Sync failed" })).catch(() => this.disconnect());
        } else {
          const task = this.pending.get(m.id); if (task) { this.pending.delete(m.id); clearTimeout(task.timer); if (m.error) task.fail(Error(m.error)); else task.done(m.value); }
        }
      } catch { this.disconnect(); return; }
    }
  }
  private async handle(action: string, value: unknown): Promise<unknown> {
    if (this.closed) throw Error("Disconnected");
    if (action === "begin") {
      if (this.session) throw Error("Sync already running");
      this.hooks.locked(true);
      try {
        await this.hooks.flush();
        const data = await this.store.load();
        checkPresentationSync(data.documents, (value as { pptx?: boolean } | undefined)?.pptx === true);
        const workspace = await this.store.identity();
        this.session = { data, refs: new Map([...fileRefs(data).values()].map(v => [v.hash, v])) };
        return { data, workspace, pptx: true, syncReceipt: true };
      }
      catch (e) { this.hooks.locked(false); throw e; }
    }
    if (action === "end") {
      if (!this.session) return;
      const receipt = this.session.committed ? syncReceipt(value) : undefined;
      this.session = undefined; this.hooks.locked(false);
      await this.hooks.finished(receipt?.message ?? (typeof value === "string" ? value : "Sync finished"), receipt?.completedAt); return;
    }
    const s = this.session; if (!s) throw Error("No active sync");
    if (action === "chunk") {
      const v = value as { hash: string; offset: number }, ref = s.refs.get(v.hash);
      if (!ref || !Number.isSafeInteger(v.offset) || v.offset < 0 || v.offset >= ref.size || v.offset % CHUNK) throw Error("Invalid attachment chunk");
      const bytes = s.source?.hash === v.hash ? s.source.bytes : await this.store.blob(v.hash); if (!bytes || bytes.length !== ref.size) throw Error("Missing attachment");
      s.source = { hash: v.hash, bytes };
      return toBase64(bytes.subarray(v.offset, v.offset + CHUNK));
    }
    if (action === "stage") {
      validateData(value);
      for (const { hash, size } of fileRefs(value).values()) {
        const existing = await this.store.blob(hash);
        if (existing?.length === size && await sha256(existing) === hash) continue;
        const bytes = new Uint8Array(size);
        for (let offset = 0; offset < size; offset += CHUNK) {
          const reply = await this.request("chunk", { hash, offset }); if (typeof reply !== "string") throw Error("Invalid attachment reply");
          const part = fromBase64(reply); if (part.length !== Math.min(CHUNK, size - offset)) throw Error("Incomplete attachment"); bytes.set(part, offset);
        }
        await this.store.putBlob(hash, bytes);
      }
      if (this.closed) throw Error("Disconnected"); s.staged = structuredClone(value); return;
    }
    if (action === "commit") {
      if (!s.staged) throw Error("No staged workspace");
      if (JSON.stringify(await this.store.load()) !== JSON.stringify(s.data)) throw Error("Local content changed; retry sync");
      await this.store.save(s.staged); s.committed = true; return;
    }
    throw Error("Unsupported sync operation");
  }
}
