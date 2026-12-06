import { _electron as electron, expect, test } from "@playwright/test";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { addNoteToBook, createBook } from "../../src/shared/books";
import { createNote } from "../../src/shared/notes";
import type { WorkspaceFile } from "../../src/shared/types";

test("import Markdown and existing Notes under a selected leaf, in numeric publication order", async ({}, info) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "lancarbon-direct-book-"));
  const data = path.join(root, "Data"), input = path.join(root, "source");
  await fs.mkdir(data); await fs.mkdir(input);
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGNQqXj2xsYAAAo7AttKvxHHAAAAAElFTkSuQmCC", "base64");
  await fs.writeFile(path.join(input, "map.png"), png);
  const files = ["R10_Land.md", "R2_Water.md"].map(name => path.join(input, name));
  const landSource = "# Land use\r\n\r\nKeep the original line endings.\r\n";
  await fs.writeFile(files[0], landSource);
  await fs.writeFile(files[1], "![Map](map.png)");
  const { book, homeNote } = createBook("Course");
  const section = createNote({ title: "Materials" }), parent = createNote({ title: "Week 1" }), loose = createNote({ title: "R7_Air" });
  const withSection = addNoteToBook(book, section, { section: true });
  const withLeaf = addNoteToBook(withSection, parent, { parentPageId: withSection.rootPageIds[1] });
  const parentId = withLeaf.pages[withSection.rootPageIds[1]].children[0];
  const notesPath = path.join(data, "notes.json");
  await fs.writeFile(notesPath, JSON.stringify({ version: 2, notes: [homeNote, section, parent, loose], books: [withLeaf] }));
  const read = async (): Promise<WorkspaceFile> => JSON.parse(await fs.readFile(notesPath, "utf8"));
  const executablePath = process.env.E2E_EXECUTABLE;
  const launch = () => electron.launch({
    ...(executablePath ? { executablePath } : {}),
    args: ["--disable-gpu", "--no-sandbox", ...(executablePath ? [] : [path.resolve(".")])],
    env: { ...process.env, LANCARBON_ROOT: root, E2E_USER_DATA_DIR: "" }
  });
  let app = await launch();
  try {
    let page = await app.firstWindow();
    const books = () => page.getByRole("button", { name: "Books", exact: true });
    const tree = () => page.getByLabel("Book contents tree");
    const openMenu = () => page.getByRole("button", { name: "Import or add pages" }).click();
    const chooseFiles = async () => {
      await openMenu();
      await page.getByRole("button", { name: "Import Markdown…", exact: true }).click();
    };
    await books().click();
    await page.getByLabel("Select Book").selectOption(book.id);
    await tree().getByRole("button", { name: parent.title, exact: true }).click();
    await app.evaluate(({ dialog }, files) => { dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: files })) as typeof dialog.showOpenDialog; }, files);
    const rail = page.getByRole("navigation", { name: "Book navigation" });
    await rail.getByRole("button", { name: "Import Markdown", exact: true }).click();
    const review = page.getByRole("dialog", { name: "Import Markdown to Book" });
    await expect(review.getByLabel("Files in import order").getByRole("listitem")).toHaveText(["R2_Water.md", "R10_Land.md"]);
    await expect(review.getByLabel("Destination").locator("option:checked")).toHaveText("Course / Materials / Week 1");
    await review.getByLabel("Destination").selectOption("");
    await expect(review.getByLabel("Destination").locator("option:checked")).toHaveText("Course / Top level");
    await review.getByRole("button", { name: "Cancel" }).click();
    expect((await read()).books.find(b => b.id === book.id)).toEqual(withLeaf);
    await chooseFiles();
    await expect(review.getByLabel("Destination")).toHaveValue(parentId);
    await review.screenshot({ path: info.outputPath("confirm-book-import.png") });
    await review.getByRole("button", { name: "Import", exact: true }).click();
    await expect(review).toHaveCount(0);
    await expect(page.getByLabel("Note title", { exact: true })).toHaveValue("R2_Water");
    await expect(page.getByLabel("Rendered preview").getByRole("img", { name: "Map" })).toHaveAttribute("src", "data:image/png;base64," + png.toString("base64"));
    const land = (await read()).notes.find(note => note.title === "R10_Land")!;
    expect(land.content).toBe(landSource);
    await tree().getByRole("button", { name: land.title, exact: true }).click();
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(page.locator(".cm-content:visible")).toContainText("Keep the original line endings.");
    await page.getByRole("button", { name: "Preview", exact: true }).click();
    await expect(page.getByLabel("Rendered preview")).toContainText("Keep the original line endings.");
    await tree().getByRole("button", { name: parent.title, exact: true }).click();
    await rail.getByRole("button", { name: "Add existing Notes", exact: true }).click();
    const add = page.getByRole("dialog", { name: "Add Notes to Book" });
    await expect(add.getByLabel("Destination")).toHaveValue(parentId);
    await add.getByLabel("Placement").selectOption("numbered");
    await add.getByRole("checkbox", { name: loose.title }).check();
    await add.getByRole("button", { name: "Add to Book", exact: true }).click();
    await expect(page.getByLabel("Note title", { exact: true })).toHaveValue(loose.title);
    await app.close();
    await fs.rename(input, path.join(root, "moved"));
    app = await launch(); page = await app.firstWindow();
    await books().click(); await page.getByLabel("Select Book").selectOption(book.id);
    const childRows = tree().locator(`li[data-book-page-id="${parentId}"] > ul > li > .book-tree-row > .book-page-row`);
    await expect(childRows).toHaveText(["R2_Water", "R7_Air", "R10_Land"]);
    await childRows.first().click();
    const preview = page.getByLabel("Rendered preview");
    if (!await preview.isVisible()) await page.getByRole("button", { name: "Preview", exact: true }).click();
    await expect.poll(() => preview.getByRole("img", { name: "Map" }).evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(2);
    const final = await read();
    expect(final.notes.find(note => note.id === land.id)).toMatchObject({ content: landSource, updatedAt: land.updatedAt });
    expect(final.books.find(b => b.id === book.id)!.rootPageIds).toEqual(withLeaf.rootPageIds);
  } finally {
    await app.close();
    await fs.rm(root, { recursive: true, force: true, maxRetries: 3 });
  }
});
