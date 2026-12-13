import { _electron as electron, expect, test, type Page, type TestInfo } from "@playwright/test";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { AssetStore } from "../../electron/assets";
import { addNoteToBook, createBook } from "../../src/shared/books";
import { createNote } from "../../src/shared/notes";
import { MANAGED_TUTORIAL_BOOK_ID } from "../../src/shared/managedTutorial";
import type { WorkspaceFile } from "../../src/shared/types";

async function expectPicture(page: Page, picture: { alt: string; png: string; width: number }) {
  const pane = page.getByLabel("Rendered preview");
  if (!(await pane.isVisible())) await page.getByRole("button", { name: "Preview", exact: true }).click();
  const img = pane.getByRole("img", { name: picture.alt, exact: true });
  await expect(img).toHaveAttribute("src", "data:image/png;base64," + picture.png);
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(picture.width);
}

async function verifyPlacement(placement: "top level" | "nested Section", info: TestInfo) {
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
  const appendix = createNote({ title: "Appendix" });
  const evidence = createNote({ title: "Evidence" }), emptyEvidence = createNote({ title: "Evidence" });
  target.book = addNoteToBook(target.book, section, { section: true });
  target.book = addNoteToBook(target.book, appendix, { section: true });
  const pageId = (noteId: string) => Object.values(target.book.pages).find(page => page.noteId === noteId)!.id;
  target.book = addNoteToBook(target.book, evidence, { section: true, parentPageId: pageId(section.id) });
  target.book = addNoteToBook(target.book, emptyEvidence, { section: true, parentPageId: pageId(appendix.id) });
  const evidenceId = pageId(evidence.id), emptyId = pageId(emptyEvidence.id);
  target.book = addNoteToBook(target.book, child, { parentPageId: evidenceId });
  const remaining = createNote({ title: "Independent memo" });
  await fs.writeFile(notesPath, JSON.stringify({ version: 2, books: [target.book, other.book],
    notes: [target.homeNote, other.homeNote, section, appendix, evidence, emptyEvidence, child, remaining, ...loose] }));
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
    const sectionPicker = modal.getByRole("combobox", { name: "Target Section", exact: true });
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
    await expect(sectionPicker.locator("option:checked")).toHaveText("Top level");
    if (placement === "nested Section") {
      await expect(sectionPicker.locator(`option[value="${evidenceId}"]`)).toHaveText(/Background.*Evidence/);
      await expect(sectionPicker.locator(`option[value="${emptyId}"]`)).toHaveText(/Appendix.*Evidence/);
      await sectionPicker.selectOption(evidenceId);
      await destination.selectOption(other.book.id);
      await expect(sectionPicker.locator("option:checked")).toHaveText("Top level");
      await expect(sectionPicker.locator(`option[value="${evidenceId}"]`)).toHaveCount(0);
      await destination.selectOption(target.book.id);
      await expect(sectionPicker.locator("option:checked")).toHaveText("Top level");
      for (const note of loose) await expect(modal.getByRole("checkbox", { name: note.title, exact: true })).toBeChecked();
      await sectionPicker.selectOption(evidenceId);
    }
    await page.screenshot({ path: info.outputPath(placement === "nested Section" ? "add-notes-to-section.png" : "add-notes-to-book.png") });
    await confirm.click();
    await expect(modal).toHaveCount(0);
    await expect(page.getByLabel("Select Book", { exact: true })).toHaveValue(target.book.id);
    await expect(page.getByLabel("Note title", { exact: true })).toHaveValue(loose[0].title);
    const after = await read(), changed = after.books.find(book => book.id === target.book.id)!;
    const underSection = placement === "nested Section";
    const originalList = underSection ? targetBefore.pages[evidenceId].children : targetBefore.rootPageIds;
    const updatedList = underSection ? changed.pages[evidenceId].children : changed.rootPageIds;
    expect(updatedList.slice(0, originalList.length)).toEqual(originalList);
    expect(updatedList.slice(originalList.length).map(id => changed.pages[id].noteId)).toEqual(loose.map(note => note.id));
    if (underSection) {
      expect(changed.rootPageIds).toEqual(targetBefore.rootPageIds);
      const childButtons = page.getByLabel("Book contents tree")
        .locator(`li[data-book-page-id="${evidenceId}"] > ul > li > .book-tree-row > .book-page-row`);
      await expect(childButtons).toHaveText([child.title, ...loose.map(note => note.title)]);
      await page.screenshot({ path: info.outputPath("notes-in-section.png") });
    }
    for (const original of Object.values(targetBefore.pages)) {
      const expected = underSection && original.id === evidenceId ? { ...original, children: updatedList } : original;
      expect(changed.pages[original.id]).toEqual(expected);
    }
    expect(after.books.filter(book => book.id !== target.book.id)).toEqual(before.books.filter(book => book.id !== target.book.id));
    expect(after.notes).toEqual(before.notes);
    await page.getByRole("button", { name: "Notes", exact: true }).click();
    await expect(page.getByRole("heading", { name: remaining.title })).toBeVisible();
    for (const note of loose) await expect(page.locator(".note-card").getByRole("heading", { name: note.title })).toHaveCount(0);
    if (underSection) {
      await open.click();
      await destination.selectOption(target.book.id);
      await sectionPicker.selectOption(emptyId);
      await modal.getByRole("checkbox", { name: remaining.title, exact: true }).check();
      await confirm.click();
      await expect(modal).toHaveCount(0);
      await expect(page.getByLabel("Select Book", { exact: true })).toHaveValue(target.book.id);
      await expect(page.getByLabel("Note title", { exact: true })).toHaveValue(remaining.title);
      const filled = (await read()).books.find(book => book.id === target.book.id)!;
      expect(filled.pages[emptyId].children.map(id => filled.pages[id].noteId)).toEqual([remaining.id]);
      expect(filled.pages[evidenceId]).toEqual(changed.pages[evidenceId]);
    }
    await app.close();
    app = await launch();
    page = await app.firstWindow();
    await page.getByRole("button", { name: "Books", exact: true }).click();
    await page.getByLabel("Select Book", { exact: true }).selectOption(target.book.id);
    for (const picture of pictures) {
      await page.getByLabel("Book contents tree").getByRole("button", { name: picture.title, exact: true }).click();
      await expectPicture(page, picture);
    }
    if (underSection) {
      const [returned, sibling] = loose;
      const editedContent = returned.content + "\n\nRevision just before returning to Notes.";
      const tree = page.getByLabel("Book contents tree");
      await tree.getByRole("button", { name: returned.title, exact: true }).click();
      const returnButton = page.getByRole("button", { name: "Return to Notes", exact: true });
      await expect(returnButton).toBeVisible();
      await page.screenshot({ path: info.outputPath("return-to-notes-action.png") });
      const returnDialog = page.getByRole("alertdialog", { name: "Return to Notes", exact: true });
      await returnButton.click();
      await expect(returnDialog).toContainText(returned.title);
      await expect(returnDialog.getByRole("button", { name: "Cancel", exact: true })).toBeFocused();
      await page.screenshot({ path: info.outputPath("return-to-notes-confirmation.png"), animations: "disabled" });
      await page.keyboard.press("Escape");
      await expect(returnDialog).not.toBeVisible();
      await expect(tree.getByRole("button", { name: returned.title, exact: true })).toHaveAttribute("aria-current", "page");
      await page.getByRole("button", { name: "Edit", exact: true }).click();
      await page.locator(".cm-content:visible").fill(editedContent);
      await returnButton.click();
      await returnDialog.getByRole("button", { name: "Return to Notes", exact: true }).click();
      await expect(returnDialog).not.toBeVisible();
      const returnedCard = page.locator(".note-card").getByRole("heading", { name: returned.title, exact: true });
      await expect(returnedCard).toBeVisible();
      await expect(page.getByLabel("Note title", { exact: true })).toHaveValue(returned.title);
      await expect(page.locator(".note-card").getByRole("heading", { name: sibling.title, exact: true })).toHaveCount(0);
      await expectPicture(page, pictures[0]);
      await page.screenshot({ path: info.outputPath("returned-note-preview.png") });

      await app.close();
      app = await launch();
      page = await app.firstWindow();
      await page.getByRole("button", { name: "Notes", exact: true }).click();
      await page.locator(".note-card").getByRole("heading", { name: returned.title, exact: true }).click();
      await expectPicture(page, pictures[0]);
      await expect(page.getByLabel("Rendered preview")).toContainText("Revision just before returning to Notes.");
      const reloaded = await read(), book = reloaded.books.find(book => book.id === target.book.id)!;
      expect(reloaded.notes.filter(note => note.id === returned.id)).toEqual([expect.objectContaining({
        title: returned.title, tags: returned.tags, content: editedContent
      })]);
      expect(reloaded.notes.find(note => note.id === sibling.id)).toEqual(sibling);
      expect(Object.values(book.pages).some(page => page.noteId === returned.id)).toBe(false);
      expect(book.pages[evidenceId].children.map(id => book.pages[id].noteId)).toEqual([child.id, sibling.id]);
      expect(book.pages[emptyId].children.map(id => book.pages[id].noteId)).toEqual([remaining.id]);
      await page.getByRole("button", { name: "Books", exact: true }).click();
      await page.getByLabel("Select Book", { exact: true }).selectOption(target.book.id);
      const contents = page.getByLabel("Book contents tree");
      await expect(contents.getByRole("button", { name: returned.title, exact: true })).toHaveCount(0);
      await contents.getByRole("button", { name: sibling.title, exact: true }).click();
      await expectPicture(page, pictures[1]);
      const protectedAction = page.getByRole("button", { name: "Return to Notes", exact: true });
      await contents.locator(`li[data-book-page-id="${book.homePageId}"] > .book-tree-row > .book-page-row`).click();
      await expect(page.getByLabel("Note title", { exact: true })).toHaveValue(target.homeNote.title);
      await expect(protectedAction).toHaveCount(0);
      await page.getByLabel("Select Book", { exact: true }).selectOption(MANAGED_TUTORIAL_BOOK_ID);
      const guide = reloaded.books.find(book => book.id === MANAGED_TUTORIAL_BOOK_ID)!;
      const guidePageId = guide.rootPageIds.find(id => id !== guide.homePageId)!;
      const guidePage = contents.locator(`li[data-book-page-id="${guidePageId}"] > .book-tree-row > .book-page-row`);
      await guidePage.click();
      await expect(guidePage).toHaveAttribute("aria-current", "page");
      await expect(protectedAction).toHaveCount(0);
    }
  } finally {
    await app.close();
    await fs.rm(root, { recursive: true, force: true, maxRetries: 4 });
  }
}

test("batch add to top level keeps existing Notes, Book pages and managed images across restart", async ({}, info) => {
  await verifyPlacement("top level", info);
});

test("batch add to a nested Section and return one edited Note with its image across restart", async ({}, info) => {
  await verifyPlacement("nested Section", info);
});
