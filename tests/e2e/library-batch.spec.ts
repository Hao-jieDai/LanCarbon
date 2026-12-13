import { selectTheme } from "./theme";
import { _electron as electron, expect, test, type ElectronApplication } from "@playwright/test";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { AssetStore } from "../../electron/assets";
import { LibraryStore } from "../../electron/library";
import { ExternalEdits } from "../../electron/external-edits";
import { createNote } from "../../src/shared/notes";
import { createBook } from "../../src/shared/books";
import { assetMarkdown } from "../../src/shared/assets";
import { pdfFixture } from "../fixtures/library";
const launch = (root: string) => electron.launch({ ...(process.env.E2E_EXECUTABLE ? { executablePath: process.env.E2E_EXECUTABLE } : {}), args: ["--in-process-gpu", "--disable-gpu", "--no-sandbox", ...(process.env.E2E_EXECUTABLE ? [] : [path.resolve(".")])], env: { ...process.env, E2E_USER_DATA_DIR: "", LANCARBON_ROOT: root } });
async function cleanup(root: string) { const target = path.resolve(root); if (!target.startsWith(path.resolve(os.tmpdir()) + path.sep) || !path.basename(target).startsWith("lancarbon-batch-ui-")) throw Error("Unsafe cleanup"); await fs.rm(target, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
async function setup() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "lancarbon-batch-ui-")), data = path.join(root, "Data"), library = path.join(root, "Library"); await fs.mkdir(data);
  const assets = new AssetStore(data, path.join(library, "assets")), store = new LibraryStore(data, library, assets), folder = await store.createFolder("Target", null);
  const importPdf = async (name: string, text: string, folderId: string | null = null) => { const source = path.join(root, name); await fs.mkdir(path.dirname(source), { recursive: true }); await fs.writeFile(source, pdfFixture(text)); const result = await store.importFiles([source], folderId); if (!result.items[0]) throw Error("Fixture import failed"); return result.items[0].entry; };
  const a = await importPdf("a/batch-report.pdf", "Evidence A"), b = await importPdf("b/batch-report.pdf", "Evidence B", folder.id), c = await importPdf("batch-third.pdf", "Evidence C");
  const linked = await assets.importFile(await store.filePath(a.id), false), text = await assets.importBytes("batch-notes.txt", Buffer.from("Delete this attachment"), false), keep = await assets.importBytes("Keep.txt", Buffer.from("Keep this attachment"), false);
  await store.updateVersion(a.id, pdfFixture("Evidence A revision"));
  const note = createNote({ id: "batch-personal", title: "Personal batch writing", content: `Keep my writing.\n${assetMarkdown(linked)}\n${assetMarkdown(text)}\n${assetMarkdown(keep)}` }), { book, homeNote } = createBook("Batch Book"); homeNote.content = `Book writing.\n${assetMarkdown(linked)}`;
  await fs.writeFile(path.join(data, "notes.json"), JSON.stringify({ version: 2, notes: [note, homeNote], books: [book] }));
  return { root, data, library, store, a, b, c, linked, text, keep, folder, note, homeNote };
}
async function destination(app: ElectronApplication, file: string, canceled = false) { await app.evaluate(({ dialog }, options) => { dialog.showOpenDialog = (async () => ({ canceled: options.canceled, filePaths: [options.file] })) as typeof dialog.showOpenDialog; }, { file, canceled }); }

