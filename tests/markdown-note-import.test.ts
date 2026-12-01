// @vitest-environment node
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { afterEach, expect, it, vi } from "vitest";
import { AssetStore } from "../electron/assets";
import { withAssetCatalog } from "../electron/asset-catalog-lock";
import { importMarkdownNote } from "../electron/markdown-note-import";
import { importMarkdownBatch } from "../electron/markdown-import-batch";
import { NotesStore } from "../electron/storage";
import { assetReferences } from "../src/shared/assets";
import { MAX_CONTENT_LENGTH } from "../src/shared/notes";

const roots: string[] = [];
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/z9sAAAAASUVORK5CYII=", "base64");
const gif = Buffer.from("R0lGODlhAQABAPAAAP///wAAACwAAAAAAQABAAACAkQBADs=", "base64");

async function fixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "lan-md-import-"));
  roots.push(root);
  const data = path.join(root, "Data"), store = new AssetStore(data);
  return { root, store, data };
}
afterEach(async () => { for (const root of roots.splice(0)) await fs.rm(root, { recursive: true, force: true }); });

it("stores a copy relative to each selected file; preserves exact pixels across name collisions and source removal", async () => {
  const { root, store, data } = await fixture();
  const notes = [];
  for (const [folder, bytes] of [["first", png], ["second", gif], ["same", png]] as const) {
    const dir = path.join(root, folder), images = path.join(dir, "assets");
    await fs.mkdir(images, { recursive: true });
    await fs.writeFile(path.join(images, "chart.png"), bytes);
    const md = path.join(dir, "课程.md");
    await fs.writeFile(md, "\uFEFF# 课堂笔记\r\n\r\n![数据图](assets/chart.png)\r\n");
    const result = await withAssetCatalog(data, () => importMarkdownNote(md, store));
    expect(result.warnings).toEqual([]);
    expect(result.note.title).toBe("课程");
    notes.push(result.note);
    await fs.rm(dir, { recursive: true });
  }
  const ids = notes.map(note => assetReferences(note.content)[0].id);
  expect(new Set(notes.map(note => note.id)).size).toBe(3);
  expect(ids[0]).not.toBe(ids[1]); expect(ids[0]).toBe(ids[2]);
  expect((await store.list()).length).toBe(2);
  expect((await store.read(ids[0])).bytes).toEqual(png);
  expect((await store.read(ids[1])).bytes).toEqual(gif);
});

it("changes only recognized image uses, preserves captions/definitions and skips remote and literal Markdown", async () => {
  const { root, store } = await fixture();
  const name = "图像 (1).png", md = path.join(root, "syntax.md");
  await fs.writeFile(path.join(root, name), png);
  const code = String.fromCharCode(96);
  const literal = [code+"![example](gone.png)"+code, code.repeat(3)+"md", "![example](gone.png)", code.repeat(3)].join("\n");
  const definitions = '[chart]: <图像 (1).png> "Original title"\n\n[ordinary link][chart]';
  const remote = "![remote](https://example.org/x.png)";
  const src = ['![Caption](<图像 (1).png> "原有标题")','![引用][CHART]', definitions, literal, remote, "![Encoded](%E5%9B%BE%E5%83%8F%20%281%29.png)", "~~~{figure} 图像 (1).png\n图注\n~~~"].join("\n\n");
  await fs.writeFile(md,src);
  const { note, warnings } = await importMarkdownNote(md, store);
  expect(warnings).toEqual([]);
  const [{id}] = await store.list();
  const dest = "assets/"+id;
  expect(note.content).toBe(['![Caption]('+dest+' "原有标题")','![引用]('+dest+' "Original title")',definitions,literal,remote,'![Encoded]('+dest+')',"~~~{figure} "+dest+"\n图注\n~~~"].join("\n\n"));
});

