import { expect, test } from "@playwright/test";
import { checkPresentation } from "../fixtures/checkPresentation";

test("imports course slides on the tablet and reads both slides offline", async ({ page }) => {
  const external: string[] = [];
  page.on("request", r => { if (/^https?:/.test(r.url()) && !r.url().startsWith("http://127.0.0.1:5178/")) external.push(r.url()); });
  await page.goto("http://127.0.0.1:5178/tablet.html");
  await page.getByRole("button",{name:"Library",exact:true}).click();
  await page.locator('input[accept*=".pptx"]').setInputFiles("tests/fixtures/course-slides.pptx");
  await page.getByRole("button",{name:"course-slides.pptx",exact:true}).click();
  await checkPresentation(page);
  expect(external).toEqual([]);
});
