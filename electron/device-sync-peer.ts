import { checkPresentationSync } from "../src/shared/library";
import { SyncHistory } from "./sync-history";
import { syncReceipt, type SyncReceipt } from "../src/shared/syncReceipt";
import tls from "node:tls";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { promises as fs } from "node:fs";
import { randomBytes, randomUUID } from "node:crypto";
import type { NotesStore } from "./storage";
import { withAssetCatalog } from "./asset-catalog-lock";
import { digest, managedDirectory, managedFile, writeManaged } from "./resource-files";
import { applyData, files, hashText, hashes, inventory, mergeData, snapshot, type Roots, type SyncData } from "./device-sync-data";
const PORT = 45837, CHUNK = 512 * 1024;
const tlsOptions = { minVersion: "TLSv1.2" as const, maxVersion: "TLSv1.2" as const, ciphers: "ECDHE-PSK-CHACHA20-POLY1305:PSK-AES128-CBC-SHA" };
const reason = (e: unknown) => e instanceof Error ? e.message : String(e);
const timeout = 180000;
interface Pair {
  role: "host" | "guest";
  secret: string;
  host?: string;
  port: number;
}
type Progress = () => void;
type Wire = (action: string, value: any, progress: Progress) => Promise<any>;
const progressStages = new Set(["begin", "stage", "commit", "end"]);
const phaseNames: Record<string, string> = {
  begin: "preparing the workspace", stage: "checking and transferring files", commit: "saving changes",
  end: "finishing sync", trigger: "starting sync", chunk: "receiving a file block"
};
class Channel {
  private pending = new Map<number, {
    action: string;
    done: (v: any) => void;
    fail: (e: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }>();
  private sequence = 0;
  constructor(private readonly socket: tls.TLSSocket, handle: Wire, closed: () => void) {
    let tail: Buffer[] = [], size = 0;
    socket.on("error", () => socket.destroy());
    socket.setKeepAlive(true, 15000);
    socket.on("close", () => { for (const item of this.pending.values()) {
      clearTimeout(item.timer);
      item.fail(Error("Device disconnected. Sync again after reconnecting."));
    } this.pending.clear(); closed(); });
    socket.on("data", (chunk: Buffer) => {
      let pos = 0;
      while (pos < chunk.length) {
        const end = chunk.indexOf(10, pos), piece = chunk.subarray(pos, end < 0 ? chunk.length : end);
        size += piece.length;
        if (size > 96 * 1024 * 1024) {
          socket.destroy();
          return;
        }
        tail.push(piece);
        if (end < 0)
          break;
        try {
          const msg = JSON.parse(Buffer.concat(tail, size).toString());
          tail = [];
          size = 0;
          if (!Number.isSafeInteger(msg.id))
            throw Error("Invalid message.");
          // Progress is never a final response. Only a matching, standalone frame
          // extends the idle deadline for an outstanding phase.
          if ("progress" in msg) {
            const waiter = this.pending.get(msg.id);
            if (msg.progress === true && Object.keys(msg).length === 2 && waiter && progressStages.has(waiter.action))
              waiter.timer.refresh();
          }
          else if (typeof msg.action === "string") {
            let reported = Date.now();
            const report = () => {
              if (socket.destroyed || Date.now() - reported < 10000) return;
              reported = Date.now();
              this.send({ id: msg.id, progress: true });
            };
            void handle(msg.action, msg.value, report).then(v => {
              // Older guests request blocks during stage but cannot report progress explicitly.
              if (msg.action === "chunk") for (const waiter of this.pending.values())
                if (waiter.action === "stage") waiter.timer.refresh();
              this.send({ id: msg.id, value: v });
            }, e => this.send({ id: msg.id, error: reason(e) })).catch(() => socket.destroy());
          }
          else {
            const waiter = this.pending.get(msg.id);
            if (waiter) {
              clearTimeout(waiter.timer);
              this.pending.delete(msg.id);
              if (msg.error)
                waiter.fail(Error(msg.error));
              else
                waiter.done(msg.value);
            }
          }
        }
        catch {
          socket.destroy();
          return;
        }
        pos = end + 1;
      }
    });
  }
  private send(message: unknown) {
    if (this.socket.destroyed)
      throw Error("Device is disconnected.");
    const json = JSON.stringify(message);
    if (Buffer.byteLength(json) > 96 * 1024 * 1024)
      throw Error("Sync metadata exceeds the connection limit.");
    this.socket.write(json + "\n");
  }
  request(action: string, value?: unknown): Promise<any> {
    const id = ++this.sequence;
    return new Promise((done, fail) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        fail(Error("Device did not respond for 3 minutes while " + phaseNames[action] + ". Reconnect and retry."));
        this.socket.destroy();
      }, timeout);
      this.pending.set(id, { action, done, fail, timer });
      try {
        this.send({ id, action, value });
      }
      catch (e) {
        clearTimeout(timer);
        this.pending.delete(id);
        fail(e);
      }
    });
  }
  close() { this.socket.destroy(); }
}
type Session = {
  roots: Roots;
  store: NotesStore;
  before: Awaited<ReturnType<typeof snapshot>>;
  blobs: Awaited<ReturnType<typeof inventory>>;
  directory: string;
  target?: SyncData;
  committed?: boolean;
  receiptSaved?: boolean;
};
export interface DeviceSyncHooks {
  acquire?(): () => void;
  location(): {
    roots: Roots;
    store: NotesStore;
  };
  flush(): Promise<void>;
  settle(): Promise<void>;
  finished(receiptSaved: boolean): void;
  encrypt(text: string): Promise<Buffer>;
  decrypt(bytes: Buffer): Promise<string>;
}
async function removeAbandonedTransfers(root: string) {
  for (const entry of await fs.readdir(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^incoming-[A-Za-z0-9]{6}$/.test(entry.name)) continue;
    const dir = path.join(root, entry.name);
    const owner = await fs.readFile(path.join(dir, "owner.pid"), "utf8").catch(() => "");
    if (!/^[1-9]\d{0,9}$/.test(owner)) continue;
    try { process.kill(Number(owner), 0); continue; }
    catch (e) { if ((e as NodeJS.ErrnoException).code !== "ESRCH") continue; }
    const files = await fs.readdir(dir, { withFileTypes: true });
    if (!files.every(f => f.isFile() && (f.name === "owner.pid" || /^[a-f0-9]{64}$/.test(f.name)))) continue;
    for (const file of files) await fs.unlink(path.join(dir, file.name));
    await fs.rmdir(dir);
  }
}
export class DeviceSyncPeer {
  private pair?: Pair;
  private peer?: Channel;
  private server?: tls.Server;
  private connecting?: tls.TLSSocket;
  private retry?: ReturnType<typeof setTimeout>;
  private session?: Session;
  private active = false;
  private preparing = false;
  private epoch = 0;
  private guestQueue: Promise<unknown> = Promise.resolve();
  private release?: () => void;
  private last = "";
  private networking = "";
  constructor(private readonly config: string, private readonly hooks: DeviceSyncHooks, private readonly port = PORT, historyName = "windows") { this.history = new SyncHistory(config, "sync-history-" + historyName + ".json"); }
  private history: SyncHistory;
  async clearHistory() { await this.history.clear(); }
  status() {
    const addresses = Object.values(os.networkInterfaces()).flat().filter(a => a && !a.internal && a.family === "IPv4").map(a => a!.address);
    return { role: this.pair?.role ?? "off", connected: !!this.peer, busy: this.active || this.preparing || !!this.session, message: this.last || this.networking, lastSuccessAt: this.history.get(this.hooks.location().roots.data),
      invites: this.pair?.role === "host" ? addresses.map(ip => "LC1:" + ip + ":" + this.port + ":" + this.pair!.secret) : [] };
  }
  async restore() {
    try {
      const bytes = await fs.readFile(path.join(this.config, "device-pair.bin"));
      const p = JSON.parse(await this.hooks.decrypt(bytes));
      await this.configure(p, false);
    }
    catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT")
        this.networking = reason(e);
    }
  }
  async host() { await this.configure({ role: "host", secret: randomBytes(32).toString("hex"), port: this.port }, true); }
  async join(invite: string) {
    const [tag, host, port, key, ...rest] = String(invite).trim().split(":");
    if (tag !== "LC1" || net.isIP(host) !== 4 || rest.length || !/^[a-f0-9]{64}$/.test(key) || !/^\d+$/.test(port) || +port < 1 || +port > 65535)
      throw Error("Paste the complete invitation from the computer.");
    await this.configure({ role: "guest", host, port: +port, secret: key }, true);
  }
  private async configure(p: Pair, persist: boolean) {
    if (this.active || this.session || this.preparing)
      throw Error("Wait for the current sync to finish.");
    if (!/^[a-f0-9]{64}$/.test(p.secret) || !["host", "guest"].includes(p.role))
      throw Error("Invalid pairing.");
    this.close();
    this.pair = p;
    this.last = "";
    this.networking = "";
    if (p.role === "host") {
      const key = Buffer.from(p.secret, "hex");
      const server = tls.createServer({ ...tlsOptions, handshakeTimeout: 10000, pskCallback: (_socket, identity) => identity === "LanCarbon-1" ? key : null }, socket => {
        if (this.peer) {
          socket.destroy();
          return;
        }
        this.attach(socket);
      });
      server.maxConnections = 12;
      this.server = server;
      try {
        await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(this.port, "0.0.0.0", () => { server.removeListener("error", reject); resolve(); }); });
      }
      catch (e) {
        this.close();
        throw e;
      }
      server.on("error", e => { this.networking = reason(e); });
    }
    else
      this.connect();
    if (persist)
      try {
        await this.clearHistory();
        await writeManaged(this.config, "device-pair.bin", await this.hooks.encrypt(JSON.stringify(p)), true);
      }
      catch (e) {
        this.close();
        throw e;
      }
  }
  private connect() {
    const p = this.pair;
    if (p?.role !== "guest" || this.peer || this.connecting)
      return;
    const socket = tls.connect({ ...tlsOptions, host: p.host, port: p.port, rejectUnauthorized: false, pskCallback: () => ({ identity: "LanCarbon-1", psk: Buffer.from(p.secret, "hex") }) });
    this.connecting = socket;
    socket.setTimeout(10000, () => socket.destroy());
    socket.once("secureConnect", () => { socket.setTimeout(0); if (this.pair !== p) {
      socket.destroy();
      return;
    } this.connecting = undefined; this.attach(socket); });
    socket.on("error", e => { if (this.pair === p)
      this.networking = e.message; });
    socket.on("close", () => { if (this.connecting === socket)
      this.connecting = undefined; if (this.pair === p) {
      clearTimeout(this.retry);
      this.retry = setTimeout(() => this.connect(), 4000);
    } });
  }
  acceptTablet(socket: tls.TLSSocket, token: string) {
    if (this.peer || this.active || this.preparing || this.session) throw Error("Tablet session already in use.");
    this.pair = { role: "host", secret: token, port: this.port };
    this.attach(socket);
  }
  private attach(socket: tls.TLSSocket) {
    this.networking = "";
    this.last = "";
    let supportsProgress = false;
    const channel = new Channel(socket, (action, value, report) => {
      if (this.pair?.role !== "guest" || action === "chunk")
        return this.handle(action, value);
      // An old host would mistake a progress frame for the final reply.
      if (action === "begin") supportsProgress = value?.progress === true;
      const progress = supportsProgress ? report : undefined;
      const task = this.guestQueue.then(() => this.handle(action, value, progress));
      this.guestQueue = task.catch(() => undefined);
      return task;
    }, () => {
      if (this.peer !== channel)
        return;
      this.peer = undefined;
      this.epoch++;
      this.networking = "Device disconnected. Reconnect and sync again.";
      if (this.pair?.role === "guest") {
        this.last = this.networking;
        this.guestQueue = this.guestQueue.then(() => this.end()).catch(e => { this.last = reason(e); });
      }
    });
    this.peer = channel;
  }
  close() { this.pair = undefined; clearTimeout(this.retry); this.connecting?.destroy(); this.connecting = undefined; this.peer?.close(); this.peer = undefined; this.server?.close(); this.server = undefined; this.epoch++; }
  async forget() { if (this.active || this.preparing || this.session)
    throw Error("Sync is in progress."); this.close(); await fs.rm(path.join(this.config, "device-pair.bin"), { force: true }); await this.clearHistory(); this.last = ""; }
  private async begin(peerSupportsPptx: boolean, progress?: Progress) {
    if (this.preparing || this.session)
      throw Error("A sync is already in progress.");
    this.release = this.hooks.acquire?.();
    this.preparing = true;
    const epoch = this.epoch;
    try {
      await this.hooks.flush();
      await this.hooks.settle();
      progress?.();
      const { roots, store } = this.hooks.location();
      const before = await withAssetCatalog(roots.data, () => snapshot(roots, store));
      checkPresentationSync(before.data.documents, peerSupportsPptx);
      const blobs = await inventory(roots, before.data, progress);
      if (epoch !== this.epoch || !this.peer)
        throw Error("Device disconnected.");
      const root = await managedDirectory(roots.data, "DeviceSync");
      const workspace = await workspaceIdentity(root);
      await removeAbandonedTransfers(root);
      const directory = await fs.mkdtemp(path.join(root, "incoming-"));
      await fs.writeFile(path.join(directory, "owner.pid"), String(process.pid), { flag: "wx" });
      this.session = { roots, store, before, blobs, directory };
      return { data: before.data, workspace, pptx: true, syncReceipt: true, ...(progress && { progress: true }) };
    }
    catch (e) {
      this.release?.(); this.release = undefined;
      this.hooks.finished(false);
      throw e;
    }
    finally {
      this.preparing = false;
    }
  }
  private async end() {
    const session = this.session;
    this.session = undefined;
    if (session)
      try {
        await fs.rm(session.directory, { recursive: true, force: true });
      }
      finally {
        this.release?.(); this.release = undefined;
        this.hooks.finished(session.receiptSaved === true);
      }
  }
  private async stage(target: SyncData, progress?: Progress) {
    const session = this.session, peer = this.peer;
    if (!session || !peer)
      throw Error("No active sync.");
    for (const { hash, size } of files(target).values()) {
      if (session.blobs.has(hash))
        continue;
      const filename = path.join(session.directory, hash), handle = await fs.open(filename, "wx");
      try {
        for (let offset = 0; offset < size; offset += CHUNK) {
          const part = Buffer.from(await peer.request("chunk", { hash, offset }), "base64");
          if (part.length !== Math.min(CHUNK, size - offset))
            throw Error("Incomplete attachment.");
          await handle.writeFile(part);
        }
      }
      finally {
        await handle.close();
      }
      if (digest(await fs.readFile(filename)) !== hash)
        throw Error("Attachment verification failed.");
      session.blobs.set(hash, { filename, size });
    }
    // A move or replacement can invalidate a local source path during commit.
    const previous = files(session.before.data);
    for (const [name, ref] of files(target)) {
      if (previous.get(name)?.hash === ref.hash)
        continue;
      const blob = session.blobs.get(ref.hash)!;
      const staged = path.join(session.directory, ref.hash);
      if (blob.filename !== staged) {
        await fs.copyFile(blob.filename, staged);
        session.blobs.set(ref.hash, { filename: staged, size: ref.size });
        progress?.();
      }
    }
    session.target = target;
  }
  private async commit(progress?: Progress) {
    const s = this.session;
    if (!s?.target)
      throw Error("No staged sync.");
    await withAssetCatalog(s.roots.data, async () => {
      if (this.hooks.location().roots.data !== s.roots.data)
        throw Error("Data location changed during sync.");
      const fresh = await snapshot(s.roots, s.store);
      if (signature(fresh.data) !== signature(s.before.data))
        throw Error("The workspace changed during sync. Retry.");
      await inventory(s.roots, fresh.data, progress);
      if (signature(fresh.data) !== signature(s.target!))
        await applyData(s.roots, fresh, s.target!, s.blobs, progress);
      s.committed = true;
    });
  }
  private async handle(action: string, value: any, progress?: Progress) {
    if (action === "trigger" && this.pair?.role === "host") {
      if (!this.active)
        void this.sync().catch(() => { });
      return;
    }
    if (action === "chunk") {
      const item = this.session?.blobs.get(value?.hash);
      if (!item || !Number.isSafeInteger(value.offset) || value.offset < 0 || value.offset >= item.size || value.offset % CHUNK !== 0)
        throw Error("Invalid attachment request.");
      const handle = await fs.open(item.filename, "r");
      try {
        const bytes = Buffer.alloc(Math.min(CHUNK, item.size - value.offset));
        const { bytesRead } = await handle.read(bytes, 0, bytes.length, value.offset);
        return bytes.subarray(0, bytesRead).toString("base64");
      }
      finally {
        await handle.close();
      }
    }
    if (this.pair?.role !== "guest")
      throw Error("Unsupported sync request.");
    if (action === "begin")
      return this.begin(value?.pptx === true, progress);
    if (action === "stage")
      return this.stage(value, progress);
    if (action === "commit")
      return this.commit(progress);
    if (action === "end") {
      const session = this.session;
      const receipt = session?.committed ? syncReceipt(value) : undefined;
      this.last = receipt?.message ?? (typeof value === "string" ? value : "Sync finished");
      try {
        if (session && receipt) {
          await this.history.set(session.roots.data, receipt.completedAt);
          session.receiptSaved = true;
        }
      } finally { await this.end(); }
      return;
    }
    throw Error("Unknown sync request.");
  }
  async sync() {
    const peer = this.peer;
    if (!peer)
      throw Error("The other device is offline. Open LanCarbon on both devices and check the local network.");
    if (this.pair?.role === "guest") {
      await peer.request("trigger");
      return;
    }
    if (this.active)
      throw Error("Sync is already running.");
    this.active = true;
    this.last = "Syncing…";
    let ended = false;
    try {
      await this.begin(true);
      const remote = await peer.request("begin", { pptx: true, progress: true });
      checkPresentationSync(this.session!.before.data.documents, remote.pptx === true);
      const s = this.session!, root = await managedDirectory(s.roots.data, "DeviceSync");
      const key = "base-" + hashText(this.pair!.secret + remote.workspace) + ".json";
      let base: Record<string, string> = {};
      try {
        base = JSON.parse(await fs.readFile(await managedFile(root, key), "utf8"));
      }
      catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "ENOENT")
          throw e;
      }
      const { result, conflicts } = mergeData(s.before.data, remote.data, base);
      await this.stage(result);
      await peer.request("stage", result);
      await peer.request("commit");
      await this.commit();
      await writeManaged(root, key, Buffer.from(JSON.stringify(hashes(result))), true);
      const completedAt = new Date().toISOString();
      this.last = "Synced at " + new Date(completedAt).toLocaleTimeString() + (conflicts.length ? " · Notes with conflicts: " + conflicts.join(", ") : "");
      const receipt: SyncReceipt = { message: this.last, completedAt };
      await peer.request("end", remote.syncReceipt === true ? receipt : this.last);
      ended = true;
      await this.history.set(s.roots.data, completedAt);
      s.receiptSaved = true;
    }
    catch (e) {
      this.last = "Sync failed: " + reason(e);
      throw e;
    }
    finally {
      try {
        if (!ended && this.peer === peer)
          // The original failure is more useful than a second error on a closing socket.
          await peer.request("end", this.last).catch(() => {});
      }
      finally {
        await this.end();
        this.active = false;
      }
    }
  }
}
async function workspaceIdentity(root: string) {
  try {
    const id = await fs.readFile(await managedFile(root, "workspace-id"), "utf8");
    if (!/^[0-9a-f-]{36}$/.test(id))
      throw Error("Invalid sync workspace identity.");
    return id;
  }
  catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT")
      throw e;
    const id = randomUUID();
    await writeManaged(root, "workspace-id", Buffer.from(id));
    return id;
  }
}
function signature(data: SyncData) { return hashText(JSON.stringify(Object.entries(hashes(data)).sort(([a], [b]) => a.localeCompare(b)))); }
