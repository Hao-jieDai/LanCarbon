import { useEffect, useState, type ReactNode } from "react";
import type { Book, Note } from "../shared/types";
import { WritingButton } from "./WritingButton";
import type { WritingAction } from "./writing";

interface Actions {
  onOpen(noteId: string): void;
  onAddPage(bookId: string, parentPageId?: string): void;
  onAction(action: WritingAction): void;
}
interface Props extends Actions { books: Book[]; notes: Note[]; activeNoteId: string }

export function BookNavigation({ books, notes, ...props }: Props) {
  const titles = new Map(notes.map(n => [n.id, n.title]));
  return <div className="book-navigation" aria-label="Books and pages">
    {!books.length && <p className="book-empty">创建一本 Book，再在书内添加页面。</p>}
    {books.map(book => <BookGroup key={book.id} book={book} titles={titles} {...props}/>)}
  </div>;
}

function BookGroup({ book, titles, activeNoteId, onOpen, onAddPage, onAction }: Actions & {
  book: Book; titles: Map<string, string>; activeNoteId: string;
}) {
  const [expanded, setExpanded] = useState(true), [folded, setFolded] = useState<Set<string>>(new Set());
  const pages = Object.values(book.pages);
  const activePage = pages.find(p => p.noteId === activeNoteId);
  const parents = new Map(pages.flatMap(p => p.children.map(id => [id, p.id] as const)));
  const ancestors = new Set<string>();
  let parent = activePage && parents.get(activePage.id);
  while (parent && !ancestors.has(parent)) { ancestors.add(parent); parent = parents.get(parent); }
  const activePath = JSON.stringify([...ancestors]);
  useEffect(() => {
    if (!activePage) return;
    setExpanded(true);
    const reveal = new Set<string>(JSON.parse(activePath));
    setFolded(old => new Set([...old].filter(id => !reveal.has(id))));
  }, [activePage?.id, activePath]);

  function toggle(id: string) {
    setFolded(old => {
      const next = new Set(old);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }
  function renderPage(id: string, path: Set<string>): ReactNode {
    if (path.has(id) || !book.pages[id]) return null;
    const branch = new Set(path).add(id);
    const page = book.pages[id], home = id === book.homePageId;
    const title = home ? "首页" : titles.get(page.noteId) || "Untitled Page";
    const open = !folded.has(id);
    return <li key={id} data-page-id={id}>
      <div className="writing-row">
        {page.children.length > 0 ? <button className="page-fold" aria-label={`${open ? "收起" : "展开"}页面 ${title}`} aria-expanded={open} onClick={() => toggle(id)}>{open ? "▾" : "▸"}</button> : <span className="page-fold-spacer" aria-hidden="true"/>}
        <button className={`book-page ${activePage?.id === id ? "selected" : ""}`} aria-current={activePage?.id === id ? "page" : undefined}
          onClick={() => onOpen(page.noteId)} title={home ? titles.get(page.noteId) : title}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{home ? <path d="M3 10 12 3l9 7M5 9v12h14V9M9 21v-8h6v8"/> : <path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/>}</svg><span>{title}</span>
        </button>
        {!home && <><WritingButton move label={`移动 ${title}`} onClick={() => onAction({ kind: "move", bookId: book.id, pageId: id })}/>
          <WritingButton label={`删除页面 ${title}`} onClick={() => onAction({kind:"page", bookId:book.id, pageId:id})}/></>}
      </div>
      {!!page.children.length && open && <ul className="book-pages">{page.children.map(child => renderPage(child, branch))}</ul>}
    </li>;
  }
  const title = book.settings.title || "Untitled Book";
  return <section className={`book-group ${activePage ? "current-book" : ""}`} aria-label={`Book: ${title}`} data-book-id={book.id}>
    <div className="book-heading">
      <button className="book-fold" aria-label={`${expanded ? "收起" : "展开"} ${title}`} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? "▾" : "▸"}</button>
      <button className="book-name" aria-label={`打开 Book ${title}`} title={title} onClick={() => { setExpanded(true); onOpen(book.pages[book.homePageId].noteId); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h14a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2zm0 15a2 2 0 0 1 2-2h14M8 3v13"/></svg><span>{title}</span>
      </button>
      <WritingButton label={`删除 Book ${title}`} onClick={() => onAction({ kind:"book", bookId:book.id })}/>
    </div>
    {expanded && <div className="book-contents">
      <div className="book-create"><button onClick={() => onAddPage(book.id)}>＋ Section</button>
        <button disabled={!activePage} onClick={() => activePage && onAddPage(book.id, activePage.id)}>＋ Child Page</button></div>
      <ul className="book-pages">{book.rootPageIds.map(id => renderPage(id, new Set()))}</ul>
    </div>}
  </section>;
}
