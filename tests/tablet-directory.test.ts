import { createHash } from "node:crypto";
import { expect, test, vi } from "vitest";
import { createNote } from "../src/shared/notes";
import { createBook, addNoteToBook } from "../src/shared/books";
import { DirectoryStorage } from "../src/tablet/directory";
import { exportWriting } from "../src/tablet/export";
import { emptyData, type TabletData } from "../src/tablet/model";

vi.mock("../src/tablet/native", () => ({ nativeCall: vi.fn() }));
const checksum = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const index = "Data/workspace.json";
const bytes = Buffer.from("sample image"), hash = checksum(bytes), id = hash + ".png";
const asset = { id, file: id, name: "figure", mime: "image/png", size: bytes.length, createdAt: new Date().toISOString() };

function environment(initial: TabletData = emptyData()) {
  let data = structuredClone(initial), bound = false;
  const cache = new Map<string, Uint8Array>(), files = new Map<string, Buffer>();
  const faults = { corruptReads: false, denyUnlink: false };
  const legacy = {
    identity: async () => "tablet", load: async () => structuredClone(data), save: async (value: TabletData) => { data = value; },
    blob: async (digest: string) => cache.get(digest), putBlob: async (digest: string, b: Uint8Array) => { cache.set(digest, b); },
    pendingHashes: async () => [...cache.keys()],
    discardCopies: async (digests?: string[]) => {
      if (!digests) { cache.clear(); data = emptyData(); }
      else for (const digest of digests) cache.delete(digest);
    }
  };
  const staging = new Map<string, { path: string; chunks: Buffer[] }>();
  async function call(method: string, payload: unknown = {}) {
    const q = payload as { path: string; token: string; offset: number; length: number; bytes: string; digest: string; previous: string };
    switch (method) {
      case "ws.status": return bound ? "/Desktop/LanCarbon" : "";
      case "ws.choose": return "/Desktop/LanCarbon";
      case "ws.bind": bound = true; return "";
      case "ws.reset": return "";
      case "ws.stat": return String(files.get(q.path)?.length ?? -1);
      case "ws.read": {
        const value = Buffer.from(files.get(q.path)!.subarray(q.offset, q.offset + q.length));
        if (faults.corruptReads && q.path.startsWith("Library/")) value[0] ^= 1;
        return value.toString("base64");
      }
      case "ws.begin": {
        const token = crypto.randomUUID(); staging.set(token, { path: q.path, chunks: [] }); return token;
      }
      case "ws.append": staging.get(q.token)!.chunks.push(Buffer.from(q.bytes, "base64")); return "";
      case "ws.abort": staging.delete(q.token); return "";
      case "ws.finish": {
        const dest = staging.get(q.token)!, contents = Buffer.concat(dest.chunks), previous = files.get(dest.path);
        if (checksum(contents) !== q.digest) throw Error("checksum");
        if (previous && checksum(previous) !== q.digest && checksum(previous) !== q.previous) throw Error("changed");
        files.set(dest.path, contents); staging.delete(q.token); return "";
      }
      case "ws.scan": return JSON.stringify([...files].filter(([p]) => p.startsWith("Library/Imports/")).map(([path, b]) => ({ path, size: b.length, digest: checksum(b) })));
      case "ws.unlink": {
        if (faults.denyUnlink) throw Error("busy");
        const old = files.get(q.path); if (old && checksum(old) === q.digest) files.delete(q.path); return "";
      }
      case "ws.exportBegin": return "export-test";
      case "ws.exportFinish": return "Exports/export-test";
      default: throw Error(method);
    }
  }
  const open = () => new DirectoryStorage(legacy, call, true);
  return { open, cache, files, legacy, faults };
}

test("migration preserves legacy data until read-back verification and recovers on retry", async () => {
  const note = createNote({ title: "课堂", content: "![figure](assets/" + id + ")" });
  const original = { ...emptyData(), notes: [note], assets: [asset] };
  const env = environment(original); env.cache.set(hash, bytes);
  const storage = env.open(); env.faults.corruptReads = true;
  await expect(storage.bind()).rejects.toThrow("校验");
  expect(await env.legacy.load()).toEqual(original); expect(env.cache.has(hash)).toBe(true);
  env.faults.corruptReads = false;
  await expect(storage.bind()).resolves.toEqual(original);
  expect(env.files.get("Library/assets/" + id)).toEqual(bytes);
  expect(env.cache.size).toBe(0); expect((await env.legacy.load()).notes).toHaveLength(0);
  const reopened = env.open();
  await expect(reopened.load()).resolves.toEqual(original);
  await exportWriting(original, note.id, "note", reopened);
  expect(env.files.get("Exports/export-test/课堂.md")?.toString()).toBe(note.content);
  expect(env.files.get("Exports/export-test/assets/" + id)).toEqual(bytes);
});

