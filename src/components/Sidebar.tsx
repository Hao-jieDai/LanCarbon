import { Fragment, useRef, useState, type ReactNode, type RefObject } from "react";
import { SyncStatus } from "./SyncStatus";
import { filterNotes } from "../shared/notes";
import { bookSectionTargets, getBookForNote } from "../shared/books";
import { sortBooks } from "../shared/workspaceSorting";
import type { Book, Note, NoteFilter, WorkspaceSortOrder } from "../shared/types";
import { BookTree } from "./BookTree";
import { SearchIcon, SidebarIcon } from "./Icons";
import { WorkspaceIcon, type WorkspaceGlyph } from "./WorkspaceIcon";
import { RESEARCH_PAGES, type ResearchPage, type WorkspaceMode } from "../shared/research";
import { orderedFolders, type LibraryCollection, type LibraryFolder } from "../shared/library";

interface SidebarProps {
  markdownImport: ReactNode;
  batchBookAction: ReactNode;
  childPageActions?(rail: HTMLSpanElement | null): ReactNode;
  libraryFolders?: LibraryFolder[]; libraryFolderId?: string | null; onLibraryFolderChange?(id: string | null): void;
  libraryCollection?: LibraryCollection; onLibraryCollectionChange?(value: LibraryCollection): void;
  notes: Note[]; books: Book[]; mode: WorkspaceMode; activeBookId: string | null; activePageId: string | null; activeId: string | null;
  researchPage: ResearchPage; onResearchPageChange(value: ResearchPage): void;
  query: string; filter: NoteFilter; searchRef: RefObject<HTMLInputElement | null>;
  notesSort: WorkspaceSortOrder; booksSort: WorkspaceSortOrder;
  onNotesSortChange(value: WorkspaceSortOrder): void; onBooksSortChange(value: WorkspaceSortOrder): void;
  onBookChange(id: string): void; onQueryChange(value: string): void; onFilterChange(value: NoteFilter): void;
  onSelectNote(id: string): void; onSelectPage(id: string): void; onNewNote(): void; onNewBook(): void; onNewPage(section: boolean): void;
  onMovePage(pageId: string, targetId: string, placement: "before" | "inside" | "after"): void;
  collapsed: boolean; onOpen(): void; onClose(): void; onCollapse(): void;
}

function shortDate(iso: string): string {
  const date = new Date(iso);
  return date.toDateString() === new Date().toDateString() ? date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }) : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function SortControl({ workspace, value, onChange }: { workspace: "Notes" | "Books"; value: WorkspaceSortOrder; onChange(value: WorkspaceSortOrder): void }) {
  return <label className="workspace-sort"><select aria-label={`Sort ${workspace}`} value={value} onChange={event => onChange(event.target.value as WorkspaceSortOrder)}>
    <option value="updated">Last modified</option><option value="created">Date created</option><option value="title">Name (A–Z)</option>
  </select></label>;
}

const workshopIcons: Record<ResearchPage, WorkspaceGlyph> = {
  run: "run", templates: "templates", outputs: "outputs", chat: "chat", usage: "usage", settings: "settings", translation: "translate", knowledge: "library"
};