test("selection, batch export and move retain identities, versions and references", async ({}, info) => {
  const f = await setup(); let app = await launch(f.root);
  try {
    let page = await app.firstWindow(); await expect(page.getByLabel("Note title")).toHaveValue(f.note.title); await page.getByRole("button", { name: "Library", exact: true }).click();
    const row = (id: string) => page.locator(`[data-resource-id="${id}"]`);
    await expect(page.locator('.library-check')).toHaveCount(0); await expect(page.getByRole('group', { name: 'Library selection' })).toHaveCount(0);
    await page.screenshot({ path: info.outputPath('library-normal.png') });
    await row(f.a.id).getByRole('button', { name: 'batch-report.pdf', exact: true }).click(); await expect(page.getByRole('region', { name: 'Selected resource' })).toContainText('Personal batch writing');
    await page.getByRole('button', { name: 'Batch select', exact: true }).click(); await row(f.a.id).getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Exit selection', exact: true }).click(); await expect(page.locator('.library-check')).toHaveCount(0); await expect(page.getByRole('group', { name: 'Library selection' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Batch select', exact: true }).click(); await expect(row(f.a.id).getByRole('checkbox')).not.toBeChecked(); await expect(page.getByRole('group', { name: 'Library selection' })).toContainText('0 selected');
    await row(f.a.id).getByRole("checkbox").check(); await expect(page.getByRole("group", { name: "Library selection" })).toContainText("1 selected");
    await page.getByLabel("Find Library resource").fill("batch-"); await expect(page.getByRole("group", { name: "Library selection" })).toContainText("0 selected");
    await page.getByRole("checkbox", { name: "Select all visible Library files", exact: true }).check(); await expect(page.getByRole("group", { name: "Library selection" })).toContainText("4 selected"); await expect(page.getByRole("button", { name: "Move selected", exact: true })).toBeDisabled();
    await page.getByRole("button", { name: "Clear selection", exact: true }).click(); await row(f.a.id).getByRole("checkbox").check(); await row(f.c.id).getByRole("checkbox").check();
    for (const theme of ["Light", "Dark"] as const) { await selectTheme(page, theme); await expect(page.locator("html")).toHaveAttribute("data-theme",theme.toLowerCase()); await page.screenshot({ path: info.outputPath(`library-batch-${theme.toLowerCase()}.png`) }); }
    const exported = path.join(f.root, "Batch export"); await fs.mkdir(exported); await fs.writeFile(path.join(exported, "batch-report.pdf"), "Existing file");
    await destination(app, exported, true); await page.getByRole("button", { name: "Export selected", exact: true }).click(); expect(await fs.readdir(exported)).toEqual(["batch-report.pdf"]);
    await destination(app, exported); await page.getByRole("button", { name: "Export selected", exact: true }).click(); await expect(page.locator(".library-import-notice")).toContainText("2 exported");
    expect(await fs.readFile(path.join(exported, "batch-report.pdf"), "utf8")).toBe("Existing file"); expect(await fs.readFile(path.join(exported, "batch-report (2).pdf"))).toEqual(pdfFixture("Evidence A revision")); expect(await fs.readFile(path.join(exported, "batch-third.pdf"))).toEqual(pdfFixture("Evidence C"));
    await page.getByRole("button", { name: "Move selected", exact: true }).click(); const modal = page.getByRole("dialog", { name: "Move selected Library files" }); await modal.getByRole("combobox", { name: "Batch move destination", exact: true }).click(); await page.getByRole("option", { name: "Imports/Target", exact: true }).click(); await expect(modal.getByRole("checkbox", { name: "Keep both when names match" })).toBeChecked(); await modal.getByRole("button", { name: "Move selected files", exact: true }).click(); await expect(modal).toHaveCount(0); await expect(page.locator(".library-import-notice")).toContainText("2 moved");
    const catalog = JSON.parse(await fs.readFile(path.join(f.data, "Library/documents.json"), "utf8")); expect(catalog.documents.find((item: any) => item.id === f.a.id)).toMatchObject({ title: "batch-report (2).pdf", folderId: f.folder.id, version: 2 });
    expect(catalog.documents.find((item: any) => item.id === f.b.id)).toMatchObject({ title: "batch-report.pdf", version: 1 });
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(900, 650)); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); await page.screenshot({ path: info.outputPath("library-batch-small.png") });
    await app.close(); app = await launch(f.root); page = await app.firstWindow(); await expect(page.getByRole("button", { name: "Library", exact: true })).toHaveAttribute("aria-pressed", "true"); await expect(page.locator(".library-check")).toHaveCount(0); const saved = JSON.parse(await fs.readFile(path.join(f.data, "notes.json"), "utf8")); expect(saved.notes.find((item: any) => item.id === f.note.id).content).toContain(f.linked.id); expect(saved.notes.find((item: any) => item.id === f.homeNote.id).content).toContain(f.linked.id);
    const files = await page.evaluate(() => window.notesDesktop.library!.list()); expect(files.ok && files.entries.find(item => item.id === f.a.id)?.name).toBe("batch-report (2).pdf");
  } finally { await app.close().catch(() => undefined); await cleanup(f.root); }
});

