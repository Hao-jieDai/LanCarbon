import { _electron as electron, expect, test } from "@playwright/test";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { checkChartProperties, checkGroupedPresentation, checkPresentation, checkTextOverflow, recordChartText } from "../fixtures/checkPresentation";

for (const [fixture, check] of [["course-slides", checkPresentation], ["text-overflow", checkTextOverflow], ["grouped-slides", checkGroupedPresentation], ["chart-properties", checkChartProperties]] as const) {
  test("opens " + fixture + " from Imports and paints slides in a workspace tab", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "lancarbon-slides-"));
    const imports = path.join(root, "Library/Imports/Course");
    await fs.mkdir(imports, { recursive: true });
    await fs.copyFile("tests/fixtures/" + fixture + ".pptx", path.join(imports, "Seminar.pptx"));
    const executablePath = process.env.E2E_EXECUTABLE;
    const app = await electron.launch({ executablePath, args: ["--disable-gpu", "--no-sandbox", ...(executablePath ? [] : [path.resolve(".")])], env: { ...process.env, LANCARBON_ROOT: root, E2E_USER_DATA_DIR: "" } });
    try {
      const page = await app.firstWindow();
      if (fixture === "chart-properties") await recordChartText(page);
      await page.getByRole("button", {name:"Library", exact:true}).click();
      await page.locator(".library-resource").filter({hasText:"Seminar.pptx"}).getByRole("button",{name:"Open Seminar.pptx",exact:true}).click();
      await expect(page.getByRole("tab",{name:"Seminar.pptx"})).toHaveAttribute("aria-selected","true");
      await check(page);
    } finally {
      await app.close();
      await fs.rm(root, {recursive:true,force:true,maxRetries:4,retryDelay:250});
    }
  });
}
