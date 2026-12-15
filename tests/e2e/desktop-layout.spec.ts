import { _electron as electron, expect, test } from "@playwright/test";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { addNoteToBook, createBook } from "../../src/shared/books";
import { createNote } from "../../src/shared/notes";
import { selectTheme } from "./theme";

test("workspace navigation, tabs and Book actions stay accessible in both themes", async ({}, info) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "lancarbon-desktop-layout-"));
  const review = createNote({
    title: "Literature review protocol", tags: ["Research", "Carbon markets"], pinned: true,
    content: "## Research question\n\nHow do allowance allocation rules affect investment decisions?\n\n## Reading sequence\n\n1. Compare how each paper defines its market and observation period.\n2. Record the source for each estimate.\n3. Separate the policy rule from the response observed in the data.\n\n## Open questions\n\nWhich comparisons are robust to changes in the allocation rule?"
  });
  const lecture = createNote({ title: "Lecture notes", content: "## Allowance allocation\n\nCompare grandfathering with output-based allocation." });
  const field = createNote({ title: "Fieldwork questions", content: "## Interviews\n\nWhen do firms revise their investment plans?" });
  const { book, homeNote } = createBook("Carbon Market Notebook");
  homeNote.content = "## Research design\n\nThis notebook collects the literature, methods and fieldwork questions for a study of emissions trading.";
  const section = createNote({ title: "Market design", content: "## Allocation mechanisms\n\nTrack how the initial distribution of allowances changes over time." });
  const example = addNoteToBook(book, section, { section: true });
  await fs.mkdir(path.join(root, "Data"));
  await fs.writeFile(path.join(root, "Data", "notes.json"), JSON.stringify({ version: 2, notes: [review, lecture, field, homeNote, section], books: [example] }));
  const executablePath = process.env.E2E_EXECUTABLE;
  const app = await electron.launch({
    ...(executablePath ? { executablePath } : {}),
    args: ["--disable-gpu", "--no-sandbox", ...(executablePath ? [] : [path.resolve(".")])],
    env: { ...process.env, LANCARBON_ROOT: root, E2E_USER_DATA_DIR: "" }
  });
  try {
    const page = await app.firstWindow();
    await page.setViewportSize({ width: 1440, height: 900 });
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const workspaces = page.getByRole("navigation", { name: "Workspace mode" });
    const go = (name: string) => workspaces.getByRole("button", { name, exact: true }).click();
    await go("Notes");
    for (const note of [review, lecture, field]) await button(note.title).click();
    await page.getByRole("tab", { name: new RegExp(review.title) }).click();
    await button("Preview").click();
    await page.emulateMedia({ reducedMotion: "no-preference" });
    for (const theme of ["Light", "Dark"] as const) {
      await selectTheme(page, theme);
      const mark = page.locator(".desktop-head .brand-mark");
      await expect(mark).toHaveAttribute("src", theme === "Dark" ? "./icon-dark.png" : "./icon.png");
      await mark.evaluate((image: HTMLImageElement) => image.decode());
      const create = button("New Note");
      const fill = await page.locator("html").evaluate(el => {
        const probe = window.document.createElement("div");
        probe.style.backgroundColor = "var(--accent-fill)";
        el.append(probe);
        const color = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return color;
      });
      if (theme === "Dark") expect(fill).toBe("rgb(163, 95, 101)");
      await expect(create).toHaveCSS("background-color", fill);
      await create.hover();
      if (theme === "Dark") await expect.poll(() => create.evaluate(node => {
        const [r, g, b] = getComputedStyle(node).backgroundColor.match(/[\d.]+/g)!.map(Number);
        return r > b && b > g && (b - g) / (r - g) < 0.12;
      })).toBe(true);
      await expect.poll(() => create.evaluate(node => getComputedStyle(node, "::before").animationName)).toBe("trace-rim");
      await page.mouse.down();
      await expect(create).toHaveCSS("scale", "0.975");
      // Release outside the control so the test does not create another note.
      await page.mouse.move(1, 1);
      await page.mouse.up();
      await expect(create).toHaveCSS("scale", "none");
      await button("Workspace tools").click();
      await expect(page.locator(".workspace-tools-menu")).toHaveCSS("backdrop-filter", /blur/);
      await page.keyboard.press("Escape");
      await expect(page.locator(".workspace-tools-menu")).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Research question", exact: true })).toBeVisible();
      await expect(page.getByLabel("On this note").locator("[aria-current]")).toHaveText("Research question");
      await expect(page.getByRole("tab", { name: new RegExp(review.title) })).toHaveAttribute("aria-selected", "true");
      await expect(button("Toggle translation")).toBeVisible();
      await expect(button("Sync")).toBeVisible();
      await expect(page.locator(".toast")).toHaveText("");
      await page.screenshot({ path: info.outputPath("notes-" + theme + ".png"), animations: "disabled" });
      await go("Books");
      await page.getByLabel("Select Book").selectOption(example.id);
      await button("Build").click();
      await expect(page.getByRole("heading", { name: "Check and Build" })).toBeVisible();
      await button("Close").click();
      await button("AI Chat").click();
      const chat = page.getByRole("complementary", { name: "Page sidebar" });
      await expect(chat).toBeVisible();
      const document = page.locator(".writing-book");
      const sheet = await document.boundingBox();
      const side = await chat.boundingBox();
      expect(sheet!.width).toBeGreaterThan(650);
      expect(sheet!.x + sheet!.width).toBeLessThanOrEqual(side!.x + 1);
      await expect(document.getByLabel("Note title")).toBeInViewport();
      await expect(button("Publish")).toBeInViewport();
      await expect(button("Publish")).toHaveCSS("background-color", fill);
      await expect(chat.locator(".ai-composer-actions button.primary-button")).toBeDisabled();
      await page.screenshot({ path: info.outputPath("book-chat-" + theme + ".png"), animations: "disabled" });
      await button("Publish").click();
      await expect(page.getByRole("heading", { name: "GitHub Publishing" })).toBeVisible();
      await button("Close").click();
      await go("Workshop");
      await button("Usage").click();
      await expect(page.getByRole("region", { name: "Token activity" })).toBeVisible();
      await go("Library");
      await expect(page.getByLabel("Find Library resource")).toBeVisible();
      await go("Notes");
      await page.getByRole("tab", { name: new RegExp(review.title) }).click();
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    const create = button("New Note");
    await create.hover();
    expect(await create.evaluate(node => getComputedStyle(node, "::before").animationName)).toBe("none");
    await page.setViewportSize({ width: 900, height: 660 });
    for (const name of ["Notes", "Books", "Workshop", "Library"]) {
      await go(name);
      await expect(button("Sync")).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  } finally {
    await app.close();
    await fs.rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  }
});
