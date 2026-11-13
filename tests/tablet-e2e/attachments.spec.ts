import { test, expect } from "@playwright/test";
import { pdfFixture } from "../fixtures/library";

test("drag a PDF into a Note, reopen it from preview and Library, then join a Book", async ({ page }) => {
  await page.goto("http://127.0.0.1:5178/tablet.html");
  await page.getByRole("button",{name:"＋ New Note",exact:true}).click();
  await page.getByLabel("Note title",{exact:true}).fill("Attachment note");
  const transfer = await page.evaluateHandle(base64 => {
    const data = new DataTransfer(); data.items.add(new File([Uint8Array.from(atob(base64), c=>c.charCodeAt(0))], "Lecture.pdf", {type:"application/pdf"})); return data;
  }, pdfFixture().toString("base64"));
  await page.locator(".cm-content").dispatchEvent("drop",{dataTransfer:transfer});
  await expect(page.locator(".cm-content")).toContainText("Lecture.pdf");
  await page.getByRole("button",{name:"Preview",exact:true}).click();
  await page.locator(".tablet-preview a[data-asset-id]").click();
  await expect(page.locator(".tablet-pdf-page canvas")).toBeVisible();
  await expect(page.locator(".reading-toolbar .reader-nav")).toBeVisible();
  await expect(page.locator(".tablet-reader>.reader-nav")).toHaveCount(0);
  for (const width of [1440, 1000, 760]) {
    await page.setViewportSize({width,height:960});
    const toolbar=page.locator(".reading-toolbar");
    await expect.poll(()=>toolbar.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
    const title=await toolbar.locator("strong").boundingBox(), nav=await toolbar.locator(".reader-nav").boundingBox();
    expect(title && nav && Math.abs(title.y+title.height/2-nav.y-nav.height/2)).toBeLessThanOrEqual(2);
    await expect(page.locator(".tablet-sync-status")).toBeVisible();
  }
  await page.setViewportSize({width:1440,height:960});
  await page.getByRole("button",{name:"Library",exact:true}).click();
  await expect(page.locator(".shelf-kind[data-format=pdf]")).toHaveCount(1);
  await page.getByRole("table",{name:"Library files"}).getByRole("button",{name:"Lecture.pdf",exact:true}).click();
  await expect(page.locator(".tablet-pdf-page canvas")).toBeVisible();
  await page.getByRole("button",{name:"Books",exact:true}).click();
  await page.getByRole("button",{name:"＋ New Book",exact:true}).click();
  await page.getByLabel("Book title",{exact:true}).fill("Course Book");
  await page.getByRole("button",{name:"Attachment note",exact:true}).first().click();
  await page.getByRole("button",{name:"Add to Book",exact:true}).click();
  await page.getByRole("dialog",{name:"Add to Book"}).getByRole("button",{name:"Add",exact:true}).click();
  await expect(page.locator(".writing-location")).toContainText("Course Book");
  await expect(page.getByRole("button",{name:"Add to Book",exact:true})).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".writing-location")).toContainText("Course Book");
  await expect(page.locator(".tablet-preview a[data-asset-id]")).toContainText("Lecture.pdf");
});

test("last successful sync remains visible across other notices and reload", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("lancarbon-last-sync:", "2026-11-13T08:12:00.000Z"));
  await page.goto("http://127.0.0.1:5178/tablet.html");
  await expect(page.locator(".tablet-sync-status")).toContainText("2026-11-13");
  await page.getByRole("button",{name:"Library",exact:true}).click();
  await expect(page.locator(".tablet-notice")).toBeVisible();
  await expect(page.locator(".tablet-sync-status")).toContainText("2026-11-13");
  await page.reload(); await expect(page.locator(".tablet-sync-status")).toContainText("2026-11-13");
});