test("confirmed deletion cleans writing, tabs, missing entries and external sessions without resurrection", async ({}, info) => {
  const f = await setup(), edits = new ExternalEdits(f.data, f.library, f.store), working = await edits.prepare(f.a.id); let app = await launch(f.root);
  try {
    let page = await app.firstWindow(); await expect(page.getByLabel("Note title")).toHaveValue(f.note.title); await page.getByRole("button", { name: "Library", exact: true }).click();
    await page.locator(`[data-resource-id="${f.a.id}"]`).getByRole("button", { name: "Open batch-report.pdf", exact: true }).click(); await expect(page.getByLabel("PDF page number")).toBeEnabled(); await page.getByRole("tab", { name: "Workspace", exact: true }).click();
    await page.getByRole("button", { name: "Batch select", exact: true }).click();
    await page.locator(`[data-resource-id="${f.a.id}"]`).getByRole("checkbox").check(); await page.getByRole("checkbox", { name: "Select batch-notes.txt", exact: true }).check();
    const deletion = page.getByRole("alertdialog", { name: "Delete Library files", exact: true });
    const cancel = deletion.getByRole("button", { name: "Cancel", exact: true });
    const permanent = deletion.getByRole("button", { name: "Delete permanently", exact: true });
    const deleteSelected = page.getByRole("button", { name: "Delete selected", exact: true });
    for (const theme of ["Light", "Dark"] as const) {
      await selectTheme(page, theme);
      await deleteSelected.click();
      await expect(cancel).toBeFocused();
      for (const label of ["batch-report.pdf", "batch-notes.txt", "Personal batch writing", "Batch Book"]) {
        await expect(deletion).toContainText(label);
      }
      await expect(deletion).toContainText(/3 stored versions/i);
      await expect(permanent).toBeInViewport();
      if (theme === "Dark") {
        await expect(permanent).toHaveCSS("background-color", "rgb(147, 85, 91)");
        await expect(page.locator(".library-import-button")).toHaveCSS("background-color", "rgb(163, 95, 101)");
        await expect(page.locator(".library-file-check:checked").first()).toHaveCSS("accent-color", "rgb(163, 95, 101)");
      }
      await page.screenshot({ path: info.outputPath(`library-delete-${theme.toLowerCase()}.png`), animations: "disabled" });
      if (theme === "Light") {
        await page.keyboard.press("Escape");
        await expect(deletion).not.toBeVisible();
        await expect(page.getByRole("group", { name: "Library selection" })).toContainText("2 selected");
        await expect(page.getByRole("tab", { name: "batch-report.pdf", exact: true })).toBeVisible();
      } else {
        await permanent.click();
      }
    }
    await expect(deletion).not.toBeVisible();
    await expect(page.locator(".library-import-notice")).toContainText("2 deleted"); await expect(page.locator(`[data-resource-id="${f.a.id}"]`)).toHaveCount(0); await expect(page.getByRole("tab", { name: "batch-report.pdf", exact: true })).toHaveCount(0);
    let saved = JSON.parse(await fs.readFile(path.join(f.data, "notes.json"), "utf8")); const writing = saved.notes.find((item: any) => item.id === f.note.id).content; expect(writing).toContain("Keep my writing."); expect(writing).toContain(f.keep.id); expect(writing).not.toContain(f.linked.id); expect(writing).not.toContain(f.text.id); expect(saved.notes.find((item: any) => item.id === f.homeNote.id).content).toBe("Book writing.\n");
    await fs.writeFile(working, pdfFixture("Late save")); await page.getByRole("button", { name: "Refresh Library", exact: true }).click(); await expect(page.locator(".library-import-failures")).toHaveCount(0);
    const catalog = JSON.parse(await fs.readFile(path.join(f.data, "Library/documents.json"), "utf8")), b = catalog.documents.find((item: any) => item.id === f.b.id);
    const single = page.locator(`[data-resource-id="${f.b.id}"]`);
    const deleteSingle = single.getByRole("button", { name: "Delete batch-report.pdf", exact: true });
    await deleteSingle.click();
    await expect(cancel).toBeFocused();
    await expect(deletion).toContainText("batch-report.pdf");
    await expect(deletion).not.toContainText("batch-notes.txt");
    await cancel.click();
    await expect(deletion).not.toBeVisible();
    await expect(single).toBeVisible();
    expect(await fs.readFile(path.join(f.library, b.relativePath))).toEqual(pdfFixture("Evidence B"));
    await fs.unlink(path.join(f.library, b.relativePath));
    await page.getByRole("button", { name: "Refresh Library", exact: true }).click();
    await expect(single).toContainText("Missing");
    await deleteSingle.click();
    await permanent.click();
    await expect(single).toHaveCount(0);
    await page.screenshot({ path: info.outputPath("library-after-delete.png") }); await app.close(); app = await launch(f.root); page = await app.firstWindow(); await expect(page.getByRole("button", { name: "Library", exact: true })).toHaveAttribute("aria-pressed", "true"); const entries = await page.evaluate(() => window.notesDesktop.library!.list()); expect(entries.ok && entries.entries.some(entry => [f.a.id, f.b.id, f.text.id].includes(entry.id))).toBe(false);
    saved = JSON.parse(await fs.readFile(path.join(f.data, "notes.json"), "utf8")); expect(saved.notes.find((item: any) => item.id === f.note.id).content).not.toContain(f.linked.id); expect(await fs.readFile(path.join(f.library, "assets", f.keep.id), "utf8")).toBe("Keep this attachment");
  } finally { await app.close().catch(() => undefined); await cleanup(f.root); }
});

