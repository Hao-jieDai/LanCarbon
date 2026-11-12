import { expect, test } from "@playwright/test";
import { checkGroupedPresentation, checkPresentation, checkTextOverflow } from "../fixtures/checkPresentation";

for (const [fixture, check] of [["course-slides", checkPresentation], ["text-overflow", checkTextOverflow], ["grouped-slides", checkGroupedPresentation]] as const) {
  test("imports and reads " + fixture + " offline on the tablet", async ({ page }) => {
    const external: string[] = [];
    page.on("request", r => { if (/^https?:/.test(r.url()) && !r.url().startsWith("http://127.0.0.1:5178/")) external.push(r.url()); });
    await page.goto("http://127.0.0.1:5178/tablet.html");
    await page.getByRole("button",{name:"Library",exact:true}).click();
    await page.locator('input[accept*=".pptx"]').setInputFiles("tests/fixtures/" + fixture + ".pptx");
    await page.getByRole("button",{name:fixture + ".pptx",exact:true}).click();
    await check(page);
    expect(external).toEqual([]);
  });
}
