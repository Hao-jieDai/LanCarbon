import { _electron as electron, expect, test } from "@playwright/test";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";

test("Notes batch import preserves an edited draft and previews the managed image after the source moves", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "lancarbon-import-notes-"));
  const input = path.join(directory, "input");
  const root = path.join(directory, "workspace");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAIAAAB7QOjdAAAAD0lEQVR4nGNQqXj2xsYAAAo7AttKvxHHAAAAAElFTkSuQmCC", "base64");
  await fs.mkdir(input);
  await fs.writeFile(path.join(input, "diagram.png"), png);
  const files = ["Lecture.md", "Follow-up.md"].map(name => path.join(input, name));
  await fs.writeFile(files[0], "![Course diagram](diagram.png)");
  await fs.writeFile(files[1], "A separate Note with the ![same diagram](diagram.png).");

  const executablePath = process.env.E2E_EXECUTABLE;
  const launch = () => electron.launch({
    ...(executablePath ? { executablePath } : {}),
    args: ["--disable-gpu", "--no-sandbox", ...(executablePath ? [] : [path.resolve(".")])],
    env: { ...process.env, LANCARBON_ROOT: root, E2E_USER_DATA_DIR: "" }
  });
  let app = await launch();
  try {
    let page = await app.firstWindow();
    await page.getByRole("button", { name: /New Note/ }).click();
    await page.getByLabel("Note title", { exact: true }).fill("Existing draft");
    await app.evaluate(({ dialog }, files) => {
      dialog.showOpenDialog = (async () => ({ canceled: false, filePaths: files })) as typeof dialog.showOpenDialog;
    }, files);
    await page.locator(".cm-content:visible").fill("Keep this edit with the imported Notes.");
    await page.getByRole("button", { name: "Import Markdown…", exact: true }).click();
    await expect(page.getByLabel("Note title", { exact: true })).toHaveValue("Lecture");
    const figure = page.getByLabel("Rendered preview").getByRole("img", { name: "Course diagram" });
    await expect(figure).toHaveAttribute("src", "data:image/png;base64," + png.toString("base64"));
    await expect.poll(() => figure.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(2);
    await app.close();
    await fs.rename(input, path.join(directory, "moved"));

    app = await launch();
    page = await app.firstWindow();
    await page.locator(".note-card").filter({ hasText: "Follow-up" }).click();
    const preview = page.getByLabel("Rendered preview");
    if (!(await preview.isVisible())) await page.getByRole("button", { name: "Preview", exact: true }).click();
    const reloaded = preview.getByRole("img", { name: "same diagram" });
    await expect(reloaded).toHaveAttribute("src", "data:image/png;base64," + png.toString("base64"));
    await expect.poll(() => reloaded.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(2);
    const workspace = JSON.parse(await fs.readFile(path.join(root, "Data", "notes.json"), "utf8"));
    expect(workspace.notes).toEqual(expect.arrayContaining([
      expect.objectContaining({ title: "Existing draft", content: "Keep this edit with the imported Notes." })
    ]));
  } finally {
    await app.close();
    await fs.rm(directory, { recursive: true, force: true, maxRetries: 3 });
  }
});
