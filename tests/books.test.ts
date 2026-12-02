import { describe, expect, it } from "vitest";
import { addNoteToBook, addNotesToBook, bookSectionTargets, collectPageIds, createBook, isValidExportPath, MAX_BOOK_PAGES, movePage, normalizeBooks, normalizeExportPath, removeBookLanguageHeadings, removePageFromBook, returnPageToNotes, updatePageMetadata, validateWorkspace } from "../src/shared/books";
import { createNote } from "../src/shared/notes";
import { MANAGED_TUTORIAL_BOOK_ID } from "../src/shared/managedTutorial";

describe("Book 与页面树模型", () => {
  it("inserts numbered siblings without moving manually ordered pages or the home page", () => {
    const { book } = createBook("Reading");
    const notes = ["Introduction", "P02", "Survey notes", "P10", "R26", "Appendix"].map(title => createNote({ title }));
    const populated = addNotesToBook(book, notes);
    const titles = new Map(notes.map(note => [note.id, note.title]));
    const additions = ["R24", "P03", "Closing note"].map(title => createNote({ title }));
    const updated = addNotesToBook(populated, additions, undefined, { allowAnyParent: true, placement: "numbered", noteTitles: titles });
    for (const note of additions) titles.set(note.id, note.title);
    expect(updated.rootPageIds[0]).toBe(book.homePageId);
    expect(updated.rootPageIds.slice(1).map(id => titles.get(updated.pages[id].noteId)))
      .toEqual(["Introduction", "P02", "Survey notes", "P03", "P10", "R24", "R26", "Appendix", "Closing note"]);
  });

  it("创建 Book 时生成固定 index.md 首页", () => {
    const { book, homeNote } = createBook("能源研究");
    expect(book.settings.title).toBe("能源研究");
    expect(book.pages[book.homePageId]).toMatchObject({ noteId: homeNote.id, exportPath: "index.md", sourceType: "markdown" });
    expect(book.rootPageIds).toEqual([book.homePageId]);
  });

  it("为中文、保留名和重复标题生成安全稳定路径", () => {
    expect(normalizeExportPath("气候 经济学", "abcdefghi")).toBe("气候-经济学.md");
    expect(normalizeExportPath("CON", "abcdefghi")).toBe("page-abcdefgh.md");
    expect(isValidExportPath("chapter/index.md")).toBe(true);
    expect(isValidExportPath("../secret.md")).toBe(false);
    const { book, homeNote } = createBook(); const first = createNote({ title: "同名" }); const second = createNote({ title: "同名" });
    const withFirst = addNoteToBook(book, first); const withSecond = addNoteToBook(withFirst, second);
    expect(Object.values(withSecond.pages).map(page => page.exportPath)).toEqual(expect.arrayContaining(["同名.md", "同名-2.md"]));
    expect(homeNote.content).toBe("# Home\n");
  });

  it("支持嵌套、移动和移出子树", () => {
    const { book } = createBook(); const chapterNote = createNote({ title: "章节" }); const childNote = createNote({ title: "页面" });
    const withChapter = addNoteToBook(book, chapterNote, { section: true });
    const chapter = Object.values(withChapter.pages).find(page => page.noteId === chapterNote.id)!;
    const nested = addNoteToBook(withChapter, childNote, { parentPageId: chapter.id });
    const child = Object.values(nested.pages).find(page => page.noteId === childNote.id)!;
    expect(chapter.children).toEqual([]);
    expect(nested.pages[chapter.id].children).toEqual([child.id]);
    const moved = movePage(nested, child.id, chapter.id, "before");
    expect(moved.rootPageIds.indexOf(child.id)).toBeLessThan(moved.rootPageIds.indexOf(chapter.id));
    const removed = removePageFromBook(nested, chapter.id);
    expect(removed.removedNoteIds).toEqual(expect.arrayContaining([chapterNote.id, childNote.id]));
    expect(collectPageIds(removed.book)).toEqual([book.homePageId]);
  });

  it("按传入顺序追加顶层页面，并为同名和已有后缀的文件分配导出路径", () => {
    const { book, homeNote } = createBook("课程");
    const earlier = createNote({ title: "Lecture-3" });
    const initial = addNoteToBook(book, earlier);
    const notes = ["Lecture", "lecture", "Lecture", "Lecture-2", "Lecture"].map((title, index) => createNote({
      id: `class-note-${index}`, title, content: `笔记 ${index}\n\n![课堂图](assets/figure.png)`
    }));
    const updated = addNotesToBook(initial, notes);
    const pages = updated.rootPageIds.slice(initial.rootPageIds.length).map(id => updated.pages[id]);
    expect(pages.map(page => page.noteId)).toEqual(notes.map(note => note.id));
    expect(pages.map(page => page.exportPath)).toEqual(["lecture.md", "lecture-2.md", "lecture-4.md", "lecture-2-2.md", "lecture-5.md"]);
    expect(pages.every(page => page.sourceType === "markdown" && page.showInToc && !page.children.length)).toBe(true);
    expect(notes[0].content).toBe("笔记 0\n\n![课堂图](assets/figure.png)");
    expect(updated.rootPageIds.slice(0, 2)).toEqual(initial.rootPageIds);
    expect(validateWorkspace({ version: 2, notes: [homeNote, earlier, ...notes], books: [updated] })).toEqual([]);
    expect(addNotesToBook(initial, [])).toBe(initial);
  });

  it("整批拒绝超限、重复勾选和已加入的笔记，保留原有页面树", () => {
    const { book, homeNote } = createBook();
    const snapshot = structuredClone(book);
    const note = createNote({ title: "Memo" });
    const tooMany = Array.from({ length: MAX_BOOK_PAGES }, (_, index) => ({ ...note, id: `memo-${index}` }));
    expect(() => addNotesToBook(book, tooMany)).toThrow("pages");
    expect(() => addNotesToBook(book, [note, note])).toThrow("only once");
    expect(() => addNotesToBook(book, [note, homeNote])).toThrow("only once");
    expect(book).toEqual(snapshot);
  });

  it("识别旧目录里的父页与空章节，按完整路径区分同父同名章节", () => {
    const { book } = createBook("课程");
    const notes = ["Methods", "Evidence", "Evidence", "Leaf"].map(title => createNote({ title }));
    const titles = new Map(notes.map(note => [note.id, note.title]));
    let tree = addNoteToBook(book, notes[0]);
    const parent = tree.rootPageIds.at(-1)!;
    for (const note of notes.slice(1)) tree = addNoteToBook(tree, note, { parentPageId: parent });
    const [first, second] = tree.pages[parent].children;
    tree = updatePageMetadata(tree, first, { exportPath: "field/index.md" });
    tree = updatePageMetadata(tree, second, { exportPath: "survey/index.md" });
    expect(tree.pages[parent].isSection).toBeUndefined();
    expect(tree.pages[first].isSection).toBeUndefined();
    expect(tree.pages[first].children).toEqual([]);
    const choices = bookSectionTargets(tree, titles);
    expect(choices.map(choice => choice.id)).toEqual([parent, first, second]);
    expect(choices[0].path).toBe("Methods");
    expect(choices[1].path).toContain("Methods / Evidence");
    expect(choices[2].path).toContain("Methods / Evidence");
    expect(choices[1].path).not.toBe(choices[2].path);
  });

  it("旧空章节改为自定义导出路径后，重新加载仍可作为目标", () => {
    const { book, homeNote } = createBook("课程");
    const note = createNote({ title: "课前阅读" });
    const original = addNoteToBook(book, note, { section: true });
    const id = original.rootPageIds.at(-1)!;
    delete original.pages[id].isSection;
    const renamed = updatePageMetadata(original, id, { exportPath: "reading/overview.md" });
    const [loaded] = normalizeBooks(JSON.parse(JSON.stringify([renamed])), [homeNote, note]);
    expect(loaded.pages[id]).toMatchObject({ exportPath: "reading/overview.md", isSection: true, children: [] });
    expect(bookSectionTargets(loaded, new Map([[note.id, note.title]]))).toEqual([{ id, path: note.title }]);
    expect(original.pages[id].isSection).toBeUndefined();
  });

  it("只将所选笔记依次追加到目标章节，拒绝首页、叶页、其他书或失效的目标", () => {
    const { book } = createBook("课程");
    const chapter = createNote({ title: "方法" });
    const other = createNote({ title: "结果" });
    let tree = addNoteToBook(book, chapter, { section: true });
    const target = tree.rootPageIds.at(-1)!;
    tree = addNoteToBook(tree, other, { section: true });
    tree = addNoteToBook(tree, createNote({ title: "已有页面" }), { parentPageId: target });
    const leaf = tree.pages[target].children[0];
    const foreign = addNoteToBook(createBook("另一本书").book, createNote(), { section: true }).rootPageIds.at(-1)!;
    const notes = [createNote({ title: "第二课" }), createNote({ title: "第一课" })];
    const before = structuredClone(tree);
    for (const bad of [tree.homePageId, leaf, foreign, "missing-section-id"]) {
      expect(() => addNotesToBook(tree, notes, bad)).toThrow("Section");
    }
    const updated = addNotesToBook(tree, notes, target);
    expect(tree).toEqual(before);
    expect(updated.rootPageIds).toEqual(before.rootPageIds);
    for (const [id, page] of Object.entries(before.pages)) {
      if (id !== target) expect(updated.pages[id]).toEqual(page);
    }
    const children = updated.pages[target].children;
    expect(children[0]).toBe(leaf);
    expect(children.slice(1).map(id => updated.pages[id].noteId)).toEqual(notes.map(note => note.id));
  });

  it.each(["root", "nested"])("单独退回 %s 层的父页，按原顺序在原位置提升子页", placement => {
    const { book, homeNote } = createBook();
    const notes = ["Parent", "Before", "Selected", "After", "First", "Second", "Grandchild"].map(title => createNote({ title }));
    let tree = addNoteToBook(book, notes[0], { section: true });
    const parentId = tree.rootPageIds[1];
    const parentPageId = placement === "root" ? undefined : parentId;
    for (const note of notes.slice(1, 4)) tree = addNoteToBook(tree, note, { parentPageId });
    const idFor = (note: typeof homeNote) => Object.values(tree.pages).find(page => page.noteId === note.id)!.id;
    const selected = idFor(notes[2]);
    for (const note of notes.slice(4, 6)) tree = addNoteToBook(tree, note, { parentPageId: selected });
    tree = addNoteToBook(tree, notes[6], { parentPageId: idFor(notes[4]) });
    const original = structuredClone(tree);
    const updated = returnPageToNotes(tree, selected);
    expect(tree).toEqual(original);
    expect(updated.pages[selected]).toBeUndefined();
    const expected = [notes[1], notes[4], notes[5], notes[3]].map(idFor);
    if (placement === "root") expect(updated.rootPageIds).toEqual([book.homePageId, parentId, ...expected]);
    else {
      expect(updated.rootPageIds).toEqual(tree.rootPageIds);
      expect(updated.pages[parentId].children).toEqual(expected);
    }
    expect(updated.pages[idFor(notes[4])]).toEqual(tree.pages[idFor(notes[4])]);
    expect(validateWorkspace({ version: 2, notes: [homeNote, ...notes], books: [updated] })).toEqual([]);
    expect(() => returnPageToNotes(updated, selected)).toThrow("no longer");
    expect(() => returnPageToNotes(tree, book.homePageId)).toThrow("personal Book page");
    expect(() => returnPageToNotes({ ...tree, id: MANAGED_TUTORIAL_BOOK_ID }, selected)).toThrow("personal Book page");
  });

  it("首页不可移出，并检查跨 Book 重复归属", () => {
    const first = createBook("A"); const second = createBook("B");
    expect(() => removePageFromBook(first.book, first.book.homePageId)).toThrow("home page");
    const duplicate = addNoteToBook(second.book, first.homeNote);
    expect(validateWorkspace({ version: 2, notes: [first.homeNote, second.homeNote], books: [first.book, duplicate] })).toContain(`A note cannot belong to multiple Books: ${first.homeNote.id}`);
  });

  it("只删除 Book 页面中的双语分区标题并保持其他标题与普通笔记", () => {
    const created = createBook("Bilingual Book");
    const bookNote = { ...created.homeNote, content: "##English\n\n# Title\n\nText\n\n## 中文\n\n# 标题\n" };
    const looseNote = createNote({ id: "loose", content: "## English\n\nKeep this loose note." });
    const workspace = { version: 2 as const, notes: [bookNote, looseNote], books: [created.book] };
    const cleaned = removeBookLanguageHeadings(workspace);
    expect(cleaned.changed).toBe(true);
    expect(cleaned.workspace.notes[0].content).toBe("# Title\n\nText\n\n# 标题\n");
    expect(cleaned.workspace.notes[1]).toBe(looseNote);
    expect(removeBookLanguageHeadings(cleaned.workspace)).toEqual({ workspace: cleaned.workspace, changed: false });
  });
});
