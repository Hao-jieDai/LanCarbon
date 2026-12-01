import path from "node:path";
import { MAX_NOTES } from "../src/shared/notes";
import type { MarkdownImportIssue, MarkdownImportResult, Note } from "../src/shared/types";
import { withAssetCatalog } from "./asset-catalog-lock";
import type { AssetStore } from "./assets";
import type { NotesStore } from "./storage";
import { importMarkdownNote } from "./markdown-note-import";

export async function importMarkdownBatch(
  files: string[], dataDirectory: string, store: NotesStore, assets: AssetStore
): Promise<Extract<MarkdownImportResult, { ok: true }>> {
  return withAssetCatalog(dataDirectory, async () => {
    const { workspace } = await store.loadWorkspace();
    const selected = [...new Set(files)];
    if (workspace.notes.length + selected.length > MAX_NOTES) throw Error("This selection exceeds the workspace Note limit.");
    const originalAssets = new Set((await assets.list()).map(asset => asset.id));
    const notes: Note[] = [];
    const issues: MarkdownImportIssue[] = [];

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
        for (const message of warnings) issues.push({ fileName, message });
      } catch (error) {
        fileFailed = true;
        issues.push({ fileName, message: error instanceof Error ? error.message : "Could not read this note." });
      }
    }
    if (fileFailed) await discardNewAssets(notes);
    if (!notes.length) return { ok: true, importedNoteIds: [], issues };
    const next = { ...workspace, notes: [...workspace.notes, ...notes] };
    try { await store.saveWorkspace(next); }
    catch (error) { await discardNewAssets([]); throw error; }
    return { ok: true, workspace: next, importedNoteIds: notes.map(note => note.id), issues };
  });
}
