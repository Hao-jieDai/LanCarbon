import path from "node:path";
import { MAX_NOTES } from "../src/shared/notes";
import { addNotesToBook, MAX_BOOK_PAGES } from "../src/shared/books";
import { MANAGED_TUTORIAL_BOOK_ID } from "../src/shared/managedTutorial";
import { compareTitles } from "../src/shared/workspaceSorting";
import type { BookImportTarget, BookPage, MarkdownImportIssue, MarkdownImportResult, Note } from "../src/shared/types";
import { withAssetCatalog } from "./asset-catalog-lock";
import type { AssetStore } from "./assets";
import type { NotesStore } from "./storage";
import { importMarkdownNote } from "./markdown-note-import";

export function sortedBookMarkdownFiles(files: string[]) {
  return [...new Set(files)].sort((a, b) => compareTitles(path.parse(a).name, path.parse(b).name));
}

type ImportedPageProperties = Partial<Pick<BookPage, "exportPath" | "showInToc" | "metadata">>;

export async function importMarkdownBatch(
  files: string[], dataDirectory: string, store: NotesStore, assets: AssetStore,
  target?: BookImportTarget, pagePropertiesByFileName?: ReadonlyMap<string, ImportedPageProperties>
): Promise<Extract<MarkdownImportResult, { ok: true }>> {
  return withAssetCatalog(dataDirectory, async () => {
    const { workspace } = await store.loadWorkspace();
    const selected = target ? sortedBookMarkdownFiles(files) : [...new Set(files)];
    if (workspace.notes.length + selected.length > MAX_NOTES) throw Error("This selection exceeds the workspace Note limit.");
    const book = target && workspace.books.find(item => item.id === target.bookId);
    if (target) {
      if (!book || book.id === MANAGED_TUTORIAL_BOOK_ID) throw Error("Choose an available personal Book.");
      if (target.parentPageId !== undefined && !Object.hasOwn(book.pages, target.parentPageId)) throw Error("The selected parent page is no longer available.");
      if (Object.keys(book.pages).length + selected.length > MAX_BOOK_PAGES) throw Error("This selection exceeds the Book page limit.");
    }
    const originalAssets = new Set((await assets.list()).map(asset => asset.id));
    const notes: Note[] = [];
    const issues: MarkdownImportIssue[] = [];
    const pageProperties = new Map<string, ImportedPageProperties>();

    // The catalog lock covers both image imports and the workspace write. Roll back
    // newly created assets if the notes cannot be saved; keep pre-existing assets.
    async function discardNewAssets(keep: Note[]) {
      const created = (await assets.list()).filter(asset => !originalAssets.has(asset.id));
      const unused = created.filter(asset => !keep.some(note => note.content.includes(asset.id)));
      if (unused.length) await assets.remove(unused.map(asset => asset.id), async () => true);
    }

    let fileFailed = false;
    for (const file of selected) {
      const fileName = path.basename(file);
      try {
        const { note, warnings } = await importMarkdownNote(file, assets);
        notes.push(note);
        const properties = pagePropertiesByFileName?.get(fileName);
        if (properties) pageProperties.set(note.id, properties);
        for (const message of warnings) issues.push({ fileName, message });
      } catch (error) {
        fileFailed = true;
        issues.push({ fileName, message: error instanceof Error ? error.message : "Could not read this note." });
      }
    }
    if (fileFailed && target) {
      await discardNewAssets([]);
      return { ok: true, importedNoteIds: [], issues };
    }
    if (fileFailed) await discardNewAssets(notes);
    if (!notes.length) return { ok: true, importedNoteIds: [], issues };
    const next = { ...workspace, notes: [...workspace.notes, ...notes] };
    try {
      if (target && book) {
        const updated = addNotesToBook(book, notes, target.parentPageId, {
          allowAnyParent: true, placement: target.placement, noteTitles: new Map(workspace.notes.map(note => [note.id, note.title]))
        });
        if (pageProperties.size) {
          for (const page of Object.values(updated.pages)) {
            const properties = pageProperties.get(page.noteId);
            if (properties) updated.pages[page.id] = { ...page, ...properties };
          }
        }
        next.books = workspace.books.map(item => item.id === book.id ? updated : item);
      }
      await store.saveWorkspace(next);
    }
    catch (error) { await discardNewAssets([]); throw error; }
    return { ok: true, workspace: next, importedNoteIds: notes.map(note => note.id), issues };
  });
}
