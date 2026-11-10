import { documentMime, isDocumentFormat } from "../shared/library";
import { fileRefs, fromBase64, sha256, toBase64, validateData, type TabletData } from "./model";
import { nativeCall } from "./native";
import { type TabletStorage } from "./storage";
import { folderLocation } from "../shared/library";
import { createLibraryFolder, locateDocument } from "./folders";
import { MAX_ASSET_BYTES } from "../shared/assets";

type Call = typeof nativeCall;
type Located = { path: string; digest: string; size: number };
interface Snapshot { format: 1; data: TabletData; files: Record<string, string>; removed: Located[]; paths?: Record<string, string>; removedDirs?: string[] }
const manifest = "Data/workspace.json";
const block = 256 * 1024;
export const safeName = (s: string) => (s.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").trim().replace(/[. ]+$/, "").slice(0, 110) || "Untitled");
const isManaged = (path: string) => /^Library\/(?:Imports|assets)\//.test(path) && path.split("/").every(p => !!p && p !== "." && p !== ".." && !/[\\\x00-\x1f]/.test(p));
function parseSnapshot(bytes: Uint8Array): Snapshot {
  const snapshot: Snapshot = JSON.parse(new TextDecoder().decode(bytes));
  if (snapshot.format !== 1 || !snapshot.files || !Array.isArray(snapshot.removed)) throw Error("Unrecognized workspace index.");
  validateData(snapshot.data);
  for (const { hash } of fileRefs(snapshot.data).values()) {
    if (typeof snapshot.files[hash] !== "string" || !isManaged(snapshot.files[hash])) throw Error("Invalid workspace file path.");
  }
  if (!snapshot.removed.every(item => isManaged(item.path) && /^[a-f0-9]{64}$/.test(item.digest))) throw Error("Invalid file cleanup record.");
  if (snapshot.paths && Object.values(snapshot.paths).some(path => !isManaged(path))) throw Error("Invalid file location.");
  if (snapshot.removedDirs?.some(path => !isManaged(path) || !path.startsWith("Library/Imports/"))) throw Error("Invalid folder cleanup record.");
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
    if (!Number.isSafeInteger(size) || size < 0 || size > MAX_ASSET_BYTES) throw Error("File size exceeds the supported range.");
    const bytes = new Uint8Array(size);
    for (let offset = 0; offset < size; offset += block) {
      const length = Math.min(block, size - offset);
      const part = fromBase64(await this.call("ws.read", { path, offset, length }));
      if (part.length !== length) throw Error("Could not read the entire file.");
      bytes.set(part, offset);
    }
    return bytes;
  }
  async writeFile(path: string, bytes: Uint8Array, digest: string, previous = "") {
    if (bytes.length > MAX_ASSET_BYTES) throw Error("File size exceeds the supported range.");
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
        if (!bytes) throw Error("Workspace index missing. Select the original workspace folder again.");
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
      if (!stored || await sha256(stored) !== digest) throw Error("File migration verification failed.");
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
    } catch { this.warning = "The old cache was kept. Cleanup will retry after verification."; }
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
          throw Error("This folder contains another workspace. Choose an empty folder to move your local files.");
        this.snapshot = disk; this.previous = await sha256(bytes);
      } else {
        this.snapshot = undefined; this.previous = "";
        await this.commit(old, {}, []);
      }
      const verified = await this.readFile(manifest);
      if (!verified || await sha256(verified) !== this.previous) throw Error("Could not verify the saved workspace index.");
      const result = parseSnapshot(verified);
      await this.verifyFiles(result, new Set([...fileRefs(result.data).values()].map(ref => ref.hash)));
      await this.call("ws.bind"); this.initialized = true;
      await this.legacy.discardCopies().catch(() => { this.warning = "Migration complete. Old cache cleanup will retry."; });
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
    if (bytes && await sha256(bytes) !== hash) throw Error("Files have changed. Refresh Library.");
    return bytes;
  }
  async putBlob(hash: string, bytes: Uint8Array) {
    await this.legacy.putBlob(hash, bytes);
    if (this.root) this.staged.add(hash);
  }
  private async commit(data: TabletData, known: Record<string, string>, pending: Located[]) {
    validateData(data);
    const previous = this.snapshot, oldRefs = previous && fileRefs(previous.data);
    const currentDirs = data.folders.map(f => "Library/" + folderLocation(data.folders, f.id));
    const oldDirs = previous?.data.folders.map(f => "Library/" + folderLocation(previous.data.folders, f.id)) ?? [];
    const existingDirs = new Set(previous?.paths ? oldDirs : []);
    for (const path of currentDirs) if (!existingDirs.has(path)) await this.call("ws.mkdir", { path });

    const files: Record<string, string> = {}, paths: Record<string, string> = {};
    const claimed = new Map<string, string>();
    const latest = new Map(data.documents.map(d => [d.relativePath, d]));
    for (const [name, ref] of fileRefs(data)) {
      const { hash, size } = ref, dir = "Library/" + name.slice(0, name.lastIndexOf("/"));
      const old = oldRefs?.get(name)?.hash === hash ? previous?.paths?.[name] : undefined;
      const existing = old && previous?.files[hash] === known[hash] ? old : known[hash];
      const inPlace = existing?.slice(0, existing.lastIndexOf("/")) === dir;
      let path = existing;
      if (!inPlace || this.staged.has(hash)) {
        const doc = latest.get(name);
        const leaf = doc ? safeName(doc.title) : name.slice(name.lastIndexOf("/") + 1);
        const filename = doc && !leaf.toLowerCase().endsWith("." + doc.format) ? leaf + "." + doc.format : leaf;
        path = inPlace ? existing! : dir + "/" + filename;
        const stored = await this.readFile(path);
        if (!stored || stored.length !== size || await sha256(stored) !== hash) {
          if (stored || (claimed.has(path) && claimed.get(path) !== hash)) path = dir + "/" + hash + "-" + filename;
          const source = await this.legacy.blob(hash) ?? (existing ? await this.readFile(existing) : undefined);
          if (!source || source.length !== size || await sha256(source) !== hash) throw Error("An attachment is missing or has changed. The original files were kept.");
          await this.writeFile(path, source, hash);
        }
      }
      if (!path) throw Error("Missing file location.");
      files[hash] ??= path; paths[name] = path; claimed.set(path, hash);
    }
    const obsolete = new Map(pending.map(item => [item.path, item]));
    for (const [name, ref] of oldRefs ?? []) {
      const path = previous!.paths?.[name] ?? previous!.files[ref.hash];
      if (!claimed.has(path)) obsolete.set(path, { path, digest: ref.hash, size: ref.size });
    }
    const removed = [...obsolete.values()].filter(item => !claimed.has(item.path));
    const keep = new Set(currentDirs);
    const removedDirs = [...new Set([...(previous?.removedDirs ?? []), ...oldDirs])].filter(dir => !keep.has(dir)).sort((a,b) => b.length - a.length);
    // The caller may continue editing its copy before the next save. Keep the committed baseline independent.
    const next: Snapshot = { format: 1, data: structuredClone(data), files, paths, removed, removedDirs };
    const bytes = new TextEncoder().encode(JSON.stringify(next)), digest = await sha256(bytes);
    if (digest !== this.previous) await this.writeFile(manifest, bytes, digest, this.previous);
    this.previous = digest; this.snapshot = next;
    // A persisted removal list makes interruption between metadata commit and unlink recoverable.
    this.warning = "";
    if (removed.length || removedDirs.length) try {
      for (const item of removed) await this.call("ws.unlink", { path: item.path, digest: item.digest });
      for (const path of removedDirs) await this.call("ws.rmdirEmpty", { path });
      const clean: Snapshot = { ...next, removed: [], removedDirs: [] };
      const encoded = new TextEncoder().encode(JSON.stringify(clean)), cleanHash = await sha256(encoded);
      await this.writeFile(manifest, encoded, cleanHash, digest);
      this.snapshot = clean; this.previous = cleanHash;
    } catch {
      this.warning = "Deletion recorded. File cleanup will retry on the next refresh.";
    }
    if (this.staged.size) {
      const consumed = [...this.staged].filter(hash => hash in files);
      if (consumed.length) try {
        await this.legacy.discardCopies(consumed); consumed.forEach(hash => this.staged.delete(hash));
      } catch { this.warning ||= "Files saved. Temporary cache cleanup will retry."; }
    }
  }
  async save(data: TabletData) {
    if (!this.root) return this.legacy.save(data);
    if (!this.snapshot) throw Error("The workspace folder is not ready.");
    const live = new Set([...fileRefs(data).values()].map(item => item.hash));
    const removed = Object.entries(this.snapshot.files).filter(([hash]) => !live.has(hash))
      .map(([digest, path]) => ({ digest, path, size: 0 }));
    await this.commit(data, this.snapshot.files, [...this.snapshot.removed, ...removed]);
  }
  async refresh(): Promise<TabletData> {
    if (!this.snapshot) return this.load();
    if (this.snapshot.removed.length || this.snapshot.removedDirs?.length) await this.save(this.snapshot.data);
    const data = structuredClone(this.snapshot.data), files = { ...this.snapshot.files };
    const listed: Located[] = JSON.parse(await this.call("ws.scan"));
    const pending = new Map(this.snapshot.removed.map(item => [item.path, item.digest]));
    const pendingDirs = new Set(this.snapshot.removedDirs);
    const folderIds = new Map(data.folders.map(f => ["Library/" + folderLocation(data.folders, f.id), f.id]));
    const root = "Library/Imports";
    const entries = listed.filter(item => item.digest && pending.get(item.path) !== item.digest);
    const diskDirs = new Set(listed.filter(item => !item.digest && item.size === 0).map(item => item.path));
    for (const item of entries) {
      let parent = item.path.slice(0, item.path.lastIndexOf("/"));
      while (parent.startsWith(root + "/")) { diskDirs.add(parent); parent = parent.slice(0, parent.lastIndexOf("/")); }
    }
    for (const dir of [...diskDirs].sort((a,b) => a.length - b.length)) {
      if (!isManaged(dir) || !dir.startsWith(root + "/")) throw Error("Invalid import folder.");
      if (folderIds.has(dir) || pendingDirs.has(dir)) continue;
      const parent = dir.slice(0, dir.lastIndexOf("/"));
      const folder = createLibraryFolder(data.folders, folderIds.get(parent) ?? null, dir.slice(dir.lastIndexOf("/") + 1));
      data.folders.push(folder); folderIds.set(dir, folder.id);
    }
    const byPath = new Map(entries.map(item => [item.path, item.digest]));
    const byHash = new Map(entries.map(item => [item.digest, item]));
    const docsByHash = new Map(data.documents.map(doc => [doc.sha256, doc]));
    const paths = new Map(data.documents.map(doc => [files[doc.sha256], doc]));
    const history = new Set(data.documents.flatMap(doc => (doc.versions ?? []).map(v => v.sha256)));
    const ids = new Set(data.documents.map(doc => doc.id));
    const now = new Date().toISOString();
    for (const item of entries) {
      if (!isManaged(item.path) || !/^[a-f0-9]{64}$/.test(item.digest)) throw Error("Invalid document scan result.");
      const parent = item.path.slice(0, item.path.lastIndexOf("/")), folderId = folderIds.get(parent) ?? null;
      const old = docsByHash.get(item.digest);
      const title = item.path.split("/").pop()!, format = title.split(".").pop()?.toLowerCase();
      if (!format || !isDocumentFormat(format)) continue;
      if (old) {
        if (files[item.digest] !== item.path && byPath.get(files[item.digest]) !== item.digest) {
          files[item.digest] = item.path;
          Object.assign(old, locateDocument(old, data.folders, folderId), { title });
        } else if (!this.snapshot.paths && !old.folderId && folderId && files[item.digest] === item.path) {
          Object.assign(old, locateDocument(old, data.folders, folderId));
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
      const relativePath = folderLocation(data.folders, folderId) + "/" + filename;
      const versions = replacement?.versions?.filter(v => v.sha256 !== replacement.sha256);
      versions?.push({ version, file: relativePath, sha256: item.digest, size: item.size,
        mime: documentMime[format], createdAt: now });
      const doc = { ...replacement, id, format, sha256: item.digest,
        title, relativePath, folderId, source: "import" as const, size: item.size, versions,
        createdAt: replacement?.createdAt ?? now, updatedAt: now, version };
      if (replacement) data.documents = data.documents.filter(d => d.id !== replacement.id);
      data.documents.push(doc); docsByHash.set(item.digest, doc); files[item.digest] = item.path;
    }
    if (this.snapshot.paths) {
      const needed = new Set(diskDirs);
      for (const doc of data.documents) {
        let dir = "Library/" + folderLocation(data.folders, doc.folderId);
        while (dir !== root) { needed.add(dir); dir = dir.slice(0, dir.lastIndexOf("/")); }
      }
      data.folders = data.folders.filter(f => needed.has("Library/" + folderLocation(data.folders, f.id)));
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
