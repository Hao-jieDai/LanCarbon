import { useEffect, useState, type ReactNode } from "react";
import type { Book, Note } from "../shared/types";

interface Props {
  books: Book[];
  notes: Note[];
  activeNoteId: string;
  onOpen(noteId: string): void;
  onAddPage(bookId: string): void;
}

export function BookNavigation({ books, notes, activeNoteId, onOpen, onAddPage }: Props) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const activeBookId = books.find(book => Object.values(book.pages).some(page => page.noteId === activeNoteId))?.id;
  const notesById = new Map(notes.map(note => [note.id, note]));
  useEffect(() => {
    if (activeBookId) setCollapsed(previous => {
      if (!previous.has(activeBookId)) return previous;
      const next = new Set(previous); next.delete(activeBookId); return next;
    });
  }, [activeBookId, activeNoteId]);

  const renderPage = (book: Book, pageId: string, ancestors: Set<string>): ReactNode => {
    const page = book.pages[pageId];
    if (!page || ancestors.has(pageId)) return null;
    const note = notesById.get(page.noteId);
    const home = pageId === book.homePageId;
    const title = home ? "首页" : note?.title || "Untitled Page";
    const branch = new Set(ancestors); branch.add(pageId);
    return <li key={pageId} data-page-id={pageId}>
      <button className={`book-page ${activeNoteId === page.noteId ? "selected" : ""}`} aria-current={activeNoteId === page.noteId ? "page" : undefined} onClick={() => onOpen(page.noteId)} title={home ? note?.title : title}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{home ? <path d="M3 10 12 3l9 7M5 9v12h14V9M9 21v-8h6v8"/> : <path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/>}</svg>
        <span>{title}</span>
      </button>
      {page.children.length > 0 && <ul className="book-pages">{page.children.map(child => renderPage(book, child, branch))}</ul>}
    </li>;
  };

  return <div className="book-navigation" aria-label="Books and pages">
    {books.length === 0 && <p className="book-empty">创建一本 Book，再在书内添加页面。</p>}
    {books.map(book => {
      const title = book.settings.title || "Untitled Book", expanded = !collapsed.has(book.id);
      return <section key={book.id} className={`book-group ${activeBookId === book.id ? "current-book" : ""}`} aria-label={`Book: ${title}`} data-book-id={book.id}>
        <div className="book-heading">
          <button className="book-fold" aria-label={`${expanded ? "收起" : "展开"} ${title}`} aria-expanded={expanded} onClick={() => setCollapsed(previous => { const next = new Set(previous); if (expanded) next.add(book.id); else next.delete(book.id); return next; })}>{expanded ? "▾" : "▸"}</button>
          <button className="book-name" aria-label={`打开 Book ${title}`} title={title} onClick={() => { setCollapsed(previous => { const next = new Set(previous); next.delete(book.id); return next; }); onOpen(book.pages[book.homePageId].noteId); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h14a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2zm0 15a2 2 0 0 1 2-2h14M8 3v13"/></svg>
            <span>{title}</span>
          </button>
        </div>
        {expanded && <div className="book-contents">
          <ul className="book-pages">{book.rootPageIds.map(pageId => renderPage(book, pageId, new Set()))}</ul>
          <button className="book-add-page" aria-label={`在 ${title} 中新建页面`} onClick={() => onAddPage(book.id)}>＋ New page</button>
        </div>}
      </section>;
    })}
  </div>;
}
