import { _electron as electron, expect, test } from "@playwright/test";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { AssetStore } from "../../electron/assets";
import { addNoteToBook, createBook } from "../../src/shared/books";
import { createNote } from "../../src/shared/notes";
import { MANAGED_TUTORIAL_BOOK_ID } from "../../src/shared/managedTutorial";
import type { WorkspaceFile } from "../../src/shared/types";

test("batch add keeps existing Notes, nested Book pages and managed images across restart", async ({}, info) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "lancarbon-bookshelf-"));
  const data = path.join(root, "Data"), files = path.join(root, "Library", "assets");
  const notesPath = path.join(data, "notes.json");
  const read = async (): Promise<WorkspaceFile> => JSON.parse(await fs.readFile(notesPath, "utf8"));
  const store = new AssetStore(data, files);
  const pictures = [
    { title: "Allowance methods", alt: "Allocation diagram", width: 2, png: "iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGNQqXj2xsYAAAo7AttKvxHHAAAAAElFTkSuQmCC" },
    { title: "Field diagrams", alt: "Field map", width: 3, png: "iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAFElEQVR4nGNs8fZiAAMmCMXAwAAAFDgBHZj+g5oAAAAASUVORK5CYII=" }
  ];
  const loose = [];
  for (const [i, picture] of pictures.entries()) {
    const asset = await store.importBytes(picture.alt + ".png", Buffer.from(picture.png, "base64"), true);
    loose.push(createNote({ id: "loose-" + i, title: picture.title, tags: ["fieldwork"],
      content: "Reading notes.\n\n![" + picture.alt + "](assets/" + asset.id + ")",
      updatedAt: new Date(Date.UTC(2026, 5, i + 1)).toISOString() }));
  }
  const target = createBook("Seminar handbook"), other = createBook("Research diary");
  const section = createNote({ title: "Background" }), child = createNote({ title: "Existing assignment" });
  target.book = addNoteToBook(target.book, section, { section: true });
  target.book = addNoteToBook(target.book, child, { parentPageId: target.book.rootPageIds[1] });
  const remaining = createNote({ title: "Independent memo" });
  await fs.writeFile(notesPath, JSON.stringify({ version: 2, books: [target.book, other.book],
    notes: [target.homeNote, other.homeNote, section, child, remaining, ...loose] }));
  const executablePath = process.env.E2E_EXECUTABLE;
  const launch = () => electron.launch({
    ...(executablePath ? { executablePath } : {}),
    args: ["--disable-gpu", "--no-sandbox", ...(executablePath ? [] : [path.resolve(".")])],
    env: { ...process.env, LANCARBON_ROOT: root, E2E_USER_DATA_DIR: "" }
  });
  let app = await launch();
  try {
    let page = await app.firstWindow();
    await page.getByRole("button", { name: "Notes", exact: true }).click();
    await page.getByRole("combobox", { name: "Sort Notes" }).selectOption("title");
    const before = await read();
    const targetBefore = before.books.find(book => book.id === target.book.id)!;
    expect(before.books.some(book => book.id === MANAGED_TUTORIAL_BOOK_ID)).toBe(true);
    const open = page.getByRole("button", { name: "Add Notes to Book", exact: true });
    const modal = page.getByRole("dialog", { name: "Add Notes to Book", exact: true });
    const destination = modal.getByRole("combobox", { name: "Target Book", exact: true });
    const confirm = modal.getByRole("button", { name: "Add to Book", exact: true });
    await open.click();
    for (const excluded of ["ReadMe", "To do", section.title, child.title, target.homeNote.title]) {
      await expect(modal.getByRole("checkbox", { name: excluded, exact: true })).toHaveCount(0);
    }
    await expect(destination.locator('option[value="' + MANAGED_TUTORIAL_BOOK_ID + '"]')).toHaveCount(0);
    await expect(confirm).toBeDisabled();
    const search = modal.getByRole("searchbox", { name: "Search Notes" });
    await search.fill("fieldwork");
    await expect(modal.getByRole("checkbox")).toHaveCount(2);
    await modal.getByRole("button", { name: "Select all shown" }).click();
    await search.fill("");
    for (const note of loose) await expect(modal.getByRole("checkbox", { name: note.title, exact: true })).toBeChecked();
    await expect(modal.getByRole("checkbox", { name: remaining.title, exact: true })).not.toBeChecked();
    await modal.getByRole("button", { name: "Clear selection" }).click();
    for (const note of loose) await expect(modal.getByRole("checkbox", { name: note.title, exact: true })).not.toBeChecked();
    await modal.getByRole("checkbox", { name: loose[0].title, exact: true }).check();
    await destination.selectOption(target.book.id);
    await modal.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(modal).toHaveCount(0);
    expect((await read()).books).toEqual(before.books);
    await expect(page.getByRole("heading", { name: loose[0].title })).toBeVisible();

    await open.click();
    for (const note of [...loose].reverse()) await modal.getByRole("checkbox", { name: note.title, exact: true }).check();
    await destination.selectOption(target.book.id);
    await page.screenshot({ path: info.outputPath("add-notes-to-book.png") });
    await confirm.click();
    await expect(modal).toHaveCount(0);
    await expect(page.getByLabel("Select Book", { exact: true })).toHaveValue(target.book.id);
    await expect(page.getByLabel("Note title", { exact: true })).toHaveValue(loose[0].title);
    await expect.poll(async () => (await read()).books.find(book => book.id === target.book.id)?.rootPageIds.length)
      .toBe(targetBefore.rootPageIds.length + loose.length);
    const after = await read(), changed = after.books.find(book => book.id === target.book.id)!;
    expect(changed.rootPageIds.slice(0, targetBefore.rootPageIds.length)).toEqual(targetBefore.rootPageIds);
    for (const original of Object.values(targetBefore.pages)) expect(changed.pages[original.id]).toEqual(original);
    expect(changed.rootPageIds.slice(-2).map(id => changed.pages[id].noteId)).toEqual(loose.map(note => note.id));
    expect(after.books.filter(book => book.id !== target.book.id)).toEqual(before.books.filter(book => book.id !== target.book.id));
    expect(after.notes).toEqual(before.notes);
    await page.getByRole("button", { name: "Notes", exact: true }).click();
    await expect(page.getByRole("heading", { name: remaining.title })).toBeVisible();
    for (const note of loose) await expect(page.locator(".note-card").getByRole("heading", { name: note.title })).toHaveCount(0);
    await app.close();
    app = await launch();
    page = await app.firstWindow();
    await page.getByRole("button", { name: "Books", exact: true }).click();
    await page.getByLabel("Select Book", { exact: true }).selectOption(target.book.id);
    for (const picture of pictures) {
      await page.getByLabel("Book contents tree").getByRole("button", { name: picture.title, exact: true }).click();
      const pane = page.getByLabel("Rendered preview");
      if (!(await pane.isVisible())) await page.getByRole("button", { name: "Preview", exact: true }).click();
      const img = pane.getByRole("img", { name: picture.alt, exact: true });
      await expect(img).toHaveAttribute("src", "data:image/png;base64," + picture.png);
      await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(picture.width);
    }
  } finally {
    await app.close();
    await fs.rm(root, { recursive: true, force: true, maxRetries: 4 });
  }
});
