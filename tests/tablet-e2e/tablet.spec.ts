import { test, expect, chromium, type Page } from '@playwright/test';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pdfFixture, epubFixture } from '../fixtures/library';
import { readerEpubFixture } from '../fixtures/epub';
import { readerPdfFixture } from '../fixtures/reader';
import { createBook, addNoteToBook } from '../../src/shared/books';
import { createNote } from '../../src/shared/notes';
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
    await expect(page.getByText('File saved on this device', { exact: true })).toBeVisible(); await page.getByRole('button', { name: 'Preview', exact: true }).click();
    await expect(page.locator('.tablet-preview img')).toBeVisible(); await expect(page.locator('.tablet-preview .katex')).toHaveCount(1);
    await page.getByRole('button', { name: 'Books', exact: true }).click(); await page.getByRole('button', { name: '＋ New Book' }).click();
    await page.getByLabel('Book title', { exact: true }).fill('课程资料'); await page.getByRole('button', { name: '＋ Section', exact: true }).click();
    await page.getByLabel('Note title', { exact: true }).fill('第二章'); await page.locator('.cm-content').fill('Book 页面内容');
     await expect(page.locator('.save-status')).toHaveText('Saved');
    await page.screenshot({ path: 'acceptance/harmony/tablet-book.png' }); await context.close();
    context = await chromium.launchPersistentContext(profile, { channel: 'msedge', headless: true, viewport: { width: 1440, height: 960 } }); page = context.pages()[0];
    await page.goto('http://127.0.0.1:5178/tablet.html'); await expect(page.locator('.cm-content')).toHaveText('Book 页面内容');
    await expect(page.locator('.tablet-tab-open')).toHaveText(['课堂笔记','课程资料','第二章']);
    await page.getByRole('button', { name: 'Books', exact: true }).click(); await page.getByRole('button', { name: 'Open Book 课程资料', exact: true }).click();
    await page.locator('.tablet-sidebar').getByRole('button', { name: '第二章', exact: true }).click(); await expect(page.locator('.cm-content')).toContainText('Book 页面内容'); expect(errors).toEqual([]);
  } finally { await context.close(); await fs.rm(profile, { recursive: true, force: true }); }
});
test('PDF selection, annotations, EPUB reading and automatic continuous translation', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { (window as any).translationRequests = []; (window as any).LanCarbonNative = { invoke(id: number, method: string, raw: string) { const value = JSON.parse(raw); if (method === 'translation.save') (window as any).lanCarbonReply({id,ok:true,value:''}); if (method === 'translate') { (window as any).translationRequests.push(value); (window as any).lanCarbonReply({ id, ok: true, value: JSON.stringify({ choices: [{ message: { content: '模拟翻译：' + value.text } }] }) }); } } }; });
  await page.goto('http://127.0.0.1:5178/tablet.html'); await page.getByRole('button', { name: 'Library', exact: true }).click();
  await page.locator('input[type=file]').nth(1).setInputFiles({ name: 'Research.pdf', mimeType: 'application/pdf', buffer: pdfFixture() });
  await expect(page.getByText('File saved on this device', { exact: true })).toBeVisible(); await page.getByRole('button', { name: 'Research.pdf', exact: true }).click();
  await expect(page.locator('.textLayer')).toContainText('Climate change affects investment.');
  // Actual pointer drag verifies selection remains aligned with the visible PDF text.
  const span = page.locator('.textLayer span').filter({ hasText: 'Climate change' }).first(), box = (await span.boundingBox())!;
  await page.mouse.move(box.x + 1, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + box.width - 1, box.y + box.height / 2, { steps: 12 }); await page.mouse.up();
  await expect(page.getByRole('button', { name: 'highlight', exact: true })).toBeEnabled(); await page.getByRole('button', { name: 'highlight', exact: true }).click();
  await expect(page.getByText('Annotations (1)', { exact: true })).toBeVisible(); await expect(page.locator('.tablet-mark').first()).toBeVisible();
  await page.getByRole('button', { name: 'Translate', exact: true }).click(); await page.getByText('Translation settings', { exact: true }).click();
  await page.getByLabel('Model ID').fill('mock-translation'); await page.getByLabel('API Key').fill('mock-key'); await page.getByLabel('Continuous translation (Z)').check();
  expect(await page.evaluate(() => (window as any).translationRequests.length)).toBe(0);
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await page.locator('input[type=file]').nth(1).setInputFiles({ name: 'Reading.epub', mimeType: 'application/epub+zip', buffer: readerEpubFixture() });
  await expect(page.getByRole('button', { name: 'Reading.epub', exact: true })).toBeVisible(); await page.getByRole('button', { name: 'Reading.epub', exact: true }).click();
  await expect(page.locator('.tablet-epub')).toContainText('Climate change affects investment.'); await selectText(page, '.tablet-epub p');
  await page.getByRole('button', { name: 'Next', exact: true }).click(); await expect(page.locator('.tablet-epub')).toContainText('Energy transition evidence'); await selectText(page, '.tablet-epub p');
  await expect(page.getByLabel('Translation source')).toHaveValue(/Climate change affects investment\.[\s\S]*Energy transition evidence/);
  await expect(page.locator('.tablet-panel').getByRole('button', { name: 'Translate', exact: true })).toHaveCount(0); await page.getByRole('button', {name:'Save translation settings'}).click(); await expect(page.locator('.translation-output')).toContainText('模拟翻译');
  expect(await page.evaluate(() => (window as any).translationRequests.length)).toBe(1);
  await page.getByLabel('Translation source').fill('先选的文字'); await page.getByLabel('Translation source').fill('最后选定的文字');
  await expect(page.locator('.translation-output')).toContainText('最后选定的文字');
  expect(await page.evaluate(() => (window as any).translationRequests.map((r: any) => r.text))).not.toContain('先选的文字');
  await page.keyboard.press('Control+Alt+t'); await expect(page.locator('.translation-output')).toHaveCount(0);
  await selectText(page,'.tablet-epub p'); const count = await page.evaluate(() => (window as any).translationRequests.length);
  await page.waitForTimeout(650); expect(await page.evaluate(() => (window as any).translationRequests.length)).toBe(count);
  await page.screenshot({ path: 'acceptance/harmony/tablet-reader.png' }); expect(errors).toEqual([]);
  await page.reload(); await page.getByRole('button', { name: 'Library', exact: true }).click(); await page.getByRole('table',{name:'Library files'}).getByRole('button', { name: 'Research.pdf', exact: true }).click(); await expect(page.getByText('Annotations (1)', { exact: true })).toBeVisible();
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
  await page.getByRole('button', { name: 'Next', exact: true }).click(); await expect(page.locator('.textLayer')).toContainText('Climate investment page 2.');
  await page.setViewportSize({ width: 1100, height: 900 });
  const span = page.locator('.textLayer span').filter({ hasText: 'Climate investment page 2.' }).first(); await expect(span).toBeVisible();
  // Wait for the new fit-width layout, then select using physical pointer coordinates.
  await expect.poll(async () => (await page.locator('.tablet-pdf-page').boundingBox())!.width).toBeLessThan(600);
  const box = (await span.boundingBox())!; await page.mouse.move(box.x + 1, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + box.width - 1, box.y + box.height / 2, { steps: 10 }); await page.mouse.up();
  await expect(page.getByLabel('Translation source')).toHaveValue(/Climate investment page 1\.[\s\S]*Climate investment page 2\./);
});


