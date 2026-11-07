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
    await expect(page.getByText('文件已保存到本机', { exact: true })).toBeVisible(); await page.getByRole('button', { name: 'Preview', exact: true }).click();
    await expect(page.locator('.tablet-preview img')).toBeVisible(); await expect(page.locator('.tablet-preview .katex')).toHaveCount(1);
    await page.getByRole('button', { name: 'Books', exact: true }).click(); await page.getByRole('button', { name: '＋ New Book' }).click();
    await page.getByLabel('Book title', { exact: true }).fill('课程资料'); await page.getByRole('button', { name: '＋ Section', exact: true }).click();
    await page.getByLabel('Note title', { exact: true }).fill('第二章'); await page.locator('.cm-content').fill('Book 页面内容');
     await expect(page.locator('.save-status')).toHaveText('已保存');
    await page.screenshot({ path: 'acceptance/harmony/tablet-book.png' }); await context.close();
    context = await chromium.launchPersistentContext(profile, { channel: 'msedge', headless: true, viewport: { width: 1440, height: 960 } }); page = context.pages()[0];
    await page.goto('http://127.0.0.1:5178/tablet.html'); await expect(page.locator('.tablet-sidebar').getByRole('button', { name: '课堂笔记', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Books', exact: true }).click(); await page.getByRole('button', { name: '打开 Book 课程资料', exact: true }).click();
    await page.locator('.tablet-sidebar').getByRole('button', { name: '第二章', exact: true }).click(); await expect(page.locator('.cm-content')).toContainText('Book 页面内容'); expect(errors).toEqual([]);
  } finally { await context.close(); await fs.rm(profile, { recursive: true, force: true }); }
});
test('PDF selection, annotations, EPUB reading and automatic continuous translation', async ({ page }) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { (window as any).translationRequests = []; (window as any).LanCarbonNative = { invoke(id: number, method: string, raw: string) { const value = JSON.parse(raw); if (method === 'translation.save') (window as any).lanCarbonReply({id,ok:true,value:''}); if (method === 'translate') { (window as any).translationRequests.push(value); (window as any).lanCarbonReply({ id, ok: true, value: JSON.stringify({ choices: [{ message: { content: '模拟翻译：' + value.text } }] }) }); } } }; });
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
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await page.locator('input[type=file]').nth(1).setInputFiles({ name: 'Reading.epub', mimeType: 'application/epub+zip', buffer: readerEpubFixture() });
  await expect(page.getByRole('button', { name: 'Reading.epub', exact: true })).toBeVisible(); await page.getByRole('button', { name: 'Reading.epub', exact: true }).click();
  await expect(page.locator('.tablet-epub')).toContainText('Climate change affects investment.'); await selectText(page, '.tablet-epub p');
  await page.getByRole('button', { name: '下一页', exact: true }).click(); await expect(page.locator('.tablet-epub')).toContainText('Energy transition evidence'); await selectText(page, '.tablet-epub p');
  await expect(page.getByLabel('Translation source')).toHaveValue(/Climate change affects investment\.[\s\S]*Energy transition evidence/);
  await expect(page.getByRole('button', { name: '翻译', exact: true })).toHaveCount(0); await page.getByRole('button', {name:'保存翻译设置'}).click(); await expect(page.locator('.translation-output')).toContainText('模拟翻译');
  expect(await page.evaluate(() => (window as any).translationRequests.length)).toBe(1);
  await page.getByLabel('Translation source').fill('先选的文字'); await page.getByLabel('Translation source').fill('最后选定的文字');
  await expect(page.locator('.translation-output')).toContainText('最后选定的文字');
  expect(await page.evaluate(() => (window as any).translationRequests.map((r: any) => r.text))).not.toContain('先选的文字');
  await page.keyboard.press('Control+Alt+t'); await expect(page.locator('.translation-output')).toHaveCount(0);
  await selectText(page,'.tablet-epub p'); const count = await page.evaluate(() => (window as any).translationRequests.length);
  await page.waitForTimeout(650); expect(await page.evaluate(() => (window as any).translationRequests.length)).toBe(count);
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
  await expect(page.getByText('离线笔记已就绪', { exact: true })).toBeVisible();
  // Seed the existing database while the editor is closed so its autosave cannot overwrite the fixture.
  await page.route('**/seed.html', route => route.fulfill({ contentType: 'text/html', body: '<title>Seed</title>' }));
  await page.goto('http://127.0.0.1:5178/seed.html');
  await page.evaluate(data => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('lancarbon-harmony-validation-1', 1);
    request.onsuccess = () => { const db = request.result, tx = db.transaction('state', 'readwrite'); tx.objectStore('state').put(data, 'data'); tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => reject(tx.error); };
    request.onerror = () => reject(request.error);
  }), seed);
  await page.goto('http://127.0.0.1:5178/tablet.html');
  // Existing independent titles are preserved until the user edits the home title.
  await expect(page.getByRole('button', { name: '打开 Book 原书名', exact: true })).toBeVisible();
  await expect(page.getByLabel('Book title', { exact: true })).toHaveValue('独立的旧首页标题');
  await page.getByLabel('Book title', { exact: true }).fill('能源课程');
  const firstGroup = page.getByRole('region', { name: 'Book: 能源课程', exact: true });
  await expect(firstGroup.getByRole('button', { name: '首页', exact: true })).toHaveAttribute('aria-current', 'page');
  await firstGroup.getByRole('button', { name: '习题', exact: true }).click();
  await expect(page.locator('.cm-content')).toHaveText('嵌套页面正文');
  await page.getByLabel('Note title', { exact: true }).fill('课堂练习');
  await expect(page.getByRole('button', { name: '打开 Book 能源课程', exact: true })).toBeVisible();
  const chapterBox = (await firstGroup.getByRole('button', { name: '第一章', exact: true }).boundingBox())!;
  const childBox = (await firstGroup.getByRole('button', { name: '课堂练习', exact: true }).boundingBox())!;
  const bookBox = (await firstGroup.getByRole('button', { name: '打开 Book 能源课程', exact: true }).boundingBox())!;
  expect(chapterBox.x).toBeGreaterThan(bookBox.x); expect(childBox.x).toBeGreaterThan(chapterBox.x);
  await page.getByRole('button', { name: '打开 Book 统计课', exact: true }).click();
  await firstGroup.getByRole('button', { name: '收起 能源课程', exact: true }).click();
  await expect(firstGroup.getByRole('button', { name: '课堂练习', exact: true })).toBeHidden();
  await page.locator('.tablet-tabs').getByRole('button', { name: '课堂练习', exact: true }).click();
  await expect(firstGroup.getByRole('button', { name: '课堂练习', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.writing-location')).toContainText('能源课程');
  await firstGroup.getByRole('button', { name: '＋ Section', exact: true }).click();
  await page.getByLabel('Note title', { exact: true }).fill('新增页面');
  await page.locator('.cm-content').fill('新页面正文');

  await expect(page.locator('.save-status')).toHaveText('已保存');
  await page.reload();
  const restored = page.getByRole('region', { name: 'Book: 能源课程', exact: true });
  await expect(page.getByLabel('Book title', { exact: true })).toHaveValue('能源课程');
  await restored.getByRole('button', { name: '新增页面', exact: true }).click();
  await expect(page.locator('.cm-content')).toHaveText('新页面正文');
  await expect(page.getByRole('region', { name: 'Book: 统计课', exact: true }).getByRole('button', { name: '新增页面', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '打开 Book 统计课', exact: true }).click();
  await page.getByRole('button', { name: '关闭 统计课 标签', exact: true }).click();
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
  await page.getByRole('button', { name: '下一页', exact: true }).click();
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
  await expect(page.locator('.save-status')).toHaveText('已保存');
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(page.getByRole('table', {name:'Library 文件'}).getByRole('button',{name:'课堂示意图',exact:true})).toBeVisible();
  await page.getByRole('button', { name: 'Source materials', exact: true }).click();
  const assets = page.getByRole('table', { name: 'Library 文件', exact: true });
  await expect(assets.getByText('课堂示意图', { exact: true })).toBeVisible();
  await assets.getByRole('button', { name: '课堂示意图', exact: true }).click();
  await page.locator('.content-toolbar').getByRole('button', { name: '删除 课堂示意图', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '删除文件', exact: true });
  await expect(dialog).toContainText('文件仍被引用'); await expect(dialog.getByRole('button', { name: '确认删除', exact: true })).toBeDisabled();
  await dialog.getByRole('button', { name: '附件验收', exact: true }).click();
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(page.locator('.tablet-preview img')).toBeVisible();
  await expect(page.locator('.tablet-preview img')).toHaveAttribute('alt', '课堂示意图');
  await page.reload(); await page.getByRole('button', { name: 'Library', exact: true }).click();
  await page.getByRole('button', { name: 'Source materials', exact: true }).click();
  await expect(assets.getByText('课堂示意图', { exact: true })).toBeVisible();
  const writingTab = page.locator('.tablet-tabs').getByRole('button', { name: '附件验收', exact: true });
  await writingTab.click();
  await page.locator('.cm-content').fill('图片引用已移除，正文保留');
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await assets.getByRole('button', { name: '课堂示意图', exact: true }).click();
  await page.locator('.content-toolbar').getByRole('button', { name: '删除 课堂示意图', exact: true }).click();
  await dialog.getByRole('button', { name: '取消', exact: true }).click();
  await page.getByRole('button', { name: 'Source materials', exact:true }).click();
  await expect(assets.getByText('课堂示意图', { exact: true })).toBeVisible();
  await assets.getByRole('button', { name: '课堂示意图', exact: true }).click();
  await page.locator('.content-toolbar').getByRole('button', { name: '删除 课堂示意图', exact: true }).click();
  await dialog.getByRole('button', { name: '确认删除', exact: true }).click();
  await expect(assets.getByText('课堂示意图', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await page.locator('input[type=file]').nth(1).setInputFiles({ name: 'Delete-me.pdf', mimeType: 'application/pdf', buffer: pdfFixture() });
  await page.getByRole('button', { name: 'Delete-me.pdf', exact: true }).click();
  await expect(page.locator('.textLayer')).toContainText('Climate change'); await selectText(page, '.textLayer span');
  await page.getByRole('button', { name: 'highlight', exact: true }).click();
  await page.getByRole('button', { name: '删除 Delete-me.pdf', exact: true }).click();
  await expect(dialog).toContainText('1 条批注'); await dialog.getByRole('button', { name: '确认删除', exact: true }).click();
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
    await page.getByLabel('批注内容').fill('First thought');
    await button('保存批注').click();
    const summary = page.getByText('Annotations (1)', { exact: true });
    await summary.click();
    await expect(page.locator('.annotation-list')).toContainText('First thought');
    await button('Edit').click();
    await page.getByLabel('批注内容').fill('Revised');
    await button('保存批注').click();
    await button('下一页').click();
    await expect(page.locator('.reader-nav')).toContainText('2 / 2');
    await expect(page.locator('.tablet-mark')).toHaveCount(0);
    await page.locator('.annotation-list').getByRole('button', { name: isPdf ? /PDF file page 1/ : /Chapter 1/ }).click();
    await expect(page.locator('.reader-nav')).toContainText('1 / 2');
    await expect(page.locator('.tablet-mark').first()).toBeVisible();
    await button('Delete').click();
    await button('取消').click();
    await expect(page.locator('.annotation-list')).toContainText('Revised');
    await page.reload();
    await button('Library').click(); await button(title).click();
    await summary.click();
    await expect(page.locator('.annotation-list')).toContainText('Revised');
    await button('Delete').click(); await button('确认删除').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('Annotations (0)', { exact: true })).toBeVisible();
    await expect(page.locator('.tablet-mark')).toHaveCount(0);
    await page.reload();
    await button('Library').click(); await button(title).click();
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
  await expect(page.getByText('文件已保存到本机', {exact:true})).toBeVisible();
  await click('删除 Note Scratch'); await dlg.getByText('取消',{exact:true}).click();
  await expect(sidebar.getByText('Scratch',{exact:true})).toBeVisible();
  await select('Books'); await click('＋ New Book'); await page.getByLabel('Book title').fill('Course');
  await click('＋ Section'); await rename('A');
  await click('＋ Child Page'); await rename('A1'); await page.locator('.cm-content').fill('preserved text');
  await click('＋ Child Page'); await rename('A1a');
  await click('＋ Section'); await rename('B');
  const li = (title: string) => sidebar.getByRole('button',{name:title,exact:true}).locator('xpath=ancestor::li[1]');
  await expect(li('A').getByRole('button',{name:'A1a',exact:true})).toBeVisible();
  await click('收起页面 A'); await expect(sidebar.getByRole('button',{name:'A1',exact:true})).toHaveCount(0); await click('展开页面 A');
  await select('A1'); await click('移动 A1');
  const dest = dlg.getByLabel('移动到');
  await expect(dest.locator('option').filter({hasText:'A1'})).toHaveCount(0);
  await dest.selectOption({label:'B'}); await click('确认移动');
  await expect(li('B').getByRole('button',{name:'A1a',exact:true})).toBeVisible();
  await expect(page.locator('.cm-content')).toHaveText('preserved text');
  await click('移动 A1'); await dlg.getByLabel('移动到').selectOption({label:'本书顶层'}); await click('确认移动');
  await expect(li('B').getByRole('button',{name:'A1',exact:true})).toHaveCount(0);
  await page.reload(); await select('Books');
  await expect(li('A1').getByRole('button',{name:'A1a',exact:true})).toBeVisible();
  await select('A1a'); await select('A1');
  await click('删除页面 A1'); await expect(dlg).toContainText('1 个子页面'); await click('取消');
  await expect(li('A1').getByRole('button',{name:'A1a',exact:true})).toBeVisible();
  await click('删除页面 A1'); await click('确认删除');
  await expect(sidebar.getByRole('button',{name:'A1',exact:true})).toHaveCount(0);
  await expect(page.locator('.tablet-tabs').getByRole('button',{name:'A1a',exact:true})).toHaveCount(0);
  await expect(sidebar.getByRole('button',{name:'删除页面 首页'})).toHaveCount(0);
  await select('首页'); await click('删除 Book Course'); await expect(dlg).toContainText('共 3 页'); await click('取消');
  await click('删除 Book Course'); await click('确认删除');
  await expect(page.locator('.book-group')).toHaveCount(0);
  await select('Notes'); await select('Scratch'); await click('删除 Note Scratch'); await click('确认删除');
  await page.reload(); await expect(sidebar.getByRole('button',{name:'Scratch',exact:true})).toHaveCount(0);
  await select('Books'); await expect(page.locator('.book-group')).toHaveCount(0);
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
  await expect(button('Preview')).toBeVisible(); await expect(button('附件').locator('svg')).toBeVisible();
  await expect(button('保存')).toHaveCount(0); await expect(button('验收说明')).toHaveCount(0);
  for (const width of [1440, 800, 700]) {
    await page.setViewportSize({ width, height: 920 });
    expect((await button('Sync').boundingBox())!.y).toBe((await button('Translate').boundingBox())!.y);
  }
  await page.setViewportSize({width:1440,height:920});
  await button('Library').click();
  await page.locator('input[type=file]').nth(1).setInputFiles({ name:'Paper.pdf', mimeType:'application/pdf', buffer:readerPdfFixture(2) });
  await page.getByRole('region',{name:'Library 资料库'}).getByRole('button',{name:'Paper.pdf',exact:true}).click();
  await expect(tab('Paper.pdf')).toHaveAttribute('aria-current','page');
  await expect(page.locator('.textLayer')).toContainText('page 1.');
  await expect(tools.getByRole('button',{name:'comment'}).locator('xpath=following-sibling::button[1]')).toHaveAccessibleName('删除 Paper.pdf');
  await button('下一页').click(); await expect(page.locator('.textLayer')).toContainText('page 2.');
  await button('Library').click();
  await page.locator('input[type=file]').nth(1).setInputFiles({ name:'Reading.epub', mimeType:'application/epub+zip', buffer:readerEpubFixture() });
  await button('Reading.epub').click(); await expect(page.locator('.tablet-epub')).toContainText('Climate');
  await button('下一页').click(); await expect(page.locator('.tablet-epub')).toContainText('Energy transition');
  await tab('Note B').click(); await expect(page.locator('.tablet-preview')).toContainText('Preview B');
  await tab('Paper.pdf').click(); await expect(page.locator('.textLayer')).toContainText('page 2.');
  await button('Library').click();
  await page.getByRole('table').getByRole('button',{name:'Paper.pdf',exact:true}).click(); await expect(tab('Paper.pdf')).toHaveCount(1);
  await tab('关闭 Note A 标签').click(); await expect(tab('Paper.pdf')).toHaveAttribute('aria-current','page');
  await tab('关闭 Paper.pdf 标签').click(); await expect(tab('Reading.epub')).toHaveAttribute('aria-current','page');
  await expect(page.locator('.tablet-epub')).toContainText('Energy transition');
  await tab('关闭 Reading.epub 标签').click(); await expect(page.getByRole('region',{name:'Library 资料库'})).toBeVisible();
  await tab('Chapter D').click();
  await expect(page.locator('.cm-content')).toBeVisible(); await tab('Book C').click();
  await expect(button('Edit')).toBeVisible(); await expect(page.locator('.tablet-preview')).toBeVisible();
});

test('tablet shortcuts and folder actions work from the editor and both reader formats', async ({page}) => {
  const click = (name:string) => page.getByRole('button',{name,exact:true}).click();
  const tree = page.getByRole('table',{name:'Library 文件'});
  const make = async (name:string) => { await click('新建子文件夹'); await page.getByLabel('文件夹名').fill(name); await click('创建'); };
  await page.goto('http://127.0.0.1:5178/tablet.html');
  await expect(page.getByText('离线笔记已就绪',{exact:true})).toBeVisible();
  await page.keyboard.press('Control+n'); await page.locator('.cm-content').fill('Class');
  await page.keyboard.press('Control+e'); await expect(page.locator('.tablet-preview')).toHaveText('Class');
  await page.keyboard.press('Control+e'); await expect(page.locator('.cm-content')).toBeFocused();
  await page.keyboard.press('Control+Alt+t'); await expect(page.getByLabel('Translation source')).toBeVisible(); await page.keyboard.press('Control+Alt+t');
  expect(await page.locator('.tablet-brand img').evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
  await click('Library'); await make('Course'); await make('Readings'); await expect(page.getByRole('heading',{name:'Readings',exact:true})).toBeVisible();
  await click('Imports');
  for (const [name, buf] of [['One.pdf',pdfFixture()],['Two.epub',readerEpubFixture()]] as const) {
    await page.locator('input[type=file]').nth(1).setInputFiles({name,mimeType:'application/octet-stream',buffer:buf});
    await tree.getByRole('button',{name,exact:true}).click(); await click('移动文档');
    await page.getByLabel('移动到').selectOption({label:'Imports/Course/Readings'}); await click('确认移动');
    await click('Readings'); await expect(tree.getByRole('button',{name,exact:true})).toBeVisible(); await click('Imports');
    await expect(tree.getByRole('button',{name,exact:true})).toHaveCount(0);
  }
  await page.reload(); await click('Library'); await click('Readings');
  for (const name of ['One.pdf','Two.epub']) await expect(tree.getByRole('button',{name,exact:true})).toBeVisible();
});

test('Library uses the main workspace from Notes and Books and remembers the selected folder', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const library = page.getByRole('region', { name: 'Library 资料库' });
  await page.goto('http://127.0.0.1:5178/tablet.html');
  await button('＋ New Note').click();
  await page.locator('.cm-content').fill('课堂笔记草稿');
  await button('Library').click();
  await expect(library.getByText('资料库中还没有文件')).toBeVisible();
  await expect(page.locator('.cm-content')).toHaveCount(0);
  await button('新建子文件夹').click();
  await page.getByLabel('文件夹名').fill('课件');
  await button('创建').click();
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
  const table = page.getByRole('table', {name:'Library 文件'});
  await button('Library').click();
  for (const [name,buffer] of [['Study.pdf',readerPdfFixture(2)],['Notes.epub',readerEpubFixture()]] as const) {
    const chosen = page.waitForEvent('filechooser');
    await button('导入 PDF / EPUB').click();
    await (await chosen).setFiles({name,mimeType:'application/octet-stream',buffer});
    await expect(table.getByRole('button',{name,exact:true})).toBeVisible();
  }
  await button('All files').click();
  await page.getByLabel('排序',{exact:true}).selectOption('name');
  await expect(table.locator('tbody tr').first()).toContainText('Notes.epub');
  await page.getByLabel('文件类型',{exact:true}).selectOption('pdf');
  await expect(table.locator('tbody tr')).toHaveCount(1);
  await page.getByLabel('查找文件').fill('study'); await button('Study.pdf').click();
  await expect(page.locator('.textLayer')).toContainText('page 1.');
  await button('Library').click();
  await expect(page.getByLabel('查找文件')).toHaveValue('study');
  await page.getByLabel('查找文件').fill('未知');
  await expect(page.getByText('没有匹配的文件')).toBeVisible();
  await button('Source materials').click(); await expect(page.getByText('暂无写作附件')).toBeVisible();
  await button('Imports').click(); await expect(table.locator('tbody tr')).toHaveCount(2);
  await table.getByRole('button',{name:'移动 Study.pdf'}).click(); await button('取消').click();
  await table.getByRole('button',{name:'删除 Notes.epub'}).click(); await button('取消').click();
  await button('All files').click();
  for (const width of [1440, 800, 640]) {
    await page.setViewportSize({width,height:900});
    expect(await table.evaluate(el => el.getBoundingClientRect().right)).toBeLessThanOrEqual(width);
    await expect(table.getByRole('button',{name:'移动 Study.pdf'})).toBeInViewport();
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
    await button('下一页').click();
    await expect(content).toContainText(format === 'pdf' ? 'page 2.' : 'Evidence paragraph 79');
    await expect.poll(top).toBe(0);
    await bottom(); await button('上一页').click();
    await expect(content).toContainText(format === 'pdf' ? 'page 1.' : 'Climate investment paragraph 99');
    await expect.poll(top).toBe(0);
    if (format === 'epub') {
      await button('下一页').click();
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
  const readme = page.getByRole('button',{name:'ReadMe · 平板更新',exact:true});
  const article = page.getByRole('article',{name:'平板更新记录'});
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
  await expect(article.getByRole('heading',{level:2}).first()).toHaveText(manifest.app.versionName);
  await expect(article.getByRole('heading',{name:'0.1.9',exact:true})).toBeVisible();
  await expect(page.getByLabel('Note title',{exact:true})).toHaveCount(0);
  await page.locator('.tablet-tabs').getByRole('button',{name:'ReadMe',exact:true}).click();
  await expect(editor).toHaveText('个人笔记');
  await expect(page.locator('.save-status')).toHaveText('已保存'); await page.reload();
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