test("discovers external originals in place and retries interrupted physical deletion after restart", async () => {
  const env = environment(), storage = env.open();
  await storage.bind();
  const path = "Library/Imports/课程/讲义.pdf";
  env.files.set(path, Buffer.from("original"));
  const listed = await storage.refresh();
  expect(listed.documents.map(doc => doc.title)).toEqual(["讲义.pdf"]);
  expect([...env.files.keys()]).toEqual([index, path]); expect(env.cache.size).toBe(0);
  env.faults.denyUnlink = true;
  await storage.save({ ...listed, documents: [] });
  expect(env.files.has(path)).toBe(true); expect(storage.warning).toContain("重试");
  expect((await storage.refresh()).documents).toHaveLength(0);
  env.faults.denyUnlink = false;
  const reopened = env.open(); await reopened.load(); await reopened.refresh();
  expect(env.files.has(path)).toBe(false);
  expect(JSON.parse(env.files.get(index)!.toString()).removed).toEqual([]);
});

test("a file replaced externally is never unlinked by a stale deletion, and an edited index is protected", async () => {
  const env = environment(), storage = env.open(); await storage.bind();
  const path = "Library/Imports/source.pdf";
  env.files.set(path, Buffer.from("v1")); await storage.refresh();
  env.files.set(path, Buffer.from("v2")); await storage.save(emptyData());
  expect(env.files.get(path)?.toString()).toBe("v2");
  const refreshed = await storage.refresh(); expect(refreshed.documents[0].sha256).toBe(checksum(Buffer.from("v2")));
  env.files.set(index, Buffer.from("external edit"));
  await expect(storage.save(emptyData())).rejects.toThrow("changed"); expect(env.files.has(path)).toBe(true);
});

test("offline Book export contains the table of contents, child page and its portable image", async () => {
  const { book, homeNote } = createBook("课程资料"), child = createNote({ title: "实验", content: "![图](assets/" + id + ")" });
  const withPage = addNoteToBook(book, child);
  const page = Object.values(withPage.pages).find(page => page.noteId === child.id)!;
  page.exportPath = "course/labs/reading.md";
  const original = { ...emptyData(), books: [withPage], notes: [homeNote, child], assets: [asset] };
  const env = environment(original); env.cache.set(hash, bytes);
  const storage = env.open(); await storage.bind();
  await exportWriting(original, book.id, "book", storage);
  expect(env.files.has("Exports/export-test/myst.yml")).toBe(true);
  expect(env.files.has("Exports/export-test/index.md")).toBe(true);
  expect(env.files.get("Exports/export-test/assets/" + id)).toEqual(bytes);
  expect(env.files.get("Exports/export-test/course/labs/reading.md")?.toString()).toContain("../../assets/" + id);
});

test("refresh retains previous Windows document versions as a single Library entry", async () => {
  const now = new Date().toISOString(), hashes = [checksum(Buffer.from("first")), checksum(Buffer.from("second"))];
  const versions = hashes.map((sha256, i) => ({ version: i + 1, sha256, size: [5, 6][i], mime: "application/pdf",
    file: "Imports/" + sha256 + ".pdf", createdAt: now }));
  const doc = { id: "import:" + hashes[0] + ".pdf", format: "pdf" as const, source: "import" as const, title: "lecture.pdf",
    version: 2, sha256: hashes[1], relativePath: versions[1].file, size: 6, createdAt: now, versions };
  const env = environment({ ...emptyData(), documents: [doc] });
  env.cache.set(hashes[0], Buffer.from("first")); env.cache.set(hashes[1], Buffer.from("second"));
  const store = env.open(); await store.bind();
  expect((await store.refresh()).documents).toEqual([doc]);
  env.files.set("Library/Imports/lecture.pdf", Buffer.from("third"));
  const { documents } = await store.refresh();
  expect(documents).toHaveLength(1); expect(documents[0].id).toBe(doc.id);
  expect(documents[0].versions?.map(v => v.version)).toEqual([1, 3]);
  expect(await store.blob(hashes[0])).toEqual(new Uint8Array(Buffer.from("first")));
});