export function Sidebar(props: SidebarProps) {
  const looseNotes = props.notes.filter(note => !getBookForNote(props.books, note.id));
  const visibleNotes = filterNotes(looseNotes, props.query, props.filter, props.notesSort);
  const visibleBooks = sortBooks(props.books, props.notes, props.booksSort);
  const activeBook = props.books.find(book => book.id === props.activeBookId) ?? null;
  const [rail, setRail] = useState<HTMLSpanElement | null>(null);
  const [searchIn, setSearchIn] = useState<string | null>(null);
  const [pageQuery, setPageQuery] = useState("");
  const pageSearch = useRef<HTMLInputElement>(null);
  const finding = props.mode === "book" && !!activeBook && searchIn === activeBook.id;
  const needle = finding && pageQuery.trim().toLocaleLowerCase();
  const results = needle && activeBook ? bookSectionTargets(activeBook, new Map(props.notes.map(n => [n.id, n.title])), true)
    .filter(item => item.path.toLocaleLowerCase().includes(needle)) : null;
  const findPage = () => {
    if (!activeBook) return;
    if (!finding) setPageQuery("");
    setSearchIn(activeBook.id); props.onOpen();
    requestAnimationFrame(() => { pageSearch.current?.focus(); pageSearch.current?.select(); });
  };
  const fold = <>
    <button className="icon-button sidebar-collapse" aria-label="Collapse sidebar" aria-controls="workspace-sidebar" aria-expanded="true" title="Collapse sidebar" onClick={props.onCollapse}><SidebarIcon /></button>
    <button className="icon-button mobile-close" aria-label="Close notes list" onClick={props.onClose}><SidebarIcon /></button>
  </>;
  return <>
    {props.mode === "book" && <nav className="book-rail" aria-label="Book navigation">
      <button type="button" aria-label="Book contents" title="Book contents" aria-controls="workspace-sidebar" aria-expanded={!props.collapsed} onClick={() => (props.collapsed || (window.innerWidth <= 760 && !document.body.classList.contains("sidebar-open")) ? props.onOpen : props.onCollapse)()}><WorkspaceIcon name="book"/></button>
      <button type="button" disabled={!activeBook} aria-label="Find a page" title="Find a page (Ctrl+K)" onClick={findPage}><SearchIcon/></button>
      <span ref={setRail} className="book-rail-imports"/>
    </nav>}
    <aside className="sidebar" id="workspace-sidebar">
      {props.mode === "notes" ? <>
        <div className="note-create-actions">
          <button className="new-note" onClick={props.onNewNote}><WorkspaceIcon name="plus"/>New Note</button>
          <div className="note-file-actions">{props.markdownImport}{props.batchBookAction}</div>{fold}
        </div>
        <label className="search-box"><SearchIcon/><input spellCheck={false} autoCorrect="off" autoCapitalize="off" ref={props.searchRef} type="search" aria-label="Search notes" placeholder="Search notes…" autoComplete="off" value={props.query} onChange={event => props.onQueryChange(event.target.value)} /><kbd>Ctrl K</kbd></label>
        <div className="note-list-controls"><nav className="filter-row" aria-label="Note filter">
          {(["all", "pinned"] as const).map(value => <button key={value} className={`filter ${props.filter === value ? "active" : ""}`} aria-pressed={props.filter === value} onClick={() => props.onFilterChange(value)}>{value === "all" ? "All" : "Pinned"}</button>)}
        </nav><SortControl workspace="Notes" value={props.notesSort} onChange={props.onNotesSortChange}/></div>
        <div className="note-list" aria-live="polite">
          {!visibleNotes.length && <div className="list-empty">{looseNotes.length ? "No matching notes" : "No notes yet"}</div>}
          {[true, false].map(pinned => {
            const group = visibleNotes.filter(note => note.pinned === pinned);
            return group.length > 0 && <Fragment key={String(pinned)}>
              <div className="note-group-heading"><span>{pinned ? "Pinned" : "Notes"}</span><span>{group.length}</span></div>
              {group.map(note => <button key={note.id} className={`note-card ${note.id === props.activeId ? "active" : ""}`} aria-current={note.id === props.activeId ? "page" : undefined} aria-labelledby={`note-card-title-${note.id}`} onClick={() => props.onSelectNote(note.id)}>
                <WorkspaceIcon name={pinned ? "pin" : "note"}/><div className="note-card-top"><h3 id={`note-card-title-${note.id}`} title={note.title}>{note.title.trim() || "Untitled Note"}</h3><time dateTime={note.updatedAt}>{shortDate(note.updatedAt)}</time></div>
                <p>{note.content.trim().slice(0, 240).replace(/\s+/g, " ") || "No content"}</p>
              </button>)}
            </Fragment>;
          })}
        </div>
      </> : props.mode === "book" ? <>
        <div className="book-picker-row"><WorkspaceIcon name="book"/><select aria-label="Select Book" title={activeBook?.settings.title ?? "Select Book"} value={activeBook?.id ?? ""} onChange={event => props.onBookChange(event.target.value)}><option value="" disabled>Select Book</option>{visibleBooks.map(book => <option key={book.id} value={book.id}>{book.settings.title}</option>)}</select>
          <button className="icon-button" title="New Book" aria-label="New Book" onClick={props.onNewBook}><WorkspaceIcon name="plus"/></button>{fold}</div>
        {activeBook ? <>
          <div className="book-actions"><button onClick={() => props.onNewPage(true)}>＋ Section</button>
            {props.childPageActions?.(rail) ?? <button onClick={() => props.onNewPage(false)}>＋ Child Page</button>}</div>
          {finding && <label className="search-box"><SearchIcon/><input type="search" aria-label="Search book pages" placeholder="Find a page…" ref={pageSearch} value={pageQuery} onChange={event => setPageQuery(event.target.value)}
            onKeyDown={event => { if (event.key === "Escape") { event.stopPropagation(); setSearchIn(null); } }}/></label>}
          <div className="note-list book-index">{results ? (results.length ? results.map(item => <button key={item.id} className="book-search-result" title={item.path} onClick={() => { setSearchIn(null); props.onSelectPage(item.id); }}>{item.path}</button>) : <div className="list-empty">No matching pages</div>)
            : <BookTree book={activeBook} notes={props.notes} activePageId={props.activePageId} onSelect={props.onSelectPage} onMove={props.onMovePage}/>}</div>
          <SortControl workspace="Books" value={props.booksSort} onChange={props.onBooksSortChange}/>
        </> : <div className="list-empty">No Books yet</div>}
      </> : props.mode === "research" ? <div className="workspace-directory">
        <nav className="research-navigation" aria-label="Workshop pages">{RESEARCH_PAGES.map(page => <button key={page.id} className={props.researchPage === page.id ? "active" : ""} aria-current={props.researchPage === page.id ? "page" : undefined} onClick={() => { props.onResearchPageChange(page.id); props.onClose(); }}><WorkspaceIcon name={workshopIcons[page.id]}/>{page.label}</button>)}</nav>{fold}
      </div> : <div className="workspace-directory library-sidebar"><nav className="research-navigation library-navigation" aria-label="Library collections">
        {([{ id: "all", label: "All files", icon: "library" }, { id: "imports", label: "Imports", icon: "folder" }, { id: "materials", label: "Source materials", icon: "clip" }] as const).map(item => {
          const selected = (props.libraryCollection ?? "all") === item.id && (item.id !== "imports" || !props.libraryFolderId);
          return <div key={item.id}><button className={selected ? "active" : ""} aria-current={selected ? "page" : undefined} onClick={() => { props.onLibraryCollectionChange?.(item.id); if (item.id === "imports") props.onLibraryFolderChange?.(null); props.onClose(); }}><WorkspaceIcon name={item.icon}/>{item.label}</button>
            {item.id === "imports" && orderedFolders(props.libraryFolders ?? []).map(folder => <button key={folder.id} className={props.libraryCollection === "imports" && props.libraryFolderId === folder.id ? "active library-folder-nav" : "library-folder-nav"} style={{ paddingLeft: 25 + folder.depth * 14 }} aria-current={props.libraryCollection === "imports" && props.libraryFolderId === folder.id ? "page" : undefined} title={folder.name} onClick={() => { props.onLibraryCollectionChange?.("imports"); props.onLibraryFolderChange?.(folder.id); props.onClose(); }}><WorkspaceIcon name="folder"/><span>{folder.name}</span></button>)}</div>;
        })}
      </nav>{fold}</div>}
      <footer className="sidebar-footer"><SyncStatus/></footer>
    </aside>
  </>;
}
