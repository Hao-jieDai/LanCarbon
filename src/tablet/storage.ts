import { emptyData, fileRefs, sha256, validateData, type TabletData } from "./model";
export interface TabletStorage {
  load(): Promise<TabletData>; save(data: TabletData): Promise<void>;
  blob(hash: string): Promise<Uint8Array | undefined>; putBlob(hash: string, bytes: Uint8Array): Promise<void>;
  identity(): Promise<string>;
}
function request<T>(r: IDBRequest<T>): Promise<T> { return new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); }); }
function finished(tx: IDBTransaction): Promise<void> { return new Promise((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onabort = tx.onerror = () => reject(tx.error ?? Error("Local save failed")); }); }
/** Metadata is one atomic transaction. Immutable blobs are verified before commit. */
export class LocalTabletStorage implements TabletStorage {
  private db: Promise<IDBDatabase>;
  private verified = new Map<string, number>();
  constructor(name = "lancarbon-harmony-validation-1") {
    this.db = new Promise((resolve, reject) => {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore("state"); r.result.createObjectStore("blobs"); };
      r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error);
      r.onblocked = () => reject(Error("Close other LanCarbon validation windows"));
    });
  }
  async load() { const db = await this.db; const value = await request(db.transaction("state").objectStore("state").get("data")); if (value === undefined) return emptyData(); validateData(value); return value; }
  async save(data: TabletData) {
    validateData(data);
    for (const { hash, size } of fileRefs(data).values()) { if (this.verified.get(hash) === size) continue; const b = await this.blob(hash); if (!b || b.length !== size || await sha256(b) !== hash) throw Error("Missing or damaged attachment; workspace preserved"); this.verified.set(hash, size); }
    const db = await this.db, tx = db.transaction("state", "readwrite"), done = finished(tx);
    tx.objectStore("state").put(structuredClone(data), "data"); await done;
  }
  async blob(hash: string) { const db = await this.db; const b: Uint8Array | undefined = await request(db.transaction("blobs").objectStore("blobs").get(hash)); return b && new Uint8Array(b); }
  async putBlob(hash: string, bytes: Uint8Array) {
    if (await sha256(bytes) !== hash) throw Error("Attachment checksum mismatch");
    const db = await this.db, tx = db.transaction("blobs", "readwrite"), done = finished(tx);
    tx.objectStore("blobs").put(bytes.slice(), hash); await done; this.verified.set(hash, bytes.length);
  }
  async pendingHashes() {
    const db = await this.db;
    return (await request(db.transaction("blobs").objectStore("blobs").getAllKeys())).map(String);
  }
  async discardCopies(hashes?: string[]) {
    const db = await this.db, tx = db.transaction(["state", "blobs"], "readwrite"), done = finished(tx);
    const blobs = tx.objectStore("blobs");
    if (hashes) { for (const hash of hashes) blobs.delete(hash); }
    else { tx.objectStore("state").delete("data"); blobs.clear(); }
    await done; this.verified.clear();
  }
  async identity() {
    const db = await this.db, tx = db.transaction("state", "readwrite"), done = finished(tx), store = tx.objectStore("state");
    const id = await request(store.get("identity")) as string | undefined;
    const value = id ?? crypto.randomUUID(); if (!id) store.put(value, "identity"); await done; return value;
  }
}
