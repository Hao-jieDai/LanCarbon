import { SyncStatus } from "./SyncStatus";
import { ThemeToggle } from "./ThemeSwitch";
import type { ReactNode, RefObject } from "react";
import { filterNotes } from "../shared/notes";
import { getBookForNote } from "../shared/books";
import { sortBooks } from "../shared/workspaceSorting";
import type { Book, Note, NoteFilter, Theme, WorkspaceSortOrder } from "../shared/types";
import { BookTree } from "./BookTree";
import { SearchIcon, SidebarIcon } from "./Icons";
import { RESEARCH_PAGES, type ResearchPage, type WorkspaceMode } from "../shared/research";
import { orderedFolders, type LibraryCollection, type LibraryFolder } from "../shared/library";

interface SidebarProps {
  markdownImport: ReactNode;
  batchBookAction: ReactNode;
  childPageActions?: ReactNode;
  libraryFolders?: LibraryFolder[]; libraryFolderId?: string | null; onLibraryFolderChange?(id: string | null): void;
  libraryCollection?: LibraryCollection; onLibraryCollectionChange?(value: LibraryCollection): void;
  notes: Note[]; books: Book[]; mode: WorkspaceMode; activeBookId: string | null; activePageId: string | null; activeId: string | null;
  researchPage: ResearchPage; onResearchPageChange(value: ResearchPage): void;
  query: string; filter: NoteFilter; theme: Theme; searchRef: RefObject<HTMLInputElement | null>;
  notesSort: WorkspaceSortOrder; booksSort: WorkspaceSortOrder;
  onNotesSortChange(value: WorkspaceSortOrder): void; onBooksSortChange(value: WorkspaceSortOrder): void;
  onModeChange(value: WorkspaceMode): void; onBookChange(id: string): void; onQueryChange(value: string): void; onFilterChange(value: NoteFilter): void;
  onSelectNote(id: string): void; onSelectPage(id: string): void; onNewNote(): void; onNewBook(): void; onNewPage(section: boolean): void;
  onMovePage(pageId: string, targetId: string, placement: "before" | "inside" | "after"): void; onBookSettings(): void; onExportBook(): void; onBuildBook(): void; onPublishBook(): void; onDeleteBook(): void;
  onDevices?():void; onSync?():void; onDataLocation(): void; onEnvironmentSetup(): void; onThemeChange(value: Theme): void; onClose(): void; onCollapse?(): void;
}

function shortDate(iso: string): string {
  const date = new Date(iso); const today = new Date();
  return date.toDateString() === today.toDateString() ? date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }) : date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function SortControl({ workspace, value, onChange }: { workspace: "Notes" | "Books"; value: WorkspaceSortOrder; onChange(value: WorkspaceSortOrder): void }) {
  return <label className="workspace-sort">{workspace === "Books" && <span>Sort by</span>}<select aria-label={`Sort ${workspace}`} value={value} onChange={event => onChange(event.target.value as WorkspaceSortOrder)}>
    <option value="updated">Last modified</option><option value="created">Date created</option><option value="title">Name (A–Z)</option>
  </select></label>;
}

