import { SyncHistory } from "../electron/sync-history";
import { createLibraryFolder, moveDocument } from "../src/tablet/folders";
// @vitest-environment node
import { afterEach, expect, it } from "vitest";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import tls from "node:tls";
import net from "node:net";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { DeviceSyncPeer } from "../electron/device-sync-peer";
import { NotesStore } from "../electron/storage";
import { AssetStore } from "../electron/assets";
import { LibraryStore } from "../electron/library";
import { AnnotationStore } from "../electron/annotations";
import { pdfFixture } from "./fixtures/library";
import { snapshot, files, hashes } from "../electron/device-sync-data";
import { TabletSync, type SyncWire } from "../src/tablet/sync";
import { emptyData, fileRefs, sha256, validateData, type TabletData } from "../src/tablet/model";
import type { TabletStorage } from "../src/tablet/storage";
import { createNote } from "../src/shared/notes";
import { changeWriting } from "../src/tablet/writing";
import { addNoteToBook, createBook } from "../src/shared/books";
import { removeLibraryItem, syncReferenceNames } from "../src/tablet/library";
const require = createRequire(import.meta.url);
const { createBridge } = require("../scripts/harmony-sync-bridge.cjs");
const cleanup: Array<() => Promise<void>> = [];
afterEach(async () => { for (const fn of cleanup.splice(0).reverse()) await fn(); });
class MemoryStorage implements TabletStorage {
  data = emptyData(); blobs = new Map<string, Uint8Array>(); id = randomUUID(); rejectHash = "";
  async load() { return structuredClone(this.data); }
  async save(data: TabletData) { validateData(data); for (const ref of fileRefs(data).values()) { const b = this.blobs.get(ref.hash); if (!b || b.length !== ref.size || await sha256(b) !== ref.hash) throw Error("Missing blob"); } this.data = structuredClone(data); }
  async blob(hash: string) { return this.blobs.get(hash); }
  async putBlob(hash: string, bytes: Uint8Array) { if (this.rejectHash === hash) throw Error("Simulated storage full"); if (await sha256(bytes) !== hash) throw Error("Checksum mismatch"); this.blobs.set(hash, bytes.slice()); }
  async identity() { return this.id; }
}
async function freePort() { const s = net.createServer(); await new Promise<void>(r => s.listen(0, "127.0.0.1", r)); const p = (s.address() as net.AddressInfo).port; await new Promise<void>(r => s.close(() => r())); return p; }
async function until(check: () => boolean) { for (let i = 0; i < 250; i++) { if (check()) return; await delay(20); } throw Error("Timed out"); }
it("syncs a tablet guest through verified TLS to the real Windows protocol, preserving files, conflicts and failed commits", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "lc-harmony-test-")); cleanup.push(() => fs.rm(root, { recursive: true, force: true }));
  const roots = { data: path.join(root, "Data"), library: path.join(root, "Library"), systemAssets: new Set<string>() };
  const store = new NotesStore(roots.data), assets = new AssetStore(roots.data, path.join(roots.library, "assets")), library = new LibraryStore(roots.data, roots.library, assets);
  await fs.mkdir(path.join(roots.library, "Imports"), { recursive: true });
  const { book, homeNote } = createBook("Seminar"), note = createNote({ title: "Tablet class", content: "Original" });
  await store.saveWorkspace({ version: 2, notes: [homeNote, note], books: [book] });
  const asset = await assets.importBytes("diagram.txt", Buffer.alloc(700000, 42), false);
  const documentPath = path.join(root, "Research.pdf"); await fs.writeFile(documentPath, pdfFixture());
  const document = (await library.importFiles([documentPath])).items[0].entry;
  const annotationStore = new AnnotationStore(roots.data, library);
  await annotationStore.save(document.id, { fingerprint: await sha256(pdfFixture()), kind: "highlight", color: "pink", quote: "Climate change", comment: "", anchor: { kind: "pdf", rects: [{ page: 1, x: .1, y: .2, width: .3, height: .02 }] } });
  const peer = new DeviceSyncPeer(root, { location: () => ({ roots, store }), flush: async () => {}, settle: async () => {}, finished: () => {}, encrypt: async t => Buffer.from(t), decrypt: async b => b.toString() }, await freePort()); cleanup.push(async () => { peer.close(); await delay(70); });
  await peer.host(); const invitation = peer.status().invites[0].replace(/^LC1:[^:]+:/, "LC1:127.0.0.1:");
  const openssl = process.env.LANCARBON_TEST_OPENSSL || "openssl";
  const bridge = await createBridge({ hostInvitation: invitation, address: "127.0.0.1", port: 0, output: path.join(root, "bridge"), openssl }); cleanup.push(() => bridge.close());
  // A trusted certificate alone does not authorize access to the paired workspace.
  await new Promise<void>((resolve, reject) => {
    const denied = tls.connect({ host: bridge.invitation.host, port: bridge.invitation.port, ca: bridge.invitation.ca, rejectUnauthorized: true });
    const timeout = setTimeout(() => { denied.destroy(); reject(Error("Unauthorized connection remained open")); }, 3000);
    denied.on("error", () => {}); denied.on("close", () => { clearTimeout(timeout); resolve(); });
    denied.once("secureConnect", () => denied.write(JSON.stringify({ token: "0".repeat(64) }) + "\n"));
  });
  expect(peer.status().connected).toBe(false);
  const tablet = new MemoryStorage(); let locked = false, finished = "", completedAt = "";
  const socket = tls.connect({ host: bridge.invitation.host, port: bridge.invitation.port, ca: bridge.invitation.ca, rejectUnauthorized: true });
  const wire: SyncWire = { send: text => socket.write(text), close: () => socket.destroy() };
  const guest = new TabletSync(wire, tablet, { flush: async () => {}, locked: value => { locked = value; }, finished: async (message, at) => { finished = message; if (at) completedAt = at; } }); cleanup.push(async () => { guest.disconnect(); await delay(70); });
  let header = "", ready = false;
  socket.on("error", () => wire.onClose?.()); socket.on("close", () => wire.onClose?.()); socket.setEncoding("utf8");
  socket.on("data", (text: string) => { if (ready) wire.onData?.(text); else { header += text; const end = header.indexOf("\n"); if (end >= 0) { expect(JSON.parse(header.slice(0, end))).toEqual({ bridge: "ready" }); ready = true; wire.onData?.(header.slice(end + 1)); } } });
  socket.once("secureConnect", () => socket.write(JSON.stringify({ token: bridge.invitation.token }) + "\n"));
  await until(() => ready && peer.status().connected);
  await peer.sync(); expect(tablet.data.notes).toHaveLength(2); expect(tablet.data.books[0].id).toBe(book.id); expect(tablet.blobs.get(asset.id.split(".")[0])?.length).toBe(700000); expect(locked).toBe(false);
  expect([...fileRefs(tablet.data)]).toEqual([...files(tablet.data)]);
  expect(completedAt).toBe(peer.status().lastSuccessAt);
  expect(completedAt).toMatch(/^20/);
  expect(new SyncHistory(root, "sync-history-windows.json").get(roots.data)).toBe(completedAt);
  expect(tablet.data.documents[0].id).toBe(document.id); expect(tablet.data.annotations[0].quote).toBe("Climate change");
  tablet.data.annotations[0].comment = "平板上的阅读记录";
  tablet.data.notes.find(n => n.id === note.id)!.content = "Tablet edit 中文";
  await guest.trigger(); await until(() => !peer.status().busy && finished.startsWith("Synced"));
  expect((await store.loadWorkspace()).workspace.notes.find(n => n.id === note.id)?.content).toBe("Tablet edit 中文");
  expect((await snapshot(roots, store)).data.annotations[0].comment).toBe("平板上的阅读记录");
  const w = (await store.loadWorkspace()).workspace; w.notes.find(n => n.id === note.id)!.content = "Desktop edit"; await store.saveWorkspace(w); tablet.data.notes.find(n => n.id === note.id)!.content = "Conflicting tablet edit";
  await peer.sync(); expect(tablet.data.notes.map(n => n.content)).toEqual(expect.arrayContaining(["Desktop edit", "Conflicting tablet edit"]));
  const second = await assets.importBytes("second.txt", Buffer.alloc(800000, 10), false); tablet.rejectHash = second.id.split(".")[0]; const before = structuredClone(tablet.data);
  const lastSuccess = completedAt;
  await expect(peer.sync()).rejects.toThrow(/storage full/);
  expect(completedAt).toBe(lastSuccess); expect(peer.status().lastSuccessAt).toBe(lastSuccess); expect(tablet.data).toEqual(before); expect(locked).toBe(false);
  tablet.rejectHash = ""; await peer.sync(); expect(tablet.data.assets).toHaveLength(2);
  const after = await snapshot(roots, store); expect(hashes(tablet.data)).toEqual(hashes(after.data));
  const courseFolder = createLibraryFolder(tablet.data.folders, null, "Courses");
  const week = createLibraryFolder([courseFolder], courseFolder.id, "Week");
  const empty = createLibraryFolder([courseFolder,week], courseFolder.id, "Empty");
  tablet.data.folders.push(courseFolder, week, empty);
  tablet.data = moveDocument(tablet.data, document.id, week.id);
  await peer.sync();
  expect((await fs.stat(path.join(roots.library,"Imports/Courses/Empty"))).isDirectory()).toBe(true);
  expect((await library.read(document.id)).entry.location).toBe("Imports/Courses/Week");
  const desktopFolder = await library.createFolder("Revision", null);
  const desktopEmpty = await library.createFolder("Upcoming", desktopFolder.id);
  await library.move(document.id, desktopFolder.id); await peer.sync();
  expect(tablet.data.documents[0].folderId).toBe(desktopFolder.id);
  expect(tablet.data.folders.find(f=>f.id === desktopEmpty.id)?.parentId).toBe(desktopFolder.id);
  await peer.sync();
  expect(tablet.data.folders).toHaveLength(5);
  const beforeRenameFiles = [...fileRefs(tablet.data)];
  tablet.data = syncReferenceNames(tablet.data, `[diagram.txt](assets/${asset.id})`, `[课堂附件](assets/${asset.id})`, new Date().toISOString());
  await peer.sync();
  expect((await assets.list()).find(a => a.id === asset.id)?.name).toBe("课堂附件");
  expect([...fileRefs(tablet.data)]).toEqual(beforeRenameFiles);
  tablet.data = removeLibraryItem(removeLibraryItem(tablet.data, document.id), asset.id);
  await peer.sync();
  const removed = await snapshot(roots, store);
  expect(removed.data.documents).toHaveLength(0); expect(removed.data.annotations).toHaveLength(0);
  expect(removed.data.assets.map(a => a.id)).toEqual([second.id]);
  // The next exchange must not resurrect removed records or fetch their former blobs.
  await peer.sync(); expect(tablet.data.documents).toHaveLength(0);
  expect(tablet.data.assets.map(a => a.id)).toEqual([second.id]);

  // Start on the tablet and edit the same Book again after Windows has reopened it.
  const course = createBook("Tablet seminar"), lesson = createNote({ title: "Lecture" });
  const topic = createNote({ title: "Topic", content: "Tablet original" }), detail = createNote({ title: "Detail" });
  const other = createNote({ title: "Other section" }), loose = createNote({ title: "Scratch" });
  let tree = addNoteToBook(course.book, lesson, { section: true });
  const pageId = (id: string) => Object.values(tree.pages).find(p => p.noteId === id)!.id;
  tree = addNoteToBook(tree, topic, { parentPageId: pageId(lesson.id) });
  tree = addNoteToBook(tree, detail, { parentPageId: pageId(topic.id) });
  tree = addNoteToBook(tree, other, { section: true });
  tablet.data = { ...tablet.data, books: [...tablet.data.books, tree], notes: [...tablet.data.notes, course.homeNote, lesson, topic, detail, other, loose] };
  await peer.sync();
  const fromTablet = (await store.loadWorkspace()).workspace;
  const desktopTree = fromTablet.books.find(b => b.id === tree.id)!;
  expect(desktopTree.pages[pageId(topic.id)].children).toEqual([pageId(detail.id)]);
  fromTablet.notes.find(n => n.id === detail.id)!.content = "Edited on Windows";
  await store.saveWorkspace(fromTablet);
  tablet.data = changeWriting(tablet.data, { kind: "move", bookId: tree.id, pageId: pageId(topic.id) }, pageId(other.id));
  await peer.sync();
  expect((await store.loadWorkspace()).workspace.books.find(b => b.id === tree.id)!.pages[pageId(other.id)].children).toEqual([pageId(topic.id)]);
  expect(tablet.data.notes.find(n => n.id === detail.id)?.content).toBe("Edited on Windows");
  tablet.data = changeWriting(tablet.data, { kind:"page", bookId:tree.id, pageId:pageId(topic.id) });
  tablet.data = changeWriting(tablet.data, { kind:"note", noteId:loose.id });
  await peer.sync();
  expect((await store.loadWorkspace()).workspace.notes.some(n => [topic.id, detail.id, loose.id].includes(n.id))).toBe(false);
  tablet.data = changeWriting(tablet.data, { kind:"book", bookId:tree.id });
  await peer.sync(); await peer.sync();
  expect((await store.loadWorkspace()).workspace.books.some(b => b.id === tree.id)).toBe(false);
  expect(tablet.data.books.some(b => b.id === tree.id)).toBe(false);
  expect((await assets.read(second.id)).bytes.length).toBe(800000);

  const deck = await fs.readFile("tests/fixtures/course-slides.pptx");
  const incoming = path.join(root, "Seminar.pptx");
  await fs.writeFile(incoming, deck);
  const slides = (await library.importFiles([incoming])).items[0].entry;
  await peer.sync();
  expect(tablet.data.documents.find(d => d.id === slides.id)?.format).toBe("pptx");
  expect(Buffer.from(tablet.blobs.get(slides.sha256!)!)).toEqual(deck);
  tablet.data = moveDocument(tablet.data, slides.id, desktopFolder.id);
  await peer.sync();
  expect((await library.read(slides.id)).entry.folderId).toBe(desktopFolder.id);
  expect((await library.read(slides.id)).bytes).toEqual(deck);
}, 30000);

it("rejects traversal, mismatched identities and missing Book pages before persisting", () => {
  const data = emptyData(); data.notes = [createNote({ title: "Keep me" })];
  data.assets.push({ id: "../bad", name: "bad", size: 1, mime: "text/plain", createdAt: new Date().toISOString() });
  expect(() => validateData(data)).toThrow(); data.assets = [];
  const { book } = createBook("Detached"); data.books.push(book); expect(() => validateData(data)).toThrow(/missing note/);
});