test('Book home renames, nested contents and tabs retain the correct book after restart', async ({ page }) => {
  const first = createBook('原书名'), second = createBook('统计课');
  first.homeNote.title = '独立的旧首页标题';
  const chapter = createNote({ title: '第一章', content: '原有章节正文' });
  const child = createNote({ title: '习题', content: '嵌套页面正文' });
  let book = addNoteToBook(first.book, chapter);
  const chapterId = Object.values(book.pages).find(p => p.noteId === chapter.id)!.id;
  book = addNoteToBook(book, child, { parentPageId: chapterId });
  const seed = { notes: [first.homeNote, chapter, child, second.homeNote], books: [book, second.book], folders: [], documents: [], assets: [], annotations: [] };
  await page.goto('http://127.0.0.1:5178/tablet.html');
  await expect(page.getByText('Local workspace ready', { exact: true })).toBeVisible();
  // Seed the existing database while the editor is closed so its autosave cannot overwrite the fixture.
  await page.route('**/seed.html', route => route.fulfill({ contentType: 'text/html', body: '<title>Seed</title>' }));
  await page.goto('http://127.0.0.1:5178/seed.html');
  // Simulate upgrading an existing workspace that predates session preferences.
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(data => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('lancarbon-harmony-validation-1', 1);
    request.onsuccess = () => { const db = request.result, tx = db.transaction('state', 'readwrite'); tx.objectStore('state').put(data, 'data'); tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => reject(tx.error); };
    request.onerror = () => reject(request.error);
  }), seed);
  await page.goto('http://127.0.0.1:5178/tablet.html');
  // Existing independent titles are preserved until the user edits the home title.
  await expect(page.getByRole('button', { name: 'Open Book 原书名', exact: true })).toBeVisible();
  await expect(page.getByLabel('Book title', { exact: true })).toHaveValue('独立的旧首页标题');
  await page.getByLabel('Book title', { exact: true }).fill('能源课程');
  const firstGroup = page.getByRole('region', { name: 'Book: 能源课程', exact: true });
  await expect(firstGroup.getByRole('button', { name: 'Home', exact: true })).toHaveAttribute('aria-current', 'page');
  await firstGroup.getByRole('button', { name: '习题', exact: true }).click();
  await expect(page.locator('.cm-content')).toHaveText('嵌套页面正文');
  await page.getByLabel('Note title', { exact: true }).fill('课堂练习');
  await expect(page.getByRole('button', { name: 'Open Book 能源课程', exact: true })).toBeVisible();
  const chapterBox = (await firstGroup.getByRole('button', { name: '第一章', exact: true }).boundingBox())!;
  const childBox = (await firstGroup.getByRole('button', { name: '课堂练习', exact: true }).boundingBox())!;
  const bookBox = (await firstGroup.getByRole('button', { name: 'Open Book 能源课程', exact: true }).boundingBox())!;
  expect(chapterBox.x).toBeGreaterThan(bookBox.x); expect(childBox.x).toBeGreaterThan(chapterBox.x);
  await page.getByRole('button', { name: 'Open Book 统计课', exact: true }).click();
  await firstGroup.getByRole('button', { name: 'Collapse 能源课程', exact: true }).click();
  await expect(firstGroup.getByRole('button', { name: '课堂练习', exact: true })).toBeHidden();
  await page.locator('.tablet-tabs').getByRole('button', { name: '课堂练习', exact: true }).click();
  await expect(firstGroup.getByRole('button', { name: 'Expand 能源课程' })).toHaveAttribute('aria-expanded','false');
  await expect(page.locator('.cm-content')).toHaveText('嵌套页面正文');
  await firstGroup.getByRole('button', { name: 'Expand 能源课程' }).click();
  await expect(firstGroup.getByRole('button', { name: '课堂练习', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.writing-location')).toContainText('能源课程');
  await firstGroup.getByRole('button', { name: '＋ Section', exact: true }).click();
  await page.getByLabel('Note title', { exact: true }).fill('新增页面');
  await page.locator('.cm-content').fill('新页面正文');

  await expect(page.locator('.save-status')).toHaveText('Saved');
  await page.reload();
  const restored = page.getByRole('region', { name: 'Book: 能源课程', exact: true });
  await expect(page.getByLabel('Note title', { exact: true })).toHaveValue('新增页面');
  await restored.getByRole('button', { name: '新增页面', exact: true }).click();
  await expect(page.locator('.cm-content')).toHaveText('新页面正文');
  await expect(page.getByRole('region', { name: 'Book: 统计课', exact: true }).getByRole('button', { name: '新增页面', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Open Book 统计课', exact: true }).click();
  await page.getByRole('button', { name: 'Close 统计课 tab', exact: true }).click();
  await expect(page.locator('.writing-location')).toContainText('能源课程');
  await expect(restored.getByRole('button', { name: '新增页面', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.screenshot({ path: 'acceptance/harmony/tablet-book-tree.png' });
});

test('PDF renders and selects text when recent Map APIs are absent in both page and worker', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    for (const prototype of [Map.prototype, WeakMap.prototype]) for (const name of ['getOrInsert', 'getOrInsertComputed']) delete (prototype as any)[name];
  });
  let workerRequests = 0;
  await page.route(/pdf\.worker.*\.mjs/, async route => {
    workerRequests++;
    const response = await route.fetch();
    await route.fulfill({ response, body: 'for (const p of [Map.prototype, WeakMap.prototype]) for (const n of ["getOrInsert", "getOrInsertComputed"]) delete p[n];\n' + await response.text() });
  });
  await page.goto('http://127.0.0.1:5178/tablet.html'); await page.getByRole('button', { name: 'Library', exact: true }).click();
  await page.locator('input[type=file]').nth(1).setInputFiles({ name: 'Compatible.pdf', mimeType: 'application/pdf', buffer: readerPdfFixture(2) });
  await page.getByRole('button', { name: 'Compatible.pdf', exact: true }).click();
  await expect(page.locator('.textLayer')).toContainText('Climate investment page 1.');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.locator('.textLayer')).toContainText('Climate investment page 2.');
  await selectText(page, '.textLayer span'); await expect(page.getByRole('button', { name: 'highlight', exact: true })).toBeEnabled();
  await expect(page.locator('.tablet-reader [role=alert]')).toHaveCount(0);
  expect(workerRequests).toBeGreaterThan(0); expect(errors).toEqual([]);
});

test('Library groups assets, follows reference names, protects used files and persists deletions', async ({ page }) => {
  await page.goto('http://127.0.0.1:5178/tablet.html'); await page.getByRole('button', { name: '＋ New Note', exact: true }).click();
  await page.getByLabel('Note title', { exact: true }).fill('附件验收');
  await page.locator('input[type=file]').nth(0).setInputFiles({ name: 'diagram.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64') });
  await expect(page.locator('.cm-content')).toContainText('diagram.png');
  const markdown = (await page.locator('.cm-content').innerText()).trim(), renamed = markdown.replace('diagram.png', '课堂示意图');
  await page.locator('.cm-content').fill(renamed);
  await expect(page.locator('.save-status')).toHaveText('Saved');
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(page.getByRole('table', {name:'Library files'}).getByRole('button',{name:'课堂示意图',exact:true})).toBeVisible();
  await page.getByRole('button', { name: 'Source materials', exact: true }).click();
  const assets = page.getByRole('table', { name: 'Library files', exact: true });
  await expect(assets.getByText('课堂示意图', { exact: true })).toBeVisible();
  await assets.getByRole('button', { name: '课堂示意图', exact: true }).click();
  await page.locator('.content-toolbar').getByRole('button', { name: 'Delete 课堂示意图', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete file', exact: true });
  await expect(dialog).toContainText('This file is still in use'); await expect(dialog.getByRole('button', { name: 'Confirm deletion', exact: true })).toBeDisabled();
  await dialog.getByRole('button', { name: '附件验收', exact: true }).click();
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(page.locator('.tablet-preview img')).toBeVisible();
  await expect(page.locator('.tablet-preview img')).toHaveAttribute('alt', '课堂示意图');
  await page.reload(); await page.getByRole('button', { name: 'Library', exact: true }).click();
  await page.getByRole('button', { name: 'Source materials', exact: true }).click();
  await expect(assets.getByText('课堂示意图', { exact: true })).toBeVisible();
  const writingTab = page.locator('.tablet-tabs').getByRole('button', { name: '附件验收', exact: true });
  await writingTab.click();
  await page.getByRole('button',{name:'Edit',exact:true}).click();
  await page.locator('.cm-content').fill('图片引用已移除，正文保留');
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await assets.getByRole('button', { name: '课堂示意图', exact: true }).click();
  await page.locator('.content-toolbar').getByRole('button', { name: 'Delete 课堂示意图', exact: true }).click();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: 'Source materials', exact:true }).click();
  await expect(assets.getByText('课堂示意图', { exact: true })).toBeVisible();
  await assets.getByRole('button', { name: '课堂示意图', exact: true }).click();
  await page.locator('.content-toolbar').getByRole('button', { name: 'Delete 课堂示意图', exact: true }).click();
  await dialog.getByRole('button', { name: 'Confirm deletion', exact: true }).click();
  await expect(assets.getByText('课堂示意图', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await page.locator('input[type=file]').nth(1).setInputFiles({ name: 'Delete-me.pdf', mimeType: 'application/pdf', buffer: pdfFixture() });
  await page.getByRole('button', { name: 'Delete-me.pdf', exact: true }).click();
  await expect(page.locator('.textLayer')).toContainText('Climate change'); await selectText(page, '.textLayer span');
  await page.getByRole('button', { name: 'highlight', exact: true }).click();
  await page.getByRole('button', { name: 'Delete Delete-me.pdf', exact: true }).click();
  await expect(dialog).toContainText('1 annotation?'); await dialog.getByRole('button', { name: 'Confirm deletion', exact: true }).click();
  await expect(page.locator('.tablet-reader')).toHaveCount(0);
  await page.reload(); await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Delete-me.pdf', exact: true })).toHaveCount(0);
  await writingTab.click();
  await expect(page.locator('.cm-content')).toHaveText('图片引用已移除，正文保留');
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await page.getByRole('button', { name: 'Source materials', exact: true }).click();
  await expect(assets.getByText('课堂示意图', { exact: true })).toHaveCount(0);
  await page.locator('input[type=file]').nth(1).setInputFiles({ name: 'Reimport.pdf', mimeType: 'application/pdf', buffer: pdfFixture() });
  await page.getByRole('button', { name: 'Reimport.pdf', exact: true }).click();
  await expect(page.locator('.textLayer')).toContainText('Climate change'); await expect(page.getByText('Annotations (0)', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'acceptance/harmony/tablet-library-folders.png' });
});

for (const format of ['pdf', 'epub'] as const) {
  test(format + ' comments, location, cancel and confirmed deletion persist across reopening', async ({ page }) => {
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const title = 'Annotations.' + format, isPdf = format === 'pdf';
    await page.goto('http://127.0.0.1:5178/tablet.html');
    await button('Library').click();
    await page.locator('input[type=file]').nth(1).setInputFiles({
      name: title, mimeType: isPdf ? 'application/pdf' : 'application/epub+zip',
      buffer: isPdf ? readerPdfFixture(2) : readerEpubFixture()
    });
    await button(title).click();
    const text = isPdf ? '.textLayer span' : '.epub-prose p';
    await expect(page.locator(text).first()).toContainText('Climate');
    await selectText(page, text);
    await button('comment').click();
    await page.getByRole('dialog').getByRole('textbox', {name:'Comment', exact:true}).fill('First thought');
    await button('Save annotation').click();
    const summary = page.getByText('Annotations (1)', { exact: true });
    await summary.click();
    await expect(page.locator('.annotation-list')).toContainText('First thought');
    await button('Edit').click();
    await page.getByRole('dialog').getByRole('textbox', {name:'Comment', exact:true}).fill('Revised');
    await button('Save annotation').click();
    await button('Next').click();
    await expect(page.locator('.reader-nav')).toContainText('2 / 2');
    await expect(page.locator('.tablet-mark')).toHaveCount(0);
    await page.locator('.annotation-list').getByRole('button', { name: isPdf ? /PDF file page 1/ : /Chapter 1/ }).click();
    await expect(page.locator('.reader-nav')).toContainText('1 / 2');
    await expect(page.locator('.tablet-mark').first()).toBeVisible();
    await button('Delete').click();
    await button('Cancel').click();
    await expect(page.locator('.annotation-list')).toContainText('Revised');
    await page.reload();
    await button('Library').click(); await page.getByRole('table',{name:'Library files'}).getByRole('button',{name:title,exact:true}).click();
    await summary.click();
    await expect(page.locator('.annotation-list')).toContainText('Revised');
    await button('Delete').click(); await button('Confirm deletion').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('Annotations (0)', { exact: true })).toBeVisible();
    await expect(page.locator('.tablet-mark')).toHaveCount(0);
    await page.reload();
    await button('Library').click(); await page.getByRole('table',{name:'Library files'}).getByRole('button',{name:title,exact:true}).click();
    await expect(page.locator(text).first()).toContainText('Climate');
    await expect(page.getByText('Annotations (0)', { exact: true })).toBeVisible();
    await expect(page.locator('.tablet-mark')).toHaveCount(0);
  });
}

test('builds, folds and moves branches; confirmed deletion closes tabs and preserves attachments', async ({ page }) => {
  await page.goto('http://127.0.0.1:5178/tablet.html');
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  const sidebar = page.locator('.tablet-sidebar');
  const select = (name: string) => sidebar.getByRole('button', { name, exact:true }).click();
  const rename = (value: string) => page.getByLabel('Note title', { exact:true }).fill(value);
  const dlg = page.getByRole('dialog');
  await click('＋ New Note'); await rename('Scratch');
  await page.locator('input[type=file]').nth(0).setInputFiles({ name:'keep.txt', mimeType:'text/plain', buffer:Buffer.from('attachment stays') });
  await expect(page.getByText('File saved on this device', {exact:true})).toBeVisible();
  await click('Delete Note Scratch'); await dlg.getByText('Cancel',{exact:true}).click();
  await expect(sidebar.getByText('Scratch',{exact:true})).toBeVisible();
  await select('Books'); await click('＋ New Book'); await page.getByLabel('Book title').fill('Course');
  await click('＋ Section'); await rename('A');
  await click('＋ Child Page'); await rename('A1'); await page.locator('.cm-content').fill('preserved text');
  await click('＋ Child Page'); await rename('A1a');
  await click('＋ Section'); await rename('B');
  const li = (title: string) => sidebar.getByRole('button',{name:title,exact:true}).locator('xpath=ancestor::li[1]');
  await expect(li('A').getByRole('button',{name:'A1a',exact:true})).toBeVisible();
  await click('Collapse page A'); await expect(sidebar.getByRole('button',{name:'A1',exact:true})).toHaveCount(0); await click('Expand page A');
  await select('A1'); await click('Move A1');
  const dest = dlg.getByLabel('Move to');
  await expect(dest.locator('option').filter({hasText:'A1'})).toHaveCount(0);
  await dest.selectOption({label:'B'}); await click('Confirm move');
  await expect(li('B').getByRole('button',{name:'A1a',exact:true})).toBeVisible();
  await expect(page.locator('.cm-content')).toHaveText('preserved text');
  await click('Move A1'); await dlg.getByLabel('Move to').selectOption({label:'Top level of this Book'}); await click('Confirm move');
  await expect(li('B').getByRole('button',{name:'A1',exact:true})).toHaveCount(0);
  await page.reload(); await select('Books');
  await expect(li('A1').getByRole('button',{name:'A1a',exact:true})).toBeVisible();
  await select('A1a'); await select('A1');
  await click('Delete page A1'); await expect(dlg).toContainText('1 subpage'); await click('Cancel');
  await expect(li('A1').getByRole('button',{name:'A1a',exact:true})).toBeVisible();
  await click('Delete page A1'); await click('Confirm deletion');
  await expect(sidebar.getByRole('button',{name:'A1',exact:true})).toHaveCount(0);
  await expect(page.locator('.tablet-tabs').getByRole('button',{name:'A1a',exact:true})).toHaveCount(0);
  await expect(sidebar.getByRole('button',{name:'Delete page Home'})).toHaveCount(0);
  await select('Home'); await click('Delete Book Course'); await expect(dlg).toContainText('all 3 pages'); await click('Cancel');
  await click('Delete Book Course'); await click('Confirm deletion');
  await expect(page.locator('[data-book-id]')).toHaveCount(0);
  await select('Notes'); await select('Scratch'); await click('Delete Note Scratch'); await click('Confirm deletion');
  await page.reload(); await expect(sidebar.getByRole('button',{name:'Scratch',exact:true})).toHaveCount(0);
  await select('Books'); await expect(page.locator('[data-book-id]')).toHaveCount(0);
  await select('Library'); await select('Source materials');
  await expect(page.getByText('keep.txt',{exact:true})).toBeVisible();
});

test('each writing tab keeps its mode and Library tabs retain the selected document and page', async ({ page }) => {
  await page.goto('http://127.0.0.1:5178/tablet.html');
  const sidebar = page.locator('.tablet-sidebar'), tabs = page.locator('.tablet-tabs'), tools = page.locator('.content-toolbar');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const tab = (name: string) => tabs.getByRole('button', { name, exact: true });
  await button('＋ New Note').click(); await page.getByLabel('Note title').fill('Note A');
  await page.locator('.cm-content').fill('Autosaved A');
  await button('＋ New Note').click(); await page.getByLabel('Note title').fill('Note B');
  await page.locator('.cm-content').fill('Preview B'); await button('Preview').click();
  await tab('Note A').click(); await expect(page.locator('.cm-content')).toHaveText('Autosaved A');
  await button('Books').click(); await button('＋ New Book').click(); await page.getByLabel('Book title').fill('Book C');
  await button('Preview').click(); await button('＋ Section').click(); await page.getByLabel('Note title').fill('Chapter D');
  await expect(button('Preview')).toBeVisible(); await expect(button('Attachment').locator('svg')).toBeVisible();
  await expect(button('Save')).toHaveCount(0); await expect(button('Validation instructions')).toHaveCount(0);
  for (const width of [1440, 800, 700]) {
    await page.setViewportSize({ width, height: 920 });
    expect((await button('Sync').boundingBox())!.y).toBe((await button('Translate').boundingBox())!.y);
  }
  await page.setViewportSize({width:1440,height:920});
  await button('Library').click();
  await page.locator('input[type=file]').nth(1).setInputFiles({ name:'Paper.pdf', mimeType:'application/pdf', buffer:readerPdfFixture(2) });
  await page.getByRole('region',{name:'Library workspace'}).getByRole('button',{name:'Paper.pdf',exact:true}).click();
  await expect(tab('Paper.pdf')).toHaveAttribute('aria-current','page');
  await expect(page.locator('.textLayer')).toContainText('page 1.');
  await expect(tools.getByRole('button',{name:'comment'}).locator('xpath=following-sibling::button[1]')).toHaveAccessibleName('Delete Paper.pdf');
  await button('Next').click(); await expect(page.locator('.textLayer')).toContainText('page 2.');
  await button('Library').click();
  await page.locator('input[type=file]').nth(1).setInputFiles({ name:'Reading.epub', mimeType:'application/epub+zip', buffer:readerEpubFixture() });
  await button('Reading.epub').click(); await expect(page.locator('.tablet-epub')).toContainText('Climate');
  await button('Next').click(); await expect(page.locator('.tablet-epub')).toContainText('Energy transition');
  await tab('Note B').click(); await expect(page.locator('.tablet-preview')).toContainText('Preview B');
  await tab('Paper.pdf').click(); await expect(page.locator('.textLayer')).toContainText('page 2.');
  await button('Library').click();
  await page.getByRole('table').getByRole('button',{name:'Paper.pdf',exact:true}).click(); await expect(tab('Paper.pdf')).toHaveCount(1);
  await tab('Close Note A tab').click(); await expect(tab('Paper.pdf')).toHaveAttribute('aria-current','page');
  await tab('Close Paper.pdf tab').click(); await expect(tab('Reading.epub')).toHaveAttribute('aria-current','page');
  await expect(page.locator('.tablet-epub')).toContainText('Energy transition');
  await tab('Close Reading.epub tab').click(); await expect(page.getByRole('region',{name:'Library workspace'})).toBeVisible();
  await tab('Chapter D').click();
  await expect(page.locator('.cm-content')).toBeVisible(); await tab('Book C').click();
  await expect(button('Edit')).toBeVisible(); await expect(page.locator('.tablet-preview')).toBeVisible();
});

test('tablet shortcuts and folder actions work from the editor and both reader formats', async ({page}) => {
  const click = (name:string) => page.getByRole('button',{name,exact:true}).click();
  const tree = page.getByRole('table',{name:'Library files'});
  const make = async (name:string) => { await click('New folder'); await page.getByLabel('Folder name').fill(name); await click('Create'); };
  await page.goto('http://127.0.0.1:5178/tablet.html');
  await expect(page.getByText('Local workspace ready',{exact:true})).toBeVisible();
  await page.keyboard.press('Control+n'); await page.locator('.cm-content').fill('Class');
  await page.keyboard.press('Control+e'); await expect(page.locator('.tablet-preview')).toHaveText('Class');
  await page.keyboard.press('Control+e'); await expect(page.locator('.cm-content')).toBeFocused();
  await page.keyboard.press('Control+Alt+t'); await expect(page.getByLabel('Translation source')).toBeVisible(); await page.keyboard.press('Control+Alt+t');
  expect(await page.locator('.tablet-brand img').evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
  await click('Library'); await make('Course'); await make('Readings'); await expect(page.getByRole('heading',{name:'Readings',exact:true})).toBeVisible();
  await click('Imports');
  for (const [name, buf] of [['One.pdf',pdfFixture()],['Two.epub',readerEpubFixture()]] as const) {
    await page.locator('input[type=file]').nth(1).setInputFiles({name,mimeType:'application/octet-stream',buffer:buf});
    await tree.getByRole('button',{name,exact:true}).click(); await click('Move document');
    await page.getByLabel('Move to').selectOption({label:'Imports/Course/Readings'}); await click('Confirm move');
    await click('Readings'); await expect(tree.getByRole('button',{name,exact:true})).toBeVisible(); await click('Imports');
    await expect(tree.getByRole('button',{name,exact:true})).toHaveCount(0);
  }
  await page.reload(); await click('Library'); await click('Readings');
  for (const name of ['One.pdf','Two.epub']) await expect(tree.getByRole('button',{name,exact:true})).toBeVisible();
});

test('Library uses the main workspace from Notes and Books and remembers the selected folder', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const library = page.getByRole('region', { name: 'Library workspace' });
  await page.goto('http://127.0.0.1:5178/tablet.html');
  await button('＋ New Note').click();
  await page.locator('.cm-content').fill('课堂笔记草稿');
  await button('Library').click();
  await expect(library.getByText('No files in Library yet')).toBeVisible();
  await expect(page.locator('.cm-content')).toHaveCount(0);
  await button('New folder').click();
  await page.getByLabel('Folder name').fill('课件');
  await button('Create').click();
  await expect(library.getByText('Library / Imports/课件', { exact: true })).toBeVisible();
  await button('Notes').click();
  await expect(page.locator('.cm-content')).toHaveText('课堂笔记草稿');
  await button('Books').click();
  await button('＋ New Book').click();
  await button('Preview').click();
  await button('Library').click();
  await button('Library').click();
  await expect(page.locator('.tablet-tabs').getByRole('button', {name:/Library/})).toHaveCount(0);
  await expect(library.getByText('Library / Imports/课件', { exact: true })).toBeVisible();
  await expect(page.locator('.tablet-preview')).toHaveCount(0);
  await button('Books').click();
  await expect(button('Edit')).toBeVisible();
  await button('Library').click();
  await expect(button('课件')).toHaveAttribute('aria-current','location');
});

test('Library collections, filters and row actions work at tablet widths', async ({page}) => {
  await page.goto('http://127.0.0.1:5178/tablet.html');
  const button = (name: string) => page.getByRole('button', {name, exact:true});
  const table = page.getByRole('table', {name:'Library files'});
  await button('Library').click();
  for (const [name,buffer] of [['Study.pdf',readerPdfFixture(2)],['Notes.epub',readerEpubFixture()]] as const) {
    const chosen = page.waitForEvent('filechooser');
    await button('Import documents').click();
    await (await chosen).setFiles({name,mimeType:'application/octet-stream',buffer});
    await expect(table.getByRole('button',{name,exact:true})).toBeVisible();
  }
  await button('All files').click();
  await page.getByLabel('Sort by',{exact:true}).selectOption('name');
  await expect(table.locator('tbody tr').first()).toContainText('Notes.epub');
  await page.getByLabel('File type',{exact:true}).selectOption('pdf');
  await expect(table.locator('tbody tr')).toHaveCount(1);
  await page.getByLabel('Find files').fill('study'); await button('Study.pdf').click();
  await expect(page.locator('.textLayer')).toContainText('page 1.');
  await button('Library').click();
  await expect(page.getByLabel('Find files')).toHaveValue('study');
  await page.getByLabel('Find files').fill('未知');
  await expect(page.getByText('No matching files')).toBeVisible();
  await button('Source materials').click(); await expect(page.getByText('No writing attachments yet')).toBeVisible();
  await button('Imports').click(); await expect(table.locator('tbody tr')).toHaveCount(2);
  await table.getByRole('button',{name:'Move Study.pdf'}).click(); await button('Cancel').click();
  await table.getByRole('button',{name:'Delete Notes.epub'}).click(); await button('Cancel').click();
  await button('All files').click();
  for (const width of [1440, 800, 640]) {
    await page.setViewportSize({width,height:900});
    expect(await table.evaluate(el => el.getBoundingClientRect().right)).toBeLessThanOrEqual(width);
    await expect(table.getByRole('button',{name:'Move Study.pdf'})).toBeInViewport();
  }
  await page.setViewportSize({width:1280,height:800});
  await page.screenshot({path:'acceptance/harmony/tablet-library-workspace.png'});
});

for (const format of ['pdf', 'epub'] as const) {
  test(format + ' turns from the bottom to the top while themes and annotation jumps keep their place', async ({page}) => {
    const button = (name: string) => page.getByRole('button', {name,exact:true});
    const viewport = page.locator('.reader-scroll');
    const top = () => viewport.evaluate(el => el.scrollTop);
    const bottom = async () => {
      await viewport.evaluate(el => { el.scrollTop = el.scrollHeight; });
      await expect.poll(top).toBeGreaterThan(100);
    };
    await page.setViewportSize({width:1120,height:650});
    await page.goto('http://127.0.0.1:5178/tablet.html');
    await button('Library').click();
    const title = 'Pages.' + format;
    await page.locator('input[type=file]').nth(1).setInputFiles({
      name:title, mimeType:format === 'pdf' ? 'application/pdf' : 'application/epub+zip',
      buffer:format === 'pdf' ? readerPdfFixture(3) : readerEpubFixture()
    });
    await button(title).click();
    const content = page.locator(format === 'pdf' ? '.textLayer' : '.epub-prose');
    await expect(content).toContainText(format === 'pdf' ? 'page 1.' : 'Climate investment paragraph 99');
    if (format === 'epub') {
      await selectText(page,'.epub-prose p:last-of-type'); await button('highlight').click();
    }
    await bottom();
    const before = await top();
    await page.getByRole('button',{name:/Dark$/}).click();
    await expect.poll(top).toBe(before);
    if (format === 'pdf') await expect(page.locator('.tablet-pdf-page')).toHaveCSS('background-color','rgb(255, 255, 255)');
    else await expect(content).toHaveCSS('background-color','rgb(21, 17, 18)');
    await button('Next').click();
    await expect(content).toContainText(format === 'pdf' ? 'page 2.' : 'Evidence paragraph 79');
    await expect.poll(top).toBe(0);
    await viewport.evaluate(el => { el.scrollTop = (el.scrollHeight-el.clientHeight)*.45; });
    const middle = await top(); expect(middle).toBeGreaterThan(25);
    await expect(page.locator('.save-status')).toHaveText('Saved');
    await page.reload();
    await expect(content).toContainText(format === 'pdf' ? 'page 2.' : 'Evidence paragraph 79');
    await expect.poll(async () => Math.abs(await top()-middle)).toBeLessThanOrEqual(2);
    await button('Library').click(); await page.locator('.tablet-tabs').getByRole('button',{name:title,exact:true}).click();
    await expect(content).toContainText(format === 'pdf' ? 'page 2.' : 'Evidence paragraph 79');
    await expect.poll(async () => Math.abs(await top()-middle)).toBeLessThanOrEqual(2);
    await bottom(); await button('Previous').click();
    await expect(content).toContainText(format === 'pdf' ? 'page 1.' : 'Climate investment paragraph 99');
    await expect.poll(top).toBe(0);
    if (format === 'epub') {
      await button('Next').click();
      await page.getByText('Annotations (1)',{exact:true}).click();
      await page.locator('.annotation-list').getByRole('button',{name:/Chapter 1/}).click();
      await expect(page.locator('.tablet-mark')).toBeInViewport();
      await expect.poll(top).toBeGreaterThan(100);
    }
  });
}

test('tablet remembers its theme and provides a bundled versioned ReadMe separate from personal writing', async ({page}) => {
  await page.goto('http://127.0.0.1:5178/tablet.html');
  const dark = page.getByRole('button',{name:/Dark$/}), light = page.getByRole('button',{name:/Light$/});
  const readme = page.getByRole('button',{name:'ReadMe · Release notes',exact:true});
  const article = page.getByRole('article',{name:'Tablet release notes'});
  await expect(light).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'＋ New Note'}).click();
  await page.getByLabel('Note title',{exact:true}).fill('ReadMe');
  const editor = page.locator('.cm-content');
  await editor.fill('个人笔记'); await editor.press('End');
  await editor.pressSequentially('ABC');
  await dark.click(); await expect(dark).toHaveAttribute('aria-pressed','true');
  await expect(editor).toHaveText('个人笔记ABC');
  await editor.press('Control+z'); await expect(editor).not.toContainText('ABC');
  await editor.fill('个人笔记');
  await readme.click();
  const manifest = JSON.parse(await fs.readFile('harmony/AppScope/app.json5','utf8'));
  expect(await article.locator('section').evaluateAll(sections => sections.map(s => s.getAttribute('lang')))).toEqual(['en','zh-CN']);
  for (const section of await article.locator('section').all()) {
    await expect(section.getByRole('heading',{level:2}).first()).toHaveText(manifest.app.versionName);
  }
  await expect(article.getByRole('heading',{name:'0.1.9',exact:true})).toHaveCount(2);
  await expect(page.getByLabel('Note title',{exact:true})).toHaveCount(0);
  await page.locator('.tablet-tabs').getByRole('button',{name:'ReadMe',exact:true}).click();
  await expect(editor).toHaveText('个人笔记');
  await expect(page.locator('.save-status')).toHaveText('Saved'); await page.reload();
  await expect(dark).toHaveAttribute('aria-pressed','true');
  const stored = await page.evaluate(() => new Promise<string[]>((resolve,reject) => {
    const open = indexedDB.open('lancarbon-harmony-validation-1');
    open.onsuccess = () => {
      const db = open.result, r = db.transaction('state').objectStore('state').get('data');
      r.onsuccess = () => { db.close(); resolve(r.result.notes.map((n: {content:string}) => n.content)); };
      r.onerror = () => reject(r.error);
    };
    open.onerror = () => reject(open.error);
  }));
  expect(stored).toEqual(['个人笔记']);
  await readme.click();
  await expect(article).toHaveCSS('color','rgb(241, 232, 232)');
  await page.screenshot({path:'acceptance/harmony/tablet-dark-readme.png'});
  await light.click(); await page.reload(); await expect(light).toHaveAttribute('aria-pressed','true');
});

test('offline guide has both languages on each chapter page and stays separate from a same-name personal Book', async ({page, context}) => {
  await page.goto('http://127.0.0.1:5178/tablet.html');
  const sidebar = page.locator('.tablet-sidebar'), tabs = page.locator('.tablet-tabs');
  const button = (name:string) => sidebar.getByRole('button',{name,exact:true});
  await button('Books').click();
  await button('＋ New Book').click();
  const title = 'LanCarbon: From 0 to 1';
  await page.getByLabel('Book title',{exact:true}).fill(title);
  await page.locator('.cm-content').fill('我的课程笔记');
  await expect(page.locator('.save-status')).toHaveText('Saved');
  await context.setOffline(true);
  const guide = sidebar.getByRole('region',{name:'Guide Book',exact:true});
  await guide.getByRole('button',{name:title,exact:true}).click();
  const article = page.getByRole('article',{name:'Guide chapter'});
  await expect(article).toContainText('managed by LanCarbon');
  await expect(article).toContainText('不承担责任');
  const chapters = guide.locator('.book-pages button');
  const chapterTitles = [
    ['Notes and Books', '笔记与书籍'],
    ['Files and Library', '文件与资料库'],
    ['Reading and annotations', '阅读与批注'],
    ['Translating a passage', '选文翻译'],
    ['Pairing and sync', '配对与同步'],
  ];
  await expect(chapters).toHaveText(chapterTitles.map(([english]) => english));
  for (const [english, chinese] of chapterTitles) {
    const chapter = guide.getByRole('button',{name:english,exact:true});
    await chapter.click();
    const sections = article.locator('section');
    await expect(sections).toHaveCount(2);
    await expect(sections.nth(0)).toHaveAttribute('lang','en');
    await expect(sections.nth(1)).toHaveAttribute('lang','zh-CN');
    await expect(article.getByRole('heading',{level:1})).toHaveText([english, chinese]);
    await sections.nth(1).getByRole('heading').scrollIntoViewIfNeeded();
    await expect(sections.nth(1).getByRole('heading')).toBeInViewport();
    await expect(tabs.getByRole('button',{name:english,exact:true})).toHaveAttribute('aria-current','page');
    await expect(chapter).toHaveAttribute('aria-current','page');
  }
  await tabs.getByRole('button',{name:'Notes and Books',exact:true}).click();
  await expect(guide.getByRole('button',{name:'Notes and Books',exact:true})).toHaveAttribute('aria-current','page');
  await expect(page.getByLabel('Book title',{exact:true})).toHaveCount(0);
  await sidebar.getByRole('button',{name:'Open Book '+title,exact:true}).click();
  await expect(page.locator('.cm-content')).toHaveText('我的课程笔记');
  await context.setOffline(false);
  await page.reload();
  await button('Books').click();
  await expect(sidebar.locator('[data-book-id]')).toHaveCount(1);
  await expect(guide).toBeVisible();
});

test('formatting shortcuts edit only the focused Note or Book body and preserve Chinese selections', async ({page}) => {
  await page.goto('http://127.0.0.1:5178/tablet.html');
  const button = (name:string) => page.getByRole('button',{name,exact:true});
  const editor = page.getByLabel('Note content',{exact:true});
  await button('＋ New Note').click();
  const title = page.getByLabel('Note title',{exact:true});
  await editor.fill('课堂笔记');
  await title.fill('课堂摘要'); await title.press('Control+b');
  await expect(editor).toHaveText('课堂笔记');
  await editor.press('Control+a'); await editor.press('Control+b');
  await expect(editor).toHaveText('**课堂笔记**');
  await editor.press('Control+z'); await expect(editor).toHaveText('课堂笔记');
  await editor.press('Control+Shift+Z'); await expect(editor).toHaveText('**课堂笔记**');
  await editor.press('Control+b'); await expect(editor).toHaveText('课堂笔记');
  await editor.press('Control+a'); await button('Italic').click(); await expect(editor).toHaveText('*课堂笔记*');
  await editor.press('Control+i'); await expect(editor).toHaveText('课堂笔记');
  await editor.press('Control+a'); await editor.press('Control+k');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Link text')).toHaveValue('课堂笔记');
  await dialog.getByLabel('Link URL').fill('https://example.org/paper');
  await dialog.getByRole('button',{name:'Apply',exact:true}).click();
  await expect(editor).toHaveText('[课堂笔记](<https://example.org/paper>)');
  await expect(editor).toBeFocused();
  await editor.press('Control+f');
  const search = page.locator('.cm-search input[name=search]');
  await expect(search).toBeVisible(); await search.fill('课堂');
  await search.press('Escape'); await expect(search).toBeHidden();
  await button('Books').click(); await button('＋ New Book').click();
  await button('＋ Section').click(); await editor.fill('章节摘要'); await editor.press('Control+a');
  await editor.press('Control+b'); await editor.press('Control+e');
  await expect(page.locator('.tablet-preview strong')).toHaveText('章节摘要');
  await expect(page.getByRole('group',{name:'Formatting toolbar'})).toHaveCount(0);
  await page.locator('.tablet-tabs').getByRole('button',{name:'课堂摘要',exact:true}).click();
  await expect(editor).toHaveText('[课堂笔记](<https://example.org/paper>)');
  await expect(page.locator('.save-status')).toHaveText('Saved');
});

test('one-line toolbar keeps table and math accessible beside Translate and applies drafts to the active page', async ({page}) => {
  await page.goto('http://127.0.0.1:5178/tablet.html');
  const button = (name:string) => page.getByRole('button',{name,exact:true});
  const editor = page.getByLabel('Note content',{exact:true});
  await button('＋ New Note').click(); await editor.fill('原始正文');
  await editor.press('Control+End'); await editor.press('Enter'); await editor.press('Enter');
  await button('Translate').click();
  await page.setViewportSize({width:820,height:700});
  const toolbar = page.getByRole('group',{name:'Formatting toolbar'}), more = toolbar.getByRole('button',{name:'More tools'});
  await expect(more).toBeVisible();
  await expect.poll(() => toolbar.evaluate(el => {
    const box = el.getBoundingClientRect();
    return [...el.querySelectorAll('[data-format-item]:not([data-collapsed])')].every(item => {
      const rect = item.getBoundingClientRect();
      return rect.left >= box.left && rect.right <= box.right + 1 && rect.top >= box.top && rect.bottom <= box.bottom + 1;
    });
  })).toBe(true);
  const tool = async (name:string) => {
    const visible = toolbar.getByRole('button',{name,exact:true});
    if (await visible.isVisible()) await visible.click();
    else { await more.click(); await page.getByRole('menuitem',{name,exact:true}).click(); }
  };
  const dialog = page.getByRole('dialog');
  await tool('Table'); await dialog.getByLabel('Header 1',{exact:true}).fill('课程');
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(editor).not.toContainText('|');
  await tool('Table'); await dialog.getByLabel('Header 1',{exact:true}).fill('课程');
  await dialog.getByLabel('Row 1, column 1',{exact:true}).fill('能源');
  await dialog.getByRole('button',{name:'Apply',exact:true}).click();
  await expect(editor).toContainText('| 课程'); await expect(editor).toBeFocused();
  await editor.press('Control+End'); await editor.press('Enter'); await editor.press('Enter');
  await tool('Math'); await dialog.getByLabel('Formula',{exact:true}).fill('E=mc^2');
  await expect(dialog.locator('.formula-preview .katex')).toHaveCount(1);
  await dialog.getByRole('button',{name:'Apply',exact:true}).click();
  await expect(editor).toContainText('E=mc^2');
  await editor.press('Control+e');
  await expect(page.locator('.tablet-preview th').first()).toHaveText('课程');
  await expect(page.locator('.tablet-preview .katex')).toHaveCount(1);
});

test('native writing shortcuts ignore a stale body, dialog fields and ongoing IME composition', async ({page}) => {
  await page.addInitScript(() => {
    window.LanCarbonNative = { setWritingFocus(session:number) { document.body.dataset.writingSession = String(session); }, invoke() {} };
  });
  await page.goto('http://127.0.0.1:5178/tablet.html');
  await page.getByRole('button',{name:'＋ New Note'}).click();
  const editor = page.getByLabel('Note content',{exact:true});
  const session = () => page.evaluate(() => Number(document.body.dataset.writingSession));
  const send = (id:number, key:string) => page.evaluate(([owner, key]) => window.lanCarbonWritingKey?.(owner, key, false, false), [id, key] as const);
  await editor.fill('课堂笔记'); await editor.press('Control+a');
  const first = await session(); expect(first).toBeGreaterThan(0);
  await send(first,'b'); await expect(editor).toHaveText('**课堂笔记**');
  await editor.dispatchEvent('compositionstart'); expect(await session()).toBe(0);
  await send(first,'i'); await expect(editor).toHaveText('**课堂笔记**');
  await editor.dispatchEvent('compositionend'); const latest = await session(); expect(latest).toBeGreaterThan(first);
  await send(first,'b'); await expect(editor).toHaveText('**课堂笔记**');
  await send(latest,'k'); const dialog=page.getByRole('dialog');
  await dialog.getByLabel('Link URL').focus(); expect(await session()).toBe(0);
  await send(latest,'z'); await dialog.getByRole('button',{name:'Cancel'}).click();
  await expect(editor).toHaveText('**课堂笔记**');
});

test('remembers independent guide, book and chapter folds across navigation and restart', async ({page}) => {
  await page.goto('http://127.0.0.1:5178/tablet.html');
  const sidebar = page.locator('.tablet-sidebar');
  const button = (name:string) => sidebar.getByRole('button', {name, exact:true});
  await button('Books').click(); await button('＋ New Book').click();
  await page.getByLabel('Book title').fill('PhD');
  await button('＋ Section').click(); await page.getByLabel('Note title').fill('Week 1');
  await button('＋ Child Page').click(); await page.getByLabel('Note title').fill('Lecture');
  await button('Collapse page Week 1').click(); await button('Collapse PhD').click();
  await button('Expand guide').click();
  await button('Notes and Books').click();
  await button('Library').click(); await button('Books').click();
  const tabs = page.locator('.tablet-tabs');
  await tabs.getByRole('button',{name:'Lecture',exact:true}).click();
  await expect(button('Expand PhD')).toHaveAttribute('aria-expanded','false');
  await expect(button('Collapse guide')).toHaveAttribute('aria-expanded','true');
  await button('Open Book PhD').click();
  await expect(button('Expand PhD')).toBeVisible();
  await expect(page.locator('.save-status')).toHaveText('Saved');
  await page.reload(); await button('Books').click();
  await expect(button('Collapse guide')).toBeVisible();
  await button('Expand PhD').click(); await expect(button('Expand page Week 1')).toBeVisible();
  await button('Collapse guide').click(); await button('LanCarbon: From 0 to 1').click();
  await expect(button('Expand guide')).toBeVisible();
  await expect(page.getByRole('article',{name:'Guide chapter'})).toBeVisible();
});

test('guide and ReadMe selections follow the current article and translate with the configured provider', async ({page}) => {
  await page.addInitScript(() => {
    window.LanCarbonNative = { invoke(id, method, payload) {
      const text = JSON.parse(payload).text;
      const value = method === 'translate' ? JSON.stringify({choices:[{message:{content:'Mock: ' + text}}]}) : '';
      window.lanCarbonReply?.({id,ok:true,value});
    }};
  });
  await page.goto('http://127.0.0.1:5178/tablet.html');
  const sidebar = page.locator('.tablet-sidebar');
  const button = (name:string) => sidebar.getByRole('button',{name,exact:true});
  await button('Books').click(); await button('LanCarbon: From 0 to 1').click();
  await button('Translate').click(); await page.getByText('Translation settings',{exact:true}).click();
  await page.getByLabel('Model ID').fill('test'); await page.getByLabel('API Key').fill('test');
  await page.getByRole('button',{name:'Save translation settings'}).click();
  const root = 'article.tablet-readme';
  await selectText(page,root+' section[lang="en"] h1');
  await expect(page.locator('.translation-output')).toHaveText('Mock: LanCarbon: From 0 to 1');
  await page.getByLabel('Continuous translation (Z)').check();
  await button('Notes and Books').click();
  await selectText(page,root+' section[lang="zh-CN"] h1');
  const source = page.getByLabel('Translation source');
  await expect(source).toHaveValue('LanCarbon: From 0 to 1\n笔记与书籍');
  await expect(page.locator('.translation-output')).toHaveText(/笔记与书籍/);
  await page.getByLabel('Continuous translation (Z)').uncheck();
  await button('Notes').click(); await button('ReadMe · Release notes').click();
  await selectText(page,root+' section[lang="en"] h1');
  const releaseTitle = await page.locator(root+' section[lang="en"] h1').innerText();
  await expect(page.locator('.translation-output')).toHaveText('Mock: '+releaseTitle);
  await selectText(page,'.tablet-sidebar nav button');
  await expect(source).toHaveValue(releaseTitle);
});

test('shows a distinct selection on the active line of Notes and Book pages in both themes', async ({page}) => {
  await page.goto('http://127.0.0.1:5178/tablet.html');
  const sidebar = page.locator('.tablet-sidebar'), editor = page.locator('.cm-content');
  const button = (name:string) => sidebar.getByRole('button',{name,exact:true});
  for (const kind of ['Note','Book']) {
    if (kind === 'Book') await button('Books').click();
    await button('＋ New '+kind).click(); await editor.fill('选中本行的课堂笔记');
    if (kind === 'Note') await button('Translate').click();
    for (const [label, color] of [['Light','rgb(220, 179, 186)'],['Dark','rgb(115, 77, 89)']]) {
      await sidebar.getByRole('button',{name:new RegExp(label+'$')}).click();
      await editor.press('Control+a');
      await expect(page.locator('.cm-activeLine')).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
      await expect(page.locator('.cm-selectionBackground').first()).toBeVisible();
      await expect(page.locator('.cm-selectionBackground').first()).toHaveCSS('background-color',color);
      await editor.press('ArrowRight');
      await expect(page.locator('.cm-activeLine')).not.toHaveCSS('background-color','rgba(0, 0, 0, 0)');
      await editor.press('Control+e');
      await page.getByRole('button',{name:'Clear selection',exact:true}).click();
      await selectText(page,'.tablet-preview p');
      await expect(page.getByLabel('Translation source')).toHaveValue('选中本行的课堂笔记');
      expect(await page.locator('.tablet-preview p').evaluate(el => ({
        text: window.getSelection()?.toString(),
        color: getComputedStyle(el,'::selection').backgroundColor,
      }))).toEqual({text:'选中本行的课堂笔记',color});
      await page.keyboard.press('Control+e');
    }
  }
});

test('resumes writing cursor, independent view scrolls and modes; explicitly closed tabs stay closed', async ({page}) => {
  await page.goto('http://127.0.0.1:5178/tablet.html');
  const button=(name:string)=>page.getByRole('button',{name,exact:true});
  const tab=(name:string)=>page.locator('.tablet-tabs').getByRole('button',{name,exact:true});
  const editor=page.locator('.cm-content'), scroll=page.locator('.cm-scroller'), article=page.locator('.tablet-preview');
  const text=Array.from({length:85},(_,i)=>'ab '+i).join('\n\n');
  await button('＋ New Note').click(); await page.getByLabel('Note title').fill('Lecture');
  await editor.fill(text); await editor.press('Control+Home'); await editor.press('ArrowRight'); await editor.press('ArrowRight');
  await scroll.evaluate(el=>{el.scrollTop=540;}); await expect.poll(()=>scroll.evaluate(el=>el.scrollTop)).toBe(540);
  await button('Books').click(); await button('＋ New Book').click();
  await page.getByLabel('Book title').fill('Course'); await editor.fill(text); await button('Preview').click();
  await article.evaluate(el=>{el.scrollTop=370;}); await expect.poll(()=>article.evaluate(el=>el.scrollTop)).toBe(370);
  await expect(page.locator('.save-status')).toHaveText('Saved'); await page.reload();
  await expect(page.locator('.tablet-tab-open')).toHaveText(['Lecture','Course']);
  await expect(tab('Course')).toHaveAttribute('aria-current','page');
  // Fractional restoration can round by one CSS pixel after layout.
  await expect.poll(()=>article.evaluate(el=>Math.abs(el.scrollTop-370))).toBeLessThanOrEqual(1);
  await tab('Lecture').click();
  await expect.poll(()=>scroll.evaluate(el=>el.scrollTop)).toBe(540);
  await editor.press('x'); await expect(page.locator('.cm-line').first()).toHaveText('abx 0');
  await button('Close Course tab').click(); await button('Close Lecture tab').click();
  await expect(page.locator('.save-status')).toHaveText('Saved'); await page.reload();
  await expect(page.getByText('Local workspace ready',{exact:true})).toBeVisible();
  await expect(page.locator('.tablet-tab-open')).toHaveCount(0);
  await expect(page.locator('.empty-state')).toBeVisible();
});

test('restores only tabs still present in the loaded workspace after offline changes', async ({page}) => {
  await page.goto('http://127.0.0.1:5178/tablet.html');
  const sidebar=page.locator('.tablet-sidebar'), newNote=sidebar.getByRole('button',{name:'＋ New Note'});
  for (const name of ['Keep','Removed']) {
    await newNote.click(); await page.getByLabel('Note title').fill(name);
  }
  await sidebar.getByRole('button',{name:'Library',exact:true}).click();
  await page.locator('input[type=file]').nth(1).setInputFiles({name:'Removed.pdf',mimeType:'application/pdf',buffer:readerPdfFixture(2)});
  await page.getByRole('table',{name:'Library files'}).getByRole('button',{name:'Removed.pdf',exact:true}).click();
  await expect(page.locator('.reader-nav')).toContainText('1 / 2');
  await expect(page.locator('.save-status')).toHaveText('Saved');
  await page.route('**/offline-update.html',route=>route.fulfill({contentType:'text/html',body:'Idle'}));
  await page.goto('http://127.0.0.1:5178/offline-update.html');
  await page.evaluate(()=>new Promise<void>((resolve,reject)=>{
    const request=indexedDB.open('lancarbon-harmony-validation-1');
    request.onsuccess=()=>{
      const db=request.result, tx=db.transaction('state','readwrite'), store=tx.objectStore('state'), item=store.get('data');
      item.onsuccess=()=>store.put({...item.result, notes:item.result.notes.filter((n:{title:string})=>n.title==='Keep'), documents:[], assets:[]},'data');
      tx.oncomplete=()=>{db.close();resolve();}; tx.onerror=()=>reject(tx.error);
    };
  }));
  await page.goto('http://127.0.0.1:5178/tablet.html');
  await expect(page.locator('.tablet-tab-open')).toHaveText(['Keep']);
  await expect(page.getByRole('table',{name:'Library files'})).toBeVisible();
});

test("writing and preview use the same bundled serif for Chinese, English and digits", async ({ page }) => {
  await page.goto("http://127.0.0.1:5178/tablet.html");
  await page.getByRole("button", { name: "＋ New Note", exact: true }).click();
  await page.locator(".cm-content").fill("课堂笔记 Lecture 123");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  async function paintedFamilies(selector: string) {
    await page.locator(selector).first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot();
    const { root } = await cdp.send("DOM.getDocument");
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    expect(fonts.length).toBeGreaterThan(0);
    expect(fonts.every(font => font.isCustomFont && /Noto Serif SC/i.test(font.familyName))).toBe(true);
  }
  await paintedFamilies(".tablet-editor .cm-line");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await paintedFamilies(".tablet-preview p");
});
