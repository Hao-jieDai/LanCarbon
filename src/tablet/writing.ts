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
      throw Error("This Note has changed. Select it again.");
    return { ...data, notes: data.notes.filter(note => note.id !== action.noteId) };
  }
  const book = data.books.find(item => item.id === action.bookId);
  if (!book) throw Error("Book not found.");
  if (action.kind === "book") {
    const removed = new Set(Object.values(book.pages).map(page => page.noteId));
    return { ...data, books: data.books.filter(item => item.id !== book.id), notes: data.notes.filter(note => !removed.has(note.id)) };
  }
  if (!book.pages[action.pageId] || action.pageId === book.homePageId) throw Error("Select a page other than Home.");
  let updated: Book;
  let notes = data.notes;
  if (action.kind === "move") {
    if (parent === parentOf(book, action.pageId)) return data;
    if (parent && (!book.pages[parent] || collectPageIds(book, [action.pageId]).includes(parent)))
      throw Error("Choose a destination outside this branch.");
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
