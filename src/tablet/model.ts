import { validateFolders } from "./folders";
import type { Note, Book } from "../shared/types";
import type { Asset } from "../shared/assets";
import { ASSET_ID, MAX_ASSET_BYTES } from "../shared/assets";
import type { LibraryFolder, LibraryImportRecord } from "../shared/library";
import { validAnnotation, type ReadingAnnotation } from "../shared/annotations";
import { validateWorkspace } from "../shared/books";
export interface TabletData {
  notes: Note[]; books: Book[]; folders: LibraryFolder[];
  documents: LibraryImportRecord[]; assets: Asset[]; annotations: ReadingAnnotation[];
}
export const emptyData = (): TabletData => ({ notes: [], books: [], folders: [], documents: [], assets: [], annotations: [] });
export const CHUNK = 512 * 1024;
export async function sha256(bytes: Uint8Array): Promise<string> {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", Uint8Array.from(bytes).buffer)), n => n.toString(16).padStart(2, "0")).join("");
}
export function fromBase64(value: string): Uint8Array {
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) throw Error("Invalid attachment encoding");
  return Uint8Array.from(atob(value), c => c.charCodeAt(0));
}
export function toBase64(value: Uint8Array): string {
  let result = "";
  for (let i = 0; i < value.length; i += 8192) result += String.fromCharCode(...value.subarray(i, i + 8192));
  return btoa(result);
}
export function fileRefs(data: TabletData): Map<string, { hash: string; size: number }> {
  const refs = new Map<string, { hash: string; size: number }>(), names = new Map<string, string>();
  const add = (name: string, hash: string, size: number) => {
    if (!/^[a-f0-9]{64}$/.test(hash) || !Number.isSafeInteger(size) || size <= 0 || size > MAX_ASSET_BYTES || name.length > 1200 || /[\\\x00-\x1f:]/.test(name) || name.split("/").some(p => !p || p === "." || p === "..")) throw Error("Invalid attachment reference");
    if ((names.has(name.toLowerCase()) && names.get(name.toLowerCase()) !== name) || (refs.has(name) && refs.get(name)!.hash !== hash)) throw Error("Conflicting attachment paths");
    names.set(name.toLowerCase(), name); refs.set(name, { hash, size });
  };
  for (const d of data.documents) for (const v of d.versions ?? [{ file: d.relativePath, sha256: d.sha256, size: d.size }]) {
    if (!v.file.startsWith("Imports/")) throw Error("Invalid document path");
    add(v.file, v.sha256, v.size);
  }
  for (const a of data.assets) {
    if (!ASSET_ID.test(a.id)) throw Error("Invalid asset identity");
    if (!a.documentId) for (const v of a.versions ?? [{ file: a.file ?? a.id, sha256: (a.file ?? a.id).split(".")[0], size: a.size }]) {
      if (!ASSET_ID.test(v.file) || v.sha256 !== v.file.split(".")[0]) throw Error("Invalid asset path");
      add("assets/" + v.file, v.sha256, v.size);
    }
  }
  return refs;
}
export function validateData(value: unknown): asserts value is TabletData {
  if (!value || typeof value !== "object") throw Error("Invalid workspace");
  const data = value as TabletData;
  for (const key of Object.keys(emptyData()) as (keyof TabletData)[]) {
    if (!Array.isArray(data[key]) || data[key].length > 20000) throw Error("Invalid workspace collection");
    const ids = new Set<string>();
    for (const item of data[key]) {
      if (!item || typeof item.id !== "string" || !item.id || item.id.length > 200 || ids.has(item.id)) throw Error("Invalid or duplicate identity");
      ids.add(item.id);
    }
  }
  for (const n of data.notes) if (typeof n.title !== "string" || n.title.length > 120 || typeof n.content !== "string" || n.content.length > 2_000_000 || !Array.isArray(n.tags) || typeof n.pinned !== "boolean") throw Error("Invalid Note");
  const issues = validateWorkspace({ version: 2, notes: data.notes, books: data.books });
  if (issues.length) throw Error(issues[0]);
  if (!data.annotations.every(validAnnotation)) throw Error("Invalid annotation");
  validateFolders(data);
  fileRefs(data);
}
