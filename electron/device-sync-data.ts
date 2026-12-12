import { promises as fs } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { NotesStore } from "./storage";
import { AssetStore, assetVersions } from "./assets";
import { LibraryStore } from "./library";
import { importPath } from "./library-sync";
import { digest, managedDirectory, managedFile, existingDirectory, validName, writeManaged } from "./resource-files";
import { MANAGED_TUTORIAL_BOOK_ID } from "../src/shared/managedTutorial";
import { RELEASE_README_ID } from "../src/shared/notes";
import { ASSET_ID, MAX_ASSET_BYTES, type Asset } from "../src/shared/assets";
import { folderLocation, type LibraryFolder, type LibraryImportRecord } from "../src/shared/library";
import { validAnnotation, type ReadingAnnotation } from "../src/shared/annotations";
import type { Note, Book, WorkspaceFile } from "../src/shared/types";
import { validateWorkspace } from "../src/shared/books";
export interface SyncData {
  notes: Note[];
  books: Book[];
  folders: LibraryFolder[];
  documents: LibraryImportRecord[];
  assets: Asset[];
  annotations: ReadingAnnotation[];
}
export interface Roots {
  data: string;
  library: string;
  systemAssets: Set<string>;
}
const empty = (): SyncData => ({ notes: [], books: [], folders: [], documents: [], assets: [], annotations: [] });
const groups = Object.keys(empty()) as (keyof SyncData)[];
export const hashText = (text: string) => createHash("sha256").update(text).digest("hex");
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
}
// Import times and filesystem scans can differ even when two devices hold identical content.
function sameContent(a: unknown, b: unknown) {
  const strip = (v: unknown) => JSON.parse(JSON.stringify(v, (k, x) => k === "createdAt" || k === "updatedAt" ? undefined : x));
  return canonical(strip(a)) === canonical(strip(b));
}
export function hashes(data: SyncData) {
  const result: Record<string, string> = {};
  for (const group of groups)
    for (const item of data[group])
      result[group + "/" + item.id] = hashText(canonical(item));
  return result;
}
export function mergeData(local: SyncData, remote: SyncData, base: Record<string, string>) {
  const result = empty(), conflicts: string[] = [];
  const left = hashes(local), right = hashes(remote);
  for (const group of groups) {
    const a = new Map<string, {
      id: string;
    }>(local[group].map(item => [item.id, item]));
    const b = new Map<string, {
      id: string;
    }>(remote[group].map(item => [item.id, item]));
    if (a.size !== local[group].length || b.size !== remote[group].length)
      throw Error("Duplicate sync record.");
    for (const id of new Set([...a.keys(), ...b.keys()])) {
      const key = group + "/" + id, l = left[key], r = right[key], old = base[key];
      let item: {
        id: string;
      } | undefined;
      if (l === r || r === old)
        item = a.get(id);
      else if (l === old)
        item = b.get(id);
      else if (l && r && sameContent(a.get(id), b.get(id)))
        item = a.get(id);
      else if (group === "notes") {
        const primary = a.get(id) ?? b.get(id)!;
        item = primary;
        if (l && r) {
          const other = b.get(id) as Note;
          const copyId = "sync-conflict-" + hashText(key + r);
          if (!a.has(copyId) && !b.has(copyId))
            result.notes.push({ ...other, id: copyId, title: other.title.slice(0, 98) + " (conflict copy)" });
        }
        conflicts.push((primary as Note).title);
      }
      else
        throw Error("Both devices changed the same " + group + " record (" + id + "). Keep both originals and reconcile this item before retrying.");
      if (item)
        (result[group] as {
          id: string;
        }[]).push(item);
    }
  }
  for (const group of groups)
    result[group].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  return { result, conflicts };
}
function personal(workspace: WorkspaceFile) {
  const tutorial = workspace.books.find(book => book.id === MANAGED_TUTORIAL_BOOK_ID);
  const excluded = new Set([RELEASE_README_ID, ...Object.values(tutorial?.pages ?? {}).map(page => page.noteId)]);
  return { notes: workspace.notes.filter(note => !excluded.has(note.id)), books: workspace.books.filter(book => book.id !== MANAGED_TUTORIAL_BOOK_ID) };
}
async function json<T>(root: string, relative: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(await managedFile(root, relative), "utf8"));
  }
  catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT")
      return fallback;
    throw err;
  }
}
export async function snapshot(roots: Roots, store: NotesStore) {
  const workspace = (await store.loadWorkspace()).workspace;
  const catalog = await json(roots.data, "Library/documents.json", { folders: [] as LibraryFolder[], documents: [] as LibraryImportRecord[] });
  const assets = (await json(roots.data, "assets.json", { assets: [] as Asset[] })).assets;
  const annotations: ReadingAnnotation[] = [];
  const dir = await managedDirectory(roots.data, "Library/Annotations");
  for (const name of await fs.readdir(dir)) {
    if (!/^[0-9a-f]{64}\.json$/.test(name))
      continue;
    const col = await json(roots.data, "Library/Annotations/" + name, { documentId: "", annotations: [] as ReadingAnnotation[] });
    if (name !== hashText(col.documentId) + ".json" || col.annotations.some(a => !validAnnotation(a) || a.documentId !== col.documentId))
      throw Error("Invalid local annotation collection.");
    annotations.push(...col.annotations);
  }
  const data: SyncData = { ...personal(workspace), folders: (catalog.folders ?? []).map(({ diskId, missing, ...f }) => f), documents: catalog.documents.map(({ diskId, ...d }) => d), assets: assets.filter(a => !roots.systemAssets.has(a.id)), annotations };
  return { data, workspace, officialAssets: assets.filter(a => roots.systemAssets.has(a.id)) };
}
export function files(data: SyncData) {
  const refs = new Map<string, {
    hash: string;
    size: number;
  }>();
  const names = new Map<string, string>();
  const add = (name: string, hash: string, size: number) => {
    if (!/^[a-f0-9]{64}$/.test(hash) || !Number.isSafeInteger(size) || size <= 0 || size > MAX_ASSET_BYTES)
      throw Error("Invalid attachment fingerprint or size.");
    if ((names.has(name.toLowerCase()) && names.get(name.toLowerCase()) !== name) || (refs.has(name) && refs.get(name)!.hash !== hash))
      throw Error("Two Library files use the same path: " + name + ". Rename one and sync again.");
    names.set(name.toLowerCase(), name);
    refs.set(name, { hash, size });
  };
  for (const d of data.documents)
    for (const version of d.versions ?? [{ file: d.relativePath, sha256: d.sha256, size: d.size }]) {
      if (!importPath(version.file))
        throw Error("Invalid Library file path.");
      add(version.file, version.sha256, version.size);
    }
  for (const a of data.assets) {
    if (!ASSET_ID.test(a.id))
      throw Error("Invalid asset identity.");
    if (!a.documentId)
      for (const version of assetVersions(a)) {
        if (!ASSET_ID.test(version.file) || version.sha256 !== version.file.split(".")[0])
          throw Error("Invalid asset file.");
        add("assets/" + version.file, version.sha256, version.size);
      }
  }
  return refs;
}
export async function inventory(roots: Roots, data: SyncData, progress?: () => void) {
  const blobs = new Map<string, {
    filename: string;
    size: number;
  }>();
  for (const [name, { hash, size }] of files(data)) {
    const filename = await managedFile(roots.library, name);
    if ((await fs.stat(filename)).size !== size || digest(await fs.readFile(filename)) !== hash)
      throw Error("Missing or changed attachment: " + name);
    blobs.set(hash, { filename, size });
    progress?.();
  }
  return blobs;
}
function folderPaths(data: SyncData) {
  return data.folders.map(folder => {
    validName(folder.name, 80);
    const name = folderLocation(data.folders, folder.id);
    if (name === "Imports" || name.split("/").length > 9)
      throw Error("Invalid Library folder hierarchy.");
    return name;
  });
}
const textFile = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2));
type Plan = {
  root: "data" | "library";
  name: string;
  bytes?: Buffer;
  source?: string;
};
function validTarget(root: string, name: string) {
  return root === "data" ? /^(notes\.json|assets\.json|Library\/documents\.json|Library\/Annotations\/[a-f0-9]{64}\.json)$/.test(name)
    : root === "library" && (importPath(name) || name.startsWith("assets/") && ASSET_ID.test(name.slice(7)));
}
interface Undo {
  root: "data" | "library";
  name: string;
  backup: string | null;
}
async function removeSafe(root: string, name: string) {
  try {
    await fs.unlink(await managedFile(root, name));
  }
  catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT")
      throw e;
  }
}
async function writeFile(root: string, name: string, bytes: Buffer) {
  await writeManaged(root, name, bytes, true);
}
async function removeFolder(root: string, name: string) {
  if (!name.startsWith("Imports/") || name.split("/").some(s => !validName(s, 80)))
    throw Error("Invalid sync folder.");
  try {
    await fs.rmdir(await existingDirectory(root, name));
  }
  catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT")
      throw e;
  }
}
export async function recoverSync(roots: Pick<Roots, "data" | "library">) {
  let dir: string;
  try {
    dir = await existingDirectory(roots.data, "DeviceSync");
  }
  catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT")
      return;
    throw e;
  }
  const journal = await json<{
    undo: Undo[];
    created: string[];
    removed: string[];
  } | null>(dir, "pending.json", null);
  if (!journal)
    return;
  for (const op of journal.undo.slice().reverse()) {
    if (!validTarget(op.root, op.name))
      throw Error("Invalid sync recovery path.");
    if (op.backup)
      await writeFile(roots[op.root], op.name, await fs.readFile(await managedFile(dir, op.backup)));
    else
      await removeSafe(roots[op.root], op.name);
  }
  for (const name of journal.removed)
    await managedDirectory(roots.library, name);
  for (const name of journal.created.slice().reverse())
    await removeFolder(roots.library, name);
  await fs.unlink(path.join(dir, "pending.json"));
}
export async function applyData(roots: Roots, before: Awaited<ReturnType<typeof snapshot>>, target: SyncData, blobs: Map<string, {
  filename: string;
  size: number;
}>, progress?: () => void) {
  const after = new Map<string, Plan>();
  const queue = (root: Plan["root"], name: string, bytes?: Buffer, source?: string) => {
    if (!validTarget(root, name))
      throw Error("Invalid sync target.");
    after.set(root + "/" + name, { root, name, bytes, source });
  };
  const previous = files(before.data), desired = files(target);
  for (const [name] of previous)
    if (!desired.has(name))
      queue("library", name);
  for (const [name, { hash }] of desired)
    if (previous.get(name)?.hash !== hash) {
      const blob = blobs.get(hash);
      if (!blob)
        throw Error("Missing staged attachment.");
      queue("library", name, undefined, blob.filename);
    }
  const userNotes = new Set(before.data.notes.map(n => n.id)), userBooks = new Set(before.data.books.map(b => b.id));
  const protectedNotes = before.workspace.notes.filter(n => !userNotes.has(n.id)), protectedBooks = before.workspace.books.filter(b => !userBooks.has(b.id));
  if (target.notes.some(n => protectedNotes.some(p => p.id === n.id)) || target.books.some(b => protectedBooks.some(p => p.id === b.id)) || target.assets.some(a => roots.systemAssets.has(a.id)))
    throw Error("Sync data overlaps system content.");
  const workspace: WorkspaceFile = { version: 2, notes: [...target.notes, ...protectedNotes], books: [...target.books, ...protectedBooks] };
  const problems = validateWorkspace(workspace);
  if (problems.length)
    throw Error(problems.join(" "));
  const catalog = { version: 2, documents: target.documents, folders: target.folders };
  const assets = { version: 1, assets: [...target.assets, ...before.officialAssets] };
  // Validate peer-supplied records using the same readers as the desktop app, before touching live files.
  const check = await fs.mkdtemp(path.join(await managedDirectory(roots.data, "DeviceSync"), "verify-"));
  try {
    await new NotesStore(check).saveWorkspace(workspace);
    await writeFile(check, "Library/documents.json", textFile(catalog));
    await writeFile(check, "assets.json", textFile(assets));
    const fileStore = new AssetStore(check, path.join(check, "assets"));
    await new LibraryStore(check, check, fileStore).folders();
    await fileStore.list();
  }
  finally {
    await fs.rm(check, { recursive: true, force: true });
  }
  const grouped = (list: ReadingAnnotation[]) => {
    const groups = new Map<string, ReadingAnnotation[]>();
    for (const a of list) {
      if (!validAnnotation(a))
        throw Error("Invalid annotation.");
      const group = groups.get(a.documentId) ?? [];
      group.push(a);
      groups.set(a.documentId, group);
    }
    return groups;
  };
  const oldAnnotations = grouped(before.data.annotations), nextAnnotations = grouped(target.annotations);
  for (const id of new Set([...oldAnnotations.keys(), ...nextAnnotations.keys()])) {
    const records = nextAnnotations.get(id) ?? [];
    if (records.length > 10000)
      throw Error("Too many annotations.");
    const bytes = textFile({ version: 1, documentId: id, annotations: records });
    if (bytes.length > 16000000)
      throw Error("Annotation collection too large.");
    queue("data", "Library/Annotations/" + hashText(id) + ".json", records.length ? bytes : undefined);
  }
  queue("data", "assets.json", textFile(assets));
  queue("data", "Library/documents.json", textFile(catalog));
  queue("data", "notes.json", textFile(workspace));
  const oldFolders = folderPaths(before.data), newFolders = folderPaths(target);
  const created = newFolders.filter(n => !oldFolders.includes(n)).sort((a, b) => a.length - b.length);
  const removed = oldFolders.filter(n => !newFolders.includes(n)).sort((a, b) => b.length - a.length);
  const dir = await managedDirectory(roots.data, "DeviceSync"), undo: Undo[] = [], effective: Plan[] = [];
  const backupDir = await fs.mkdtemp(path.join(dir, "rollback-"));
  try {
    for (const op of after.values()) {
      let current: string | undefined;
      try {
        current = await managedFile(roots[op.root], op.name);
      }
      catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "ENOENT")
          throw e;
      }
      if (op.root === "library" && current && !previous.has(op.name))
        throw Error("The file already exists outside this sync: " + op.name);
      if (op.bytes && current && op.bytes.equals(await fs.readFile(current)) || !current && !op.bytes && !op.source)
        continue;
      const backup = current ? path.basename(backupDir) + "/" + undo.length : null;
      if (backup && current)
        await fs.copyFile(current, path.join(dir, backup));
      undo.push({ root: op.root, name: op.name, backup });
      effective.push(op);
      progress?.();
    }
    await writeFile(dir, "pending.json", textFile({ undo, created, removed }));
    for (const name of created)
      await managedDirectory(roots.library, name);
    for (const op of effective) {
      if (op.source) {
        const bytes = await fs.readFile(op.source);
        if (digest(bytes) !== desired.get(op.name)?.hash)
          throw Error("Staged file changed.");
        await writeFile(roots[op.root], op.name, bytes);
      }
      else if (op.bytes)
        await writeFile(roots[op.root], op.name, op.bytes);
      else
        await removeSafe(roots[op.root], op.name);
      progress?.();
    }
    for (const name of removed)
      await removeFolder(roots.library, name);
    await fs.unlink(path.join(dir, "pending.json"));
  }
  catch (e) {
    await recoverSync(roots);
    throw e;
  }
  finally {
    if (!(await fs.stat(path.join(dir, "pending.json")).catch(() => null)))
      await fs.rm(backupDir, { recursive: true, force: true });
  }
}