it("reports missing and out-of-folder references without changing the original Markdown or registering assets", async () => {
  const { root, store } = await fixture();
  const dir=path.join(root,"incoming"), md=path.join(dir,"local.md");
  await fs.mkdir(dir); await fs.writeFile(path.join(root,"other.png"),png);
  await fs.symlink(root,path.join(dir,"outside"),"junction");
  const targets=["missing.png","%2e%2e/other.png","outside/other.png"];
  const text=targets.map(target=>"![figure]("+target+")").join("\n");
  await fs.writeFile(md,text); const { note, warnings }=await importMarkdownNote(md,store);
  expect(note.content).toBe(text); expect(warnings).toHaveLength(3);
  for (const target of targets) expect(warnings.some(w=>w.includes(target))).toBe(true);
  expect(await store.list()).toEqual([]);
});

it("imports original bytes independently of a different current version in the Library", async()=>{
  const {root,store}=await fixture();
  const old=await store.importBytes("thumbnail.png",png,true);
  await store.updateVersion(old.id,gif);
  await fs.writeFile(path.join(root,"thumbnail.png"),png);
  const md=path.join(root,"draft.md"); await fs.writeFile(md,"![original](thumbnail.png)");
  const {note,warnings}=await importMarkdownNote(md,store);
  expect(warnings).toEqual([]);
  const [reference]=assetReferences(note.content);
  expect(reference.id).not.toBe(old.id); expect((await store.read(reference.id)).bytes).toEqual(png);
  expect((await store.read(old.id)).bytes).toEqual(gif);
});

it("removes only newly created images when the batch cannot save its Notes", async () => {
  const {root, data, store} = await fixture();
  const notes = new NotesStore(data);
  const original = await store.importBytes("existing.png", png, true);
  await fs.writeFile(path.join(root, "existing.png"), png);
  await fs.writeFile(path.join(root, "added.gif"), gif);
  const file = path.join(root, "images.markdown");
  await fs.writeFile(file, "![existing](existing.png)\n![new](added.gif)");
  const save = vi.spyOn(notes, "saveWorkspace").mockRejectedValueOnce(new Error("Save interrupted"));
  await expect(importMarkdownBatch([file],data,notes,store)).rejects.toThrow("Save interrupted");
  expect(save).toHaveBeenCalledOnce();
  expect((await store.list()).map(a=>a.id)).toEqual([original.id]);
  expect((await store.read(original.id)).bytes).toEqual(png);
  expect(await fs.readdir(path.join(data, "assets"))).toEqual([original.file]);
  expect((await notes.loadWorkspace()).workspace.notes).toHaveLength(0);
});

it("saves successful Notes in a mixed batch, discarding an image staged by a Note that fails the post-rewrite size limit", async () => {
  const {root, data, store} = await fixture();
  const docs = new NotesStore(data);
  await fs.writeFile(path.join(root, "shared.png"), png);
  await fs.writeFile(path.join(root, "onlyFailed.gif"), gif);
  const ok = path.join(root, "accepted.MARKDOWN"), fail = path.join(root, "too-long.md");
  const missing = path.join(root, "unavailable.md");
  await fs.writeFile(ok, "![caption](shared.png)");
  const prefix = "![unused](onlyFailed.gif)\n\n~~~\n";
  await fs.writeFile(fail, prefix + "a".repeat(MAX_CONTENT_LENGTH - prefix.length - 4) + "\n~~~");
  const batch = await importMarkdownBatch([fail, missing, ok],data,docs,store);
  expect(batch.importedNoteIds).toHaveLength(1);
  expect(batch.issues.map(issue=>issue.fileName)).toEqual(["too-long.md","unavailable.md"]);
  const saved = (await new NotesStore(data).loadWorkspace()).workspace.notes;
  expect(saved.map(note=>note.id)).toEqual(batch.importedNoteIds);
  expect(saved[0].title).toBe("accepted");
  const [ref] = assetReferences(saved[0].content);
  expect((await store.list()).map(a=>a.id)).toEqual([ref.id]);
  expect((await store.read(ref.id)).bytes).toEqual(png);
});
