import { assetId, mapAssetLinks } from "../shared/assets";
import { generateBookProject, type GeneratedBookProject } from "../shared/jupyter-book";
import { validateBookCitations } from "../shared/bibliography";
import { safeName, type DirectoryStorage } from "./directory";
import type { TabletData } from "./model";

export async function exportWriting(data: TabletData, id: string, kind: "note" | "book", storage: DirectoryStorage) {
  const required = new Set<string>(), output = new Map<string, Uint8Array>();
  const encoder = new TextEncoder();
  let files: GeneratedBookProject["files"], title: string;
  if (kind === "book") {
    const book = data.books.find(b => b.id === id);
    if (!book) throw Error("Book no longer exists.");
    title = book.settings.title;
    const issues = validateBookCitations(book, data.notes);
    if (issues.length) throw Error(issues.join("\n"));
    files = generateBookProject({ version: 2, notes: data.notes, books: data.books }, book.id).files;
    for (const url of [book.settings.logo, book.settings.favicon]) { const id = assetId(url ?? ""); if (id) required.add(id); }
    for (const source of book.settings.bibliography ?? []) required.add(source.assetId);
  } else {
    const note = data.notes.find(n => n.id === id);
    if (!note) throw Error("Note no longer exists.");
    title = note.title; files = new Map([[safeName(title) + ".md", note.content]]);
  }
  for (const [path, text] of files) {
    if (path.split("/").some(part => !part || part === "." || part === ".." || /[\\\x00-\x1f]/.test(part))) throw Error("Invalid export path.");
    if (typeof text !== "string") { output.set(path, text); continue; }
    const content = path.endsWith(".md") ? mapAssetLinks(text, id => {
      required.add(id); return "../".repeat(path.split("/").length - 1) + "assets/" + id;
    }) : text;
    output.set(path, encoder.encode(content));
  }
  for (const id of required) {
    const asset = data.assets.find(a => a.id === id);
    const doc = asset?.documentId ? data.documents.find(d => d.id === asset.documentId) : undefined;
    const bytes = asset && await storage.blob(doc?.sha256 ?? (asset.file ?? id).split(".")[0]);
    if (!bytes || output.has("assets/" + id)) throw Error("Missing attachment or conflicting path · " + (asset?.name ?? id));
    output.set("assets/" + id, bytes);
  }
  return storage.exportFolder(title, output);
}