export function Sidebar(props: SidebarProps) {
  const looseNotes = props.notes.filter(note => !getBookForNote(props.books, note.id));
  const visibleNotes = filterNotes(looseNotes, props.query, props.filter, props.notesSort);
  const visibleBooks = sortBooks(props.books, props.notes, props.booksSort);
  const activeBook = props.books.find(book => book.id === props.activeBookId) ?? null;
  return <aside className="sidebar" id="workspace-sidebar">
    <header className="brand-row"><div className="brand"><img className="brand-mark" src="./icon.png" alt="" /><strong>LanCarbon</strong></div><button className="icon-button sidebar-collapse" aria-label="Collapse sidebar" aria-controls="workspace-sidebar" aria-expanded="true" title="Collapse sidebar" onClick={props.onCollapse}><SidebarIcon /></button><button className="icon-button mobile-close" aria-label="Close notes list" onClick={props.onClose}>×</button></header>
    <nav className="workspace-tabs" aria-label="Workspace mode">
      <button className={props.mode === "notes" ? "active" : ""} aria-pressed={props.mode === "notes"} title="Switch to Notes (Ctrl+Q)" onClick={() => props.onModeChange("notes")}>Notes</button>
      <button className={props.mode === "book" ? "active" : ""} aria-label="Books" aria-pressed={props.mode === "book"} aria-keyshortcuts="Control+Q" title="Switch between Notes and Books (Ctrl+Q)" onClick={() => props.onModeChange("book")}>Books<kbd aria-hidden="true">Q</kbd></button>
      <button className={props.mode === "research" ? "active" : ""} aria-pressed={props.mode === "research"} onClick={() => props.onModeChange("research")}>Workshop</button>
      <button className={props.mode === "library" ? "active" : ""} aria-pressed={props.mode === "library"} onClick={() => props.onModeChange("library")}>Library</button>
    </nav>
    {props.mode === "notes" ? <>
      <div className="note-create-actions">
        <button className="new-note" onClick={props.onNewNote}><span aria-hidden="true">＋</span> New Note <kbd>N</kbd></button>
        {props.markdownImport}
        {props.batchBookAction}
      </div>
      <label className="search-box"><SearchIcon /><input spellCheck={false} autoCorrect="off" autoCapitalize="off" ref={props.searchRef} type="search" aria-label="Search notes" placeholder="Search notes…" autoComplete="off" value={props.query} onChange={event => props.onQueryChange(event.target.value)} /><kbd>Ctrl K</kbd></label>
      <div className="note-list-controls">
        <nav className="filter-row" aria-label="Note filter">
          <button className={`filter ${props.filter === "all" ? "active" : ""}`} aria-pressed={props.filter === "all"} onClick={() => props.onFilterChange("all")}>All</button>
          <button className={`filter ${props.filter === "pinned" ? "active" : ""}`} aria-pressed={props.filter === "pinned"} onClick={() => props.onFilterChange("pinned")}>Pinned</button>
        </nav>
        <SortControl workspace="Notes" value={props.notesSort} onChange={props.onNotesSortChange} />
      </div>
      <div className="note-list" aria-live="polite">
        {visibleNotes.length === 0 ? <div className="list-empty">{looseNotes.length ? "No matching notes" : <>No regular notes yet<br />Create your first note above</>}</div> : visibleNotes.map(note =>
          <button key={note.id} className={`note-card ${note.id === props.activeId ? "active" : ""}`} aria-labelledby={`note-card-title-${note.id}`} onClick={() => props.onSelectNote(note.id)}>
            <div className="note-card-top">
              <h3 id={`note-card-title-${note.id}`} title={note.title}>{note.title.trim() || "Untitled Note"}</h3>
              {note.pinned && <span className="pin-dot" aria-label="Pinned">◆</span>}
              <time dateTime={note.updatedAt}>{shortDate(note.updatedAt)}</time>
            </div>
            <p>{note.content.trim().slice(0, 240).replace(/\s+/g, " ") || "No content"}</p>
          </button>
        )}
      </div>
    </> : props.mode === "book" ? <>
      <SortControl workspace="Books" value={props.booksSort} onChange={props.onBooksSortChange} />
      <div className="book-picker-row"><select aria-label="Select Book" value={activeBook?.id ?? ""} onChange={event => props.onBookChange(event.target.value)}><option value="" disabled>Select Book</option>{visibleBooks.map(book => <option key={book.id} value={book.id}>{book.settings.title}</option>)}</select><button className="icon-button" aria-label="New Book" onClick={props.onNewBook}>＋</button></div>
      {activeBook ? <><div className="book-actions"><button onClick={() => props.onNewPage(true)}>＋ Section</button>
        {props.childPageActions ?? <button onClick={() => props.onNewPage(false)}>＋ Child Page</button>}
      </div><div className="book-secondary-actions"><button onClick={props.onBookSettings}>Settings</button><button onClick={props.onExportBook}>Export</button><button onClick={props.onBuildBook}>Build</button><button onClick={props.onPublishBook}>Publish</button><button className="danger-text" onClick={props.onDeleteBook}>Delete</button></div><div className="note-list"><BookTree book={activeBook} notes={props.notes} activePageId={props.activePageId} onSelect={props.onSelectPage} onMove={props.onMovePage} /></div></> : <div className="list-empty">No Books yet<br /><button className="text-button" onClick={props.onNewBook}>Create your first Book</button></div>}
    </> : props.mode === "research" ? <nav className="research-navigation" aria-label="Workshop pages">
      {RESEARCH_PAGES.map(page => <button key={page.id} className={props.researchPage === page.id ? "active" : ""} aria-current={props.researchPage === page.id ? "page" : undefined} onClick={() => props.onResearchPageChange(page.id)}>{page.label}</button>)}
    </nav> : <div className="library-sidebar"><nav className="research-navigation library-navigation" aria-label="Library collections">{([{ id: "all", label: "All files" }, { id: "imports", label: "Imports" }, { id: "materials", label: "Source materials" }] as const).map(item => <div key={item.id}><button className={(props.libraryCollection ?? "all") === item.id && (item.id !== "imports" || !props.libraryFolderId) ? "active" : ""} aria-current={(props.libraryCollection ?? "all") === item.id && (item.id !== "imports" || !props.libraryFolderId) ? "page" : undefined} onClick={() => { props.onLibraryCollectionChange?.(item.id); if (item.id === "imports") props.onLibraryFolderChange?.(null); props.onClose(); }}>{item.label}</button>{item.id === "imports" && orderedFolders(props.libraryFolders ?? []).map(folder => <button key={folder.id} className={props.libraryCollection === "imports" && props.libraryFolderId === folder.id ? "active library-folder-nav" : "library-folder-nav"} style={{ paddingLeft: 25 + folder.depth * 14 }} aria-current={props.libraryCollection === "imports" && props.libraryFolderId === folder.id ? "page" : undefined} title={folder.name} onClick={() => { props.onLibraryCollectionChange?.("imports"); props.onLibraryFolderChange?.(folder.id); props.onClose(); }}><span aria-hidden="true">▱</span> {folder.name}</button>)}</div>)}</nav></div>}
    <footer className="sidebar-footer"><div className="sidebar-utilities" role="group" aria-label="Workspace tools">
      <span id="translation-toggle-slot"/>
      <ThemeToggle theme={props.theme} onChange={props.onThemeChange}/>
      <span className="sync-control"><button title="Sync" onClick={props.onSync}>Sync</button><button title="Devices" aria-label="Devices" onClick={props.onDevices}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></span>
      <button title="Environment Setup" aria-label="Environment Setup" onClick={props.onEnvironmentSetup}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 6a5 5 0 0 0-6 6l-5 5a2 2 0 0 0 3 3l5-5a5 5 0 0 0 7-6l-3 3-3-3 3-3Z"/></svg></button>
      <button title="Data Location" aria-label="Data Location" onClick={props.onDataLocation}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7V5h7l2 2h9v12H3Z"/></svg></button>
    </div><SyncStatus/></footer>
  </aside>;
}