test("Library keyboard and hover selection works without Batch select and stays inside the active list", async ({}, info) => {
  const f = await setup(), app = await launch(f.root);
  try {
    const page = await app.firstWindow();
    await page.getByRole("button", { name: "Library", exact: true }).click();
    const files = page.getByRole("region", { name: "Library files", exact: true });
    const toolbar = page.getByRole("group", { name: "Library selection" });
    const rows = files.locator(".library-resource");
    const check = (index: number) => rows.nth(index).getByRole("checkbox");
    const file = (index: number) => rows.nth(index).locator(".library-select");
    const search = page.getByLabel("Find Library resource");
    await expect(page.getByRole("button", { name: "Batch select" })).toBeEnabled();
    await page.keyboard.press("Control+a");
    await expect(toolbar).toBeVisible();
    const eligible = await files.locator("input:enabled").count();
    expect(eligible).toBeGreaterThanOrEqual(4);
    await expect(files.locator("input:checked")).toHaveCount(eligible);
    await page.keyboard.press("Escape");
    await expect(toolbar).toHaveCount(0);

    await search.fill("batch-");
    await search.press("Control+a");
    await expect(toolbar).toHaveCount(0);
    await expect(rows).toHaveCount(4);
    await file(0).hover();
    await expect(check(0)).toHaveCSS("opacity", "1");
    const before = await file(0).boundingBox();
    await check(0).check();
    await expect(toolbar).toContainText("1 selected");
    expect((await file(0).boundingBox())?.x).toEqual(before?.x);
    await check(0).uncheck();
    await expect(toolbar).toHaveCount(0);
    await file(0).click();
    await file(3).click({ modifiers: ["Control"] });
    await expect(check(0)).toBeChecked();
    await expect(check(3)).toBeChecked();
    await expect(toolbar).toContainText("2 selected");
    await file(1).click({ modifiers: ["Shift"] });
    await expect(check(0)).not.toBeChecked();
    await expect(toolbar).toContainText("3 selected");
    await file(3).press("Control+a");
    await expect(toolbar).toContainText("4 selected");
    await expect(toolbar.getByRole("button", { name: "Move selected" })).toBeDisabled();
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(900, 650));
    for (const action of ["Move selected", "Export selected", "Delete selected"]) {
      await expect(toolbar.getByRole("button", { name: action })).toBeInViewport();
    }
    expect(await toolbar.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath("library-selection-compact.png") });
    await page.keyboard.press("Escape");
    await expect(toolbar).toHaveCount(0);
  } finally { await app.close(); await cleanup(f.root); }
});
