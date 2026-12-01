import { describe, expect, it } from "vitest";
import { addNoteToBook, addNotesToBook, collectPageIds, createBook, createEmptyWorkspace, isValidExportPath, MAX_BOOK_PAGES, movePage, normalizeExportPath, removeBookLanguageHeadings, removePageFromBook, validateWorkspace } from "../src/shared/books";
import { createNote } from "../src/shared/notes";

describe("Book 与页面树模型", () => {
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
