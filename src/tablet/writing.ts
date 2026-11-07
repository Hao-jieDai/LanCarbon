import type { Book } from "../shared/types";
import { collectPageIds, getBookForNote, movePage, removePageFromBook } from "../shared/books";
import type { TabletData } from "./model";

export type WritingAction =
  | { kind: "note"; noteId: string }
  | { kind: "book"; bookId: string }
  | { kind: "page" | "move"; bookId: string; pageId: string };

export function parentOf(book: Book, pageId: string) {
  return Object.values(book.pages).find(page => page.children.includes(pageId))?.id ?? "";
}

export function changeWriting(data: TabletData, action: WritingAction, parent = ""): TabletData {
  if (action.kind === "note") {
    if (!data.notes.some(note => note.id === action.noteId) || getBookForNote(data.books, action.noteId))
      throw Error("这篇独立笔记已经变化，请重新选择");
    return { ...data, notes: data.notes.filter(note => note.id !== action.noteId) };
  }
  const book = data.books.find(item => item.id === action.bookId);
  if (!book) throw Error("找不到这本 Book");
  if (action.kind === "book") {
    const removed = new Set(Object.values(book.pages).map(page => page.noteId));
    return { ...data, books: data.books.filter(item => item.id !== book.id), notes: data.notes.filter(note => !removed.has(note.id)) };
  }
  if (!book.pages[action.pageId] || action.pageId === book.homePageId) throw Error("请选择普通页面");
  let updated: Book;
  let notes = data.notes;
  if (action.kind === "move") {
    if (parent === parentOf(book, action.pageId)) return data;
    if (parent && (!book.pages[parent] || collectPageIds(book, [action.pageId]).includes(parent)))
      throw Error("请选择此分支以外的目标位置");
    const target = parent || book.rootPageIds[book.rootPageIds.length - 1];
    updated = movePage(book, action.pageId, target, parent ? "inside" : "after");
  } else {
    const result = removePageFromBook(book, action.pageId);
    const removed = new Set(result.removedNoteIds);
    notes = notes.filter(note => !removed.has(note.id));
    updated = result.book;
  }
  return { ...data, notes, books: data.books.map(item => item.id === book.id ? updated : item) };
}
