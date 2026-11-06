import { test, expect, chromium, type Page } from '@playwright/test';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pdfFixture, epubFixture } from '../fixtures/library';
import { readerEpubFixture } from '../fixtures/epub';
import { readerPdfFixture } from '../fixtures/reader';
async function selectText(page: Page, selector: string) {
  await page.locator(selector).first().evaluate(el => { const r = document.createRange(); r.selectNodeContents(el); const s = window.getSelection()!; s.removeAllRanges(); s.addRange(r); el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true })); });
}
test('local Notes, Books, image preview and cold browser restart preserve content', async () => {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'lc-tablet-browser-'));
  let context = await chromium.launchPersistentContext(profile, { channel: 'msedge', headless: true, viewport: { width: 1440, height: 960 } });
  try {
    let page = context.pages()[0]; const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://127.0.0.1:5178/tablet.html'); await page.getByRole('button', { name: '＋ New Note', exact: true }).click();
    await page.getByLabel('Note title', { exact: true }).fill('课堂笔记'); await page.locator('.cm-content').fill('第一段中文笔记。\n\n## Formula\n\n$E=mc^2$');
    await page.locator('input[type=file]').nth(0).setInputFiles({ name: 'diagram.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64') });
    await expect(page.getByText('文件已保存到本机', { exact: true })).toBeVisible(); await page.getByRole('button', { name: 'Preview', exact: true }).click();
    await expect(page.locator('.tablet-preview img')).toBeVisible(); await expect(page.locator('.tablet-preview .katex')).toHaveCount(1);
    await page.getByRole('button', { name: 'Books', exact: true }).click(); await page.getByRole('button', { name: '＋ New Book' }).click();
    await page.getByLabel('Book title', { exact: true }).fill('课程资料'); await page.getByRole('button', { name: '＋ New page' }).click();
    await page.getByLabel('Note title', { exact: true }).fill('第二章'); await page.getByRole('button', { name: 'Edit', exact: true }).click(); await page.locator('.cm-content').fill('Book 页面内容');
    await page.getByRole('button', { name: '保存', exact: true }).click(); await expect(page.locator('.save-status')).toHaveText('已保存');
    await page.screenshot({ path: 'acceptance/harmony/tablet-book.png' }); await context.close();
    context = await chromium.launchPersistentContext(profile, { channel: 'msedge', headless: true, viewport: { width: 1440, height: 960 } }); page = context.pages()[0];
    await page.goto('http://127.0.0.1:5178/tablet.html'); await expect(page.getByRole('button', { name: '课堂笔记', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Books', exact: true }).click(); await page.getByLabel('Book', { exact: true }).selectOption({ label: '课程资料' });
    await page.getByRole('button', { name: '第二章', exact: true }).click(); await expect(page.locator('.cm-content')).toContainText('Book 页面内容'); expect(errors).toEqual([]);
  } finally { await context.close(); await fs.rm(profile, { recursive: true, force: true }); }
});
test('PDF selection, annotations, EPUB reading and explicitly triggered continuous translation', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { (window as any).translationRequests = []; (window as any).LanCarbonNative = { invoke(id: number, method: string, raw: string) { const value = JSON.parse(raw); if (method === 'translate') { (window as any).translationRequests.push(value); (window as any).lanCarbonReply({ id, ok: true, value: JSON.stringify({ choices: [{ message: { content: '模拟翻译：' + value.text } }] }) }); } } }; });
  await page.goto('http://127.0.0.1:5178/tablet.html'); await page.getByRole('button', { name: 'Library', exact: true }).click();
  await page.locator('input[type=file]').nth(1).setInputFiles({ name: 'Research.pdf', mimeType: 'application/pdf', buffer: pdfFixture() });
  await expect(page.getByText('文件已保存到本机', { exact: true })).toBeVisible(); await page.getByRole('button', { name: 'Research.pdf', exact: true }).click();
  await expect(page.locator('.textLayer')).toContainText('Climate change affects investment.');
  // Actual pointer drag verifies selection remains aligned with the visible PDF text.
  const span = page.locator('.textLayer span').filter({ hasText: 'Climate change' }).first(), box = (await span.boundingBox())!;
  await page.mouse.move(box.x + 1, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + box.width - 1, box.y + box.height / 2, { steps: 12 }); await page.mouse.up();
  await expect(page.getByRole('button', { name: 'highlight', exact: true })).toBeEnabled(); await page.getByRole('button', { name: 'highlight', exact: true }).click();
  await expect(page.getByText('Annotations (1)', { exact: true })).toBeVisible(); await expect(page.locator('.tablet-mark').first()).toBeVisible();
  await page.getByRole('button', { name: 'Translate', exact: true }).click(); await page.getByText('翻译设置', { exact: true }).click();
  await page.getByLabel('模型 ID').fill('mock-translation'); await page.getByLabel('API Key').fill('mock-key'); await page.getByLabel('Continuous translation (Z)').check();
  expect(await page.evaluate(() => (window as any).translationRequests.length)).toBe(0);
  await page.locator('input[type=file]').nth(1).setInputFiles({ name: 'Reading.epub', mimeType: 'application/epub+zip', buffer: readerEpubFixture() });
  await expect(page.getByRole('button', { name: 'Reading.epub', exact: true })).toBeVisible(); await page.getByRole('button', { name: 'Reading.epub', exact: true }).click();
  await expect(page.locator('.tablet-epub')).toContainText('Climate change affects investment.'); await selectText(page, '.tablet-epub p');
  await page.getByRole('button', { name: '下一页', exact: true }).click(); await expect(page.locator('.tablet-epub')).toContainText('Energy transition evidence'); await selectText(page, '.tablet-epub p');
  await expect(page.getByLabel('Translation source')).toHaveValue(/Climate change affects investment\.[\s\S]*Energy transition evidence/);
  await page.getByRole('button', { name: '翻译', exact: true }).click(); await expect(page.locator('.translation-output')).toContainText('模拟翻译');
  expect(await page.evaluate(() => (window as any).translationRequests.length)).toBe(1);
  await page.screenshot({ path: 'acceptance/harmony/tablet-reader.png' }); expect(errors).toEqual([]);
  await page.reload(); await page.getByRole('button', { name: 'Library', exact: true }).click(); await page.getByRole('button', { name: 'Research.pdf', exact: true }).click(); await expect(page.getByText('Annotations (1)', { exact: true })).toBeVisible();
});
test('compressed EPUB runs without document scripts or external requests', async ({ page }) => {
  const remote: string[] = []; page.on('request', r => { if (!r.url().startsWith('http://127.0.0.1:5178') && !r.url().startsWith('blob:')) remote.push(r.url()); });
  await page.goto('http://127.0.0.1:5178/tablet.html'); await page.getByRole('button', { name: 'Library', exact: true }).click();
  const epub = epubFixture({ 'OEBPS/chapter.xhtml': '<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>Safe chapter</h1><script>window.documentWasExecuted=true</script><img src="https://example.com/tracker.png"/><p>Readable text.</p></body></html>' }, true);
  await page.locator('input[type=file]').nth(1).setInputFiles({ name: 'Compressed.epub', mimeType: 'application/epub+zip', buffer: epub }); await page.getByRole('button', { name: 'Compressed.epub', exact: true }).click(); await expect(page.locator('.tablet-epub')).toContainText('Readable text.');
  expect(await page.evaluate(() => (window as any).documentWasExecuted)).toBeUndefined(); expect(remote).toEqual([]);
});
test('PDF selection can accumulate across pages with Z and stays aligned after resize', async ({ page }) => {
  await page.goto('http://127.0.0.1:5178/tablet.html'); await page.getByRole('button', { name: 'Library', exact: true }).click();
  await page.locator('input[type=file]').nth(1).setInputFiles({ name: 'Two-pages.pdf', mimeType: 'application/pdf', buffer: readerPdfFixture(2) });
  await page.getByRole('button', { name: 'Two-pages.pdf', exact: true }).click(); await expect(page.locator('.textLayer')).toContainText('Climate investment page 1.');
  await selectText(page, '.textLayer span'); await page.getByRole('button', { name: 'Translate', exact: true }).click();
  await page.keyboard.press('z'); await expect(page.getByLabel('Continuous translation (Z)')).toBeChecked();
  await page.getByRole('button', { name: '下一页', exact: true }).click(); await expect(page.locator('.textLayer')).toContainText('Climate investment page 2.');
  await page.setViewportSize({ width: 1100, height: 900 });
  const span = page.locator('.textLayer span').filter({ hasText: 'Climate investment page 2.' }).first(); await expect(span).toBeVisible();
  // Wait for the new fit-width layout, then select using physical pointer coordinates.
  await expect.poll(async () => (await page.locator('.tablet-pdf-page').boundingBox())!.width).toBeLessThan(600);
  const box = (await span.boundingBox())!; await page.mouse.move(box.x + 1, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + box.width - 1, box.y + box.height / 2, { steps: 10 }); await page.mouse.up();
  await expect(page.getByLabel('Translation source')).toHaveValue(/Climate investment page 1\.[\s\S]*Climate investment page 2\./);
});
