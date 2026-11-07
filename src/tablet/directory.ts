import { fileRefs, fromBase64, sha256, toBase64, validateData, type TabletData } from "./model";
import { nativeCall } from "./native";
import { type TabletStorage } from "./storage";
import { MAX_ASSET_BYTES } from "../shared/assets";

type Call = typeof nativeCall;
type Located = { path: string; digest: string; size: number };
interface Snapshot { format: 1; data: TabletData; files: Record<string, string>; removed: Located[] }
const manifest = "Data/workspace.json";
const block = 256 * 1024;
export const safeName = (s: string) => (s.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").trim().replace(/[. ]+$/, "").slice(0, 110) || "Untitled");
const isManaged = (path: string) => /^Library\/(?:Imports|assets)\//.test(path) && path.split("/").every(p => !!p && p !== "." && p !== ".." && !/[\\\x00-\x1f]/.test(p));
function parseSnapshot(bytes: Uint8Array): Snapshot {
  const snapshot: Snapshot = JSON.parse(new TextDecoder().decode(bytes));
  if (snapshot.format !== 1 || !snapshot.files || !Array.isArray(snapshot.removed)) throw Error("无法识别工作目录索引");
  validateData(snapshot.data);
  for (const { hash } of fileRefs(snapshot.data).values()) {
    if (typeof snapshot.files[hash] !== "string" || !isManaged(snapshot.files[hash])) throw Error("无效的资料文件路径");
  }
  if (!snapshot.removed.every(item => isManaged(item.path) && /^[a-f0-9]{64}$/.test(item.digest))) throw Error("无效的清理记录");
  return snapshot;
}
export class DirectoryStorage implements TabletStorage {
  root = "";
  warning = "";
  private snapshot?: Snapshot;
  private previous = "";
  private initialized = false;
  private staged = new Set<string>();
  constructor(private legacy: TabletStorage & { pendingHashes(): Promise<string[]>; discardCopies(hashes?: string[]): Promise<void> }, private call: Call = nativeCall,
    readonly available = !!window.LanCarbonNative?.hasWorkspace?.()) {}
  identity() { return this.legacy.identity(); }
  private async readFile(path: string): Promise<Uint8Array | undefined> {
    const size = Number(await this.call("ws.stat", { path }));
    if (size === -1) return;
    if (!Number.isSafeInteger(size) || size < 0 || size > MAX_ASSET_BYTES) throw Error("文件超出支持范围");
    const bytes = new Uint8Array(size);
    for (let offset = 0; offset < size; offset += block) {
      const length = Math.min(block, size - offset);
      const part = fromBase64(await this.call("ws.read", { path, offset, length }));
      if (part.length !== length) throw Error("文件未完整读取");
      bytes.set(part, offset);
    }
    return bytes;
  }
  async writeFile(path: string, bytes: Uint8Array, digest: string, previous = "") {
    if (bytes.length > MAX_ASSET_BYTES) throw Error("文件超出支持范围");
    const token = await this.call("ws.begin", { path });
    try {
      for (let offset = 0; offset < bytes.length; offset += block)
        await this.call("ws.append", { token, offset, bytes: toBase64(bytes.subarray(offset, offset + block)) });
      await this.call("ws.finish", { token, digest, previous });
    } catch (error) {
      await this.call("ws.abort", { token }).catch(() => {}); throw error;
    }
  }
  async load(): Promise<TabletData> {
    if (!this.available) return this.legacy.load();
    if (!this.initialized) {
      this.root = await this.call("ws.status");
      if (this.root) {
        const bytes = await this.readFile(manifest);
        if (!bytes) throw Error("工作目录索引缺失，请重新选择原工作目录");
        this.snapshot = parseSnapshot(bytes); this.previous = await sha256(bytes);
        await this.recoverCache(this.snapshot);
      }
      this.initialized = true;
    }
    return this.snapshot ? structuredClone(this.snapshot.data) : this.legacy.load();
  }
  private async verifyFiles(snapshot: Snapshot, hashes: Iterable<string>) {
    for (const digest of hashes) {
      const path = snapshot.files[digest];
      if (!path) continue;
      const stored = await this.readFile(path);
      if (!stored || await sha256(stored) !== digest) throw Error("文件迁移校验失败");
    }
  }
  private async recoverCache(snapshot: Snapshot) {
    const old = await this.legacy.load(), hashes = await this.legacy.pendingHashes();
    const hasData = Object.values(old).some(items => items.length);
    if (!hasData && !hashes.length) return;
    if (hasData && JSON.stringify(old) !== JSON.stringify(snapshot.data)) return;
    // The native pointer may already be durable following an interruption before cache cleanup.
    try {
      await this.verifyFiles(snapshot, hasData ? Object.keys(snapshot.files) : hashes);
      await this.legacy.discardCopies();
    } catch { this.warning = "旧缓存已保留，校验后将重试清理"; }
  }
  async bind(): Promise<TabletData> {
    const old = await this.legacy.load();
    try {
      this.root = await this.call("ws.choose");
      const bytes = await this.readFile(manifest);
      if (bytes) {
        const disk = parseSnapshot(bytes);
        const populated = Object.values(old).some(items => items.length);
        if (populated && JSON.stringify(old) !== JSON.stringify(disk.data))
          throw Error("所选目录和本机包含不同资料。请选择空目录以迁移本机资料。");
        this.snapshot = disk; this.previous = await sha256(bytes);
      } else {
        this.snapshot = undefined; this.previous = "";
        await this.commit(old, {}, []);
      }
      const verified = await this.readFile(manifest);
      if (!verified || await sha256(verified) !== this.previous) throw Error("工作区索引回读失败");
      const result = parseSnapshot(verified);
      await this.verifyFiles(result, new Set([...fileRefs(result.data).values()].map(ref => ref.hash)));
      await this.call("ws.bind"); this.initialized = true;
      await this.legacy.discardCopies().catch(() => { this.warning = "资料已迁移，旧缓存清理待重试"; });
      return structuredClone(result.data);
    } catch (error) {
      this.root = ""; this.snapshot = undefined; this.previous = ""; this.initialized = false;
      await this.call("ws.reset").catch(() => {}); throw error;
    }
  }
  async blob(hash: string) {
    const path = this.snapshot?.files[hash];
    if (!path) return this.legacy.blob(hash);
    const bytes = await this.readFile(path);
    if (bytes && await sha256(bytes) !== hash) throw Error("资料内容已变化，请刷新 Library");
    return bytes;
  }
  async putBlob(hash: string, bytes: Uint8Array) {
    await this.legacy.putBlob(hash, bytes);
    if (this.root) this.staged.add(hash);
  }
  private async candidatePath(name: string, hash: string, data: TabletData) {
    if (name.startsWith("assets/")) return "Library/" + name;
    const doc = data.documents.find(d => d.sha256 === hash);
    const title = safeName(doc?.title ?? name.split("/").pop()!);
    const filename = doc && !title.toLowerCase().endsWith("." + doc.format) ? title + "." + doc.format : title;
    const preferred = "Library/Imports/" + filename;
    if (Number(await this.call("ws.stat", { path: preferred })) === -1) return preferred;
    const found = await this.readFile(preferred);
    if (found && await sha256(found) === hash) return preferred;
    return "Library/Imports/" + hash + "-" + filename;
  }
  private async commit(data: TabletData, known: Record<string, string>, pending: Located[]) {
    validateData(data);
    const files: Record<string, string> = {};
    for (const [name, ref] of fileRefs(data)) {
      if (files[ref.hash]) continue;
      const existing = known[ref.hash];
      if (existing && !this.staged.has(ref.hash)) { files[ref.hash] = existing; continue; }
      if (existing) {
        const disk = await this.readFile(existing);
        if (disk && disk.length === ref.size && await sha256(disk) === ref.hash) { files[ref.hash] = existing; continue; }
      }
      const bytes = await this.legacy.blob(ref.hash);
      if (!bytes || bytes.length !== ref.size || await sha256(bytes) !== ref.hash) throw Error("附件缺失，已保留原资料");
      const path = await this.candidatePath(name, ref.hash, data);
      await this.writeFile(path, bytes, ref.hash); files[ref.hash] = path;
    }
    const usedPaths = new Set(Object.values(files)), removed = pending.filter(item => !usedPaths.has(item.path));
    const next: Snapshot = { format: 1, data, files, removed };
    const bytes = new TextEncoder().encode(JSON.stringify(next)), digest = await sha256(bytes);
    if (digest !== this.previous) await this.writeFile(manifest, bytes, digest, this.previous);
    this.previous = digest; this.snapshot = next;
    // A persisted removal list makes interruption between metadata commit and unlink recoverable.
    this.warning = "";
    if (removed.length) try {
      for (const item of removed) await this.call("ws.unlink", { path: item.path, digest: item.digest });
      const clean: Snapshot = { ...next, removed: [] };
      const encoded = new TextEncoder().encode(JSON.stringify(clean)), cleanHash = await sha256(encoded);
      await this.writeFile(manifest, encoded, cleanHash, digest);
      this.snapshot = clean; this.previous = cleanHash;
    } catch {
      this.warning = "删除已记录，文件清理将在下次刷新时重试";
    }
    if (this.staged.size) {
      const consumed = [...this.staged].filter(hash => hash in files);
      if (consumed.length) try {
        await this.legacy.discardCopies(consumed); consumed.forEach(hash => this.staged.delete(hash));
      } catch { this.warning ||= "资料已保存，临时缓存清理待重试"; }
    }
  }
  async save(data: TabletData) {
    if (!this.root) return this.legacy.save(data);
    if (!this.snapshot) throw Error("工作目录尚未就绪");
    const live = new Set([...fileRefs(data).values()].map(item => item.hash));
    const removed = Object.entries(this.snapshot.files).filter(([hash]) => !live.has(hash))
      .map(([digest, path]) => ({ digest, path, size: 0 }));
    await this.commit(data, this.snapshot.files, [...this.snapshot.removed, ...removed]);
  }
  async refresh(): Promise<TabletData> {
    if (!this.snapshot) return this.load();
    if (this.snapshot.removed.length) await this.save(this.snapshot.data);
    const data = structuredClone(this.snapshot.data), files = { ...this.snapshot.files };
    const listed: Located[] = JSON.parse(await this.call("ws.scan"));
    const pending = new Map(this.snapshot.removed.map(item => [item.path, item.digest]));
    const entries = listed.filter(item => pending.get(item.path) !== item.digest);
    const byPath = new Map(entries.map(item => [item.path, item.digest]));
    const byHash = new Map(entries.map(item => [item.digest, item]));
    const docsByHash = new Map(data.documents.map(doc => [doc.sha256, doc]));
    const paths = new Map(data.documents.map(doc => [files[doc.sha256], doc]));
    const history = new Set(data.documents.flatMap(doc => (doc.versions ?? []).map(v => v.sha256)));
    const ids = new Set(data.documents.map(doc => doc.id));
    const now = new Date().toISOString();
    for (const item of entries) {
      if (!isManaged(item.path) || !/^[a-f0-9]{64}$/.test(item.digest)) throw Error("文档扫描结果无效");
      const old = docsByHash.get(item.digest);
      const title = item.path.split("/").pop()!, format = title.toLowerCase().endsWith(".epub") ? "epub" : "pdf";
      if (old) {
        if (files[item.digest] !== item.path && byPath.get(files[item.digest]) !== item.digest) {
          files[item.digest] = item.path; old.title = title; old.updatedAt = now;
        }
        continue;
      }
      if (history.has(item.digest)) {
        if (byPath.get(files[item.digest]) !== item.digest) files[item.digest] = item.path;
        continue;
      }
      const previous = paths.get(item.path);
      const replacement = previous && !byHash.has(previous.sha256) ? previous : undefined;
      const filename = item.digest + "." + format;
      const version = replacement ? (replacement.version ?? 1) + 1 : 1;
      let id = replacement?.id ?? "import:" + filename;
      while (!replacement && ids.has(id)) {
        const alternate = await sha256(new TextEncoder().encode(id + "/" + item.path));
        id = "import:" + alternate + "." + format;
      }
      ids.add(id);
      const relativePath = "Imports/" + filename;
      const versions = replacement?.versions?.filter(v => v.sha256 !== replacement.sha256);
      versions?.push({ version, file: relativePath, sha256: item.digest, size: item.size,
        mime: format === "pdf" ? "application/pdf" : "application/epub+zip", createdAt: now });
      const doc = { ...replacement, id, format: format as "pdf" | "epub", sha256: item.digest,
        title, relativePath, source: "import" as const, size: item.size, versions,
        createdAt: replacement?.createdAt ?? now, updatedAt: now, version };
      if (replacement) data.documents = data.documents.filter(d => d.id !== replacement.id);
      data.documents.push(doc); docsByHash.set(item.digest, doc); files[item.digest] = item.path;
    }
    await this.commit(data, files, this.snapshot.removed); return data;
  }
  async exportFolder(name: string, files: Map<string, Uint8Array>) {
    const token = await this.call("ws.exportBegin");
    try {
      for (const [path, bytes] of files) await this.writeFile("Exports/" + token + "/" + path, bytes, await sha256(bytes));
      const stamp = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").replace("Z", "");
      return await this.call("ws.exportFinish", { token, name: safeName(name) + "-" + stamp });
    } catch (error) { await this.call("ws.exportCancel", { token }).catch(() => {}); throw error; }
  }
}
