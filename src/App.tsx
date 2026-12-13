import { isDocumentFormat } from "./shared/library";
import { useColorTheme } from "./components/ThemeSwitch";
import type { CitationTarget } from "./shared/grounding";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ActivityMark } from "./components/ActivityMark";
import { BookSettingsDialog, ChooseBookDialog, CreateBookDialog, DataLocationDialog, PagePropertiesDialog } from "./components/BookDialogs";
import { BookBuildPanel } from "./components/BookBuildPanel";
import { GitHubPublishingPanel } from "./components/GitHubPublishingPanel";
import { EnvironmentSetupPanel } from "./components/EnvironmentSetupPanel";
import { DeviceSync } from "./components/DeviceSync";
import { WritingChat } from "./components/WritingChat";
import { writingLocation, writingTabIds } from "./shared/writingWorkspace";
import type { EditorSession } from "./components/MarkdownEditor";
import { Editor } from "./components/Editor";
import { SidebarIcon } from "./components/Icons";
import { WorkspaceIcon } from "./components/WorkspaceIcon";
import { DesktopHeader } from "./components/DesktopHeader";
import { Sidebar } from "./components/Sidebar";
import { MarkdownNoteImport } from "./components/MarkdownNoteImport";
import { BatchAddNotesToBook } from "./components/BatchAddNotesToBook";
import { BookPageActions } from "./components/BookPageActions";
import type { ImportPlacement } from "./components/BookImportDestination";
import { AssetConflictDialog } from "./components/AssetConflictDialog";
import { ConfirmationDialog, RemovalDialog } from "./components/ConfirmationDialog";
import type { RemovalReview, AssetConflictRequest, ResourceUsage, EditorNavigation } from "./shared/assets";
import { addNotesToBook, addNoteToBook, createBook, createEmptyWorkspace, getBookForNote, isValidExportPath, movePage, removeBookLanguageHeadings, removePageFromBook, returnPageToNotes, updatePageMetadata } from "./shared/books";
import { createInitialNotes, createNote, ensureReleaseReadme, parseTags, RELEASE_README_ID, sortNotes } from "./shared/notes";
import { MANAGED_TUTORIAL_BOOK_ID } from "./shared/managedTutorial";
import { sortBooks } from "./shared/workspaceSorting";
import { ensurePhase2Guide } from "./shared/releaseGuide";
import { ensureTodoNote, TODO_NOTE_ID } from "./shared/todo";
import { ensurePhase3Guide } from "./shared/phase3Guide";
import { ensurePhase4Guide } from "./shared/phase4Guide";
import { ensurePhase5Guide } from "./shared/phase5Guide";
import type { PreviewDocument } from "./preview/mystPreview";
import type { Book, BookCheckIssue, Note, NoteFilter, OperationResult, SaveState, WorkspaceFile, WorkspaceSortOrder } from "./shared/types";
import { RESEARCH_PAGES, type ResearchPage, type WorkspaceMode } from "./shared/research";
import { ResearchWorkspace } from "./components/ResearchWorkspace";
import { TranslationWidget } from "./components/TranslationWidget";
import { LibraryWorkspace } from "./components/LibraryWorkspace";
import { addReaderTab, savedReaderTabs, validReaderId, type ReaderTab } from "./shared/readerTabs";
import type { LibraryCollection, LibraryFolder } from "./shared/library";

const DesktopPresentation = lazy(() => import("./components/DesktopPresentation"));
const PdfReader = lazy(() => import("./components/PdfReader").then(module => ({ default: module.PdfReader })));
const EpubReader = lazy(() => import("./components/EpubReader").then(module => ({ default: module.EpubReader })));
const NAVIGATION_KEY = "lancarbon-navigation-v1";
const SIDEBAR_KEY = "lancarbon-sidebar-collapsed";

function availableBatchNotes(workspace: WorkspaceFile) {
  const excluded = new Set([RELEASE_README_ID, TODO_NOTE_ID]);
  for (const book of workspace.books) {
    for (const page of Object.values(book.pages)) excluded.add(page.noteId);
  }
  return workspace.notes.filter(note => !excluded.has(note.id));
}
interface WorkspaceNavigation { writingTabs?: string[]; readerTabs?: ReaderTab[]; pdfId?: string; mode?: WorkspaceMode; noteId?: string; bookId?: string; pageId?: string; researchPage?: ResearchPage; libraryAssetId?: string; libraryCollection?: LibraryCollection; libraryFolderId?: string | null }
function navigation(): WorkspaceNavigation {
  try {
    const value = JSON.parse(localStorage.getItem(NAVIGATION_KEY) ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}

const LAST_BOOK_KEY = "lancarbon-last-book-v1";
const NOTES_SORT_KEY = "lancarbon-notes-sort-v1";
const BOOKS_SORT_KEY = "lancarbon-books-sort-v1";
function initialSort(key: string): WorkspaceSortOrder { try { const value = localStorage.getItem(key); return value === "created" || value === "title" ? value : "updated"; } catch { return "updated"; } }
function lastBookId(): string | null { try { return localStorage.getItem(LAST_BOOK_KEY); } catch { return null; } }

export function App() {
  const [workspace, setWorkspace] = useState<WorkspaceFile>(createEmptyWorkspace());
  const [mode, setMode] = useState<WorkspaceMode>(() => { const value = navigation().mode; return value && ["notes", "book", "research", "library"].includes(value) ? value : "notes"; });
  const [readerTabs,setReaderTabs]=useState<ReaderTab[]>(()=>{const value=navigation(),tabs=savedReaderTabs(value.readerTabs);return tabs.length?tabs:validReaderId(value.pdfId)?[{id:value.pdfId,name:"PDF",format:"pdf"}]:[];});
  const [writingTabs, setWritingTabs] = useState<string[]>(() => writingTabIds(navigation().writingTabs));
  const writingTabsRef = useRef(writingTabs); writingTabsRef.current = writingTabs;
  const editorSessions = useRef(new Map<string, EditorSession>());
  const [viewModes, setViewModes] = useState<Record<string, "edit" | "preview">>({});
  const tabsRef=useRef(readerTabs);tabsRef.current=readerTabs;
  const openRequests=useRef<Promise<unknown>>(Promise.resolve());
  const [pdfId, setPdfId] = useState<string | null>(() => {const value=navigation();return validReaderId(value.pdfId)?value.pdfId:null;});
  const [readerAnnotation, setReaderAnnotation] = useState<{documentId:string; id:string; requestId:string}>();
  const [readerCitation, setReaderCitation] = useState<CitationTarget>();
  const activeReader=readerTabs.find(tab=>tab.id===pdfId);
  const [researchPage, setResearchPage] = useState<ResearchPage>(() => { const value = navigation().researchPage; return value === "knowledge" ? "chat" : RESEARCH_PAGES.some(page => page.id === value) ? value! : "run"; });
  const [libraryAssetId, setLibraryAssetId] = useState<string | null>(() => navigation().libraryAssetId ?? null);
  const [libraryCollection, setLibraryCollection] = useState<LibraryCollection>(() => { const value = navigation().libraryCollection; return value && ["all", "imports", "materials"].includes(value) ? value : "all"; });
  const [libraryFolderId, setLibraryFolderId] = useState<string | null>(() => typeof navigation().libraryFolderId === "string" ? navigation().libraryFolderId! : null);
  const [libraryFolders, setLibraryFolders] = useState<LibraryFolder[]>([]);
  const [loadError, setLoadError] = useState("");
  const lastWritingMode = useRef<"notes" | "book">("notes");
  const [previewNavigation, setPreviewNavigation] = useState<{ noteId: string; anchor: string; sequence: number } | null>(null);
  const [editorNavigation, setEditorNavigation] = useState<EditorNavigation | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<NoteFilter>("all");
  const [notesSort, setNotesSort] = useState<WorkspaceSortOrder>(() => initialSort(NOTES_SORT_KEY));
  const [booksSort, setBooksSort] = useState<WorkspaceSortOrder>(() => initialSort(BOOKS_SORT_KEY));
  const batchChoices = () => ({
    notes: sortNotes(availableBatchNotes(workspace), notesSort),
    noteTitles: new Map(workspace.notes.map(note => [note.id, note.title])),
    books: sortBooks(workspace.books.filter(book => book.id !== MANAGED_TUTORIAL_BOOK_ID), workspace.notes, booksSort)
  });
  const [theme, setTheme] = useColorTheme("dark");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => { try { return localStorage.getItem(SIDEBAR_KEY) === "true"; } catch { return false; } });
  const [rightOpen, setRightOpen] = useState(false);
  const [chatOpened, setChatOpened] = useState(false);
  const [annotationTarget, setAnnotationTarget] = useState<HTMLDivElement | null>(null);
  const changeRightOpen = useCallback((open: boolean) => { setRightOpen(open); if (open) { setChatOpened(true); setSidebarCollapsed(true); document.body.classList.remove("sidebar-open"); } }, []);
  const openSidebar = useCallback(() => { setRightOpen(false); setSidebarCollapsed(false); document.body.classList.toggle("sidebar-open", window.innerWidth <= 760); }, []);
  const collapseSidebar = useCallback(() => {
    setSidebarCollapsed(true); document.body.classList.remove("sidebar-open");
    requestAnimationFrame(() => (document.querySelector<HTMLButtonElement>(".reader-sidebar-toggle") ?? document.querySelector<HTMLButtonElement>(".editor-panel:not([hidden]) .mobile-menu"))?.focus());
  }, []);
  useEffect(() => { try { localStorage.setItem(SIDEBAR_KEY, String(sidebarCollapsed)); } catch { /* optional UI preference */ } }, [sidebarCollapsed]);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [returningToNotes, setReturningToNotes] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [toast, setToast] = useState("");
  const [showBookSettings, setShowBookSettings] = useState(false);
  const [showPageProperties, setShowPageProperties] = useState(false);
  const [showCreateBook, setShowCreateBook] = useState(false);
  const [showBookChooser, setShowBookChooser] = useState(false);
  const [showDataLocation, setShowDataLocation] = useState(false);
  const [showBookBuild, setShowBookBuild] = useState(false);
  const [showGitHubPublishing, setShowGitHubPublishing] = useState(false);
  const [showDevices,setShowDevices]=useState(false);
  const [syncFeedback, setSyncFeedback] = useState<HTMLDialogElement | "done" | null>(null);
  const [syncRevision,setSyncRevision]=useState(0);
  const [showEnvironmentSetup, setShowEnvironmentSetup] = useState(false);
  const [removal, setRemoval] = useState<RemovalReview | null>(null);
  const [returnRequest, setReturnRequest] = useState<string | null>(null);
  const [assetConflict, setAssetConflict] = useState<AssetConflictRequest | null>(null);
  const [pdfExporting, setPdfExporting] = useState(false);
  const [pdfNotice, setPdfNotice] = useState("");
  const pdfBusy = useRef(false);
  const [dataLocation, setDataLocation] = useState("");
  const workspaceRef = useRef(workspace);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const searchRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((message: string) => { setToast(message); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(""), 1800); }, []);
  const persist = useCallback((next: WorkspaceFile, delay = 0) => {
    workspaceRef.current = next; setWorkspace(next); setSaveState("saving"); clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => { const result = await window.notesDesktop.saveWorkspace(workspaceRef.current); setSaveState(result.ok ? "saved" : "error"); }, delay);
  }, []);
  const saveNow = useCallback(async () => {
    clearTimeout(saveTimer.current); setSaveState("saving");
    const result = await window.notesDesktop.saveWorkspace(workspaceRef.current); setSaveState(result.ok ? "saved" : "error"); return result;
  }, []);

  useEffect(() => {
    let cancelled = false;
    void window.notesDesktop.loadWorkspace().then(result => {
      if (cancelled) return;
      if (!result.ok) { setLoadError(result.error); setSaveState("error"); setLoaded(true); return; }
      const base = result.isFirstRun
        ? { ...result.workspace, notes: [...createInitialNotes(), ...result.workspace.notes.filter(note => note.id !== "lancarbon-release-readme")] }
        : result.workspace;
      const release = ensureReleaseReadme(base.notes);
      const released = release.changed ? { ...base, notes: release.notes } : base;
      const guide = ensurePhase2Guide(released);
      const phase3 = ensurePhase3Guide(guide.workspace);
      const phase4 = ensurePhase4Guide(phase3.workspace);
      const phase5 = ensurePhase5Guide(phase4.workspace);
      const languageHeadings = removeBookLanguageHeadings(phase5.workspace);
      const todo = ensureTodoNote(languageHeadings.workspace.notes);
      const next = todo.changed ? { ...languageHeadings.workspace, notes: todo.notes } : languageHeadings.workspace;
      workspaceRef.current = next; setWorkspace(next);
      const preferredNotes = result.isFirstRun ? languageHeadings.workspace.notes : base.notes;
      const loose = preferredNotes.filter(note => !getBookForNote(next.books, note.id));
      const preferred = navigation();
      setActiveId(loose.find(note => note.id === preferred.noteId)?.id ?? sortNotes(loose, initialSort(NOTES_SORT_KEY))[0]?.id ?? null);
      const preferredBook = next.books.find(book => book.id === preferred.bookId) ?? next.books.find(book => book.id === lastBookId()) ?? next.books[0];
      setActiveBookId(preferredBook?.id ?? null);
      setActivePageId(preferredBook && preferred.pageId && preferredBook.pages[preferred.pageId] ? preferred.pageId : preferredBook?.homePageId ?? null);
      setLoaded(true);
      if (result.isFirstRun || result.migrated || release.changed || guide.changed || phase3.changed || phase4.changed || phase5.changed || languageHeadings.changed || todo.changed) persist(next);
    });
    void window.notesDesktop.getDataLocation().then(result => { if (!cancelled && result.ok) setDataLocation(result.path); });
    return () => { cancelled = true; clearTimeout(saveTimer.current); clearTimeout(toastTimer.current); };
  }, [persist, showToast]);

  useEffect(() => window.notesDesktop.onRemovalReview?.(setRemoval), []);
  useEffect(() => window.notesDesktop.onAssetConflict?.(setAssetConflict), []);
  useEffect(() => { try { localStorage.setItem(NOTES_SORT_KEY, notesSort); localStorage.setItem(BOOKS_SORT_KEY, booksSort); } catch { /* optional preferences */ } }, [notesSort, booksSort]);
  useEffect(() => {
    if (!loaded || !activeBookId) return;
    try { localStorage.setItem(LAST_BOOK_KEY, activeBookId); } catch { /* optional preference */ }
  }, [loaded, activeBookId]);
  useEffect(() => {
    if (!loaded || loadError) return;
    if (mode === "notes" || mode === "book") lastWritingMode.current = mode;
    try { localStorage.setItem(NAVIGATION_KEY, JSON.stringify({ mode, noteId: activeId, bookId: activeBookId, pageId: activePageId, researchPage, libraryAssetId, libraryCollection, libraryFolderId, readerTabs, writingTabs, ...(pdfId ? { pdfId } : {}) })); } catch { /* optional UI state */ }
  }, [loaded, loadError, mode, activeId, activeBookId, activePageId, researchPage, libraryAssetId, libraryCollection, libraryFolderId, pdfId, readerTabs, writingTabs]);

  useEffect(() => {
    if (syncFeedback !== "done") return;
    const timer = setTimeout(() => setSyncFeedback(null), 1800);
    return () => clearTimeout(timer);
  }, [syncFeedback]);
  useEffect(() => {
    const api=window.notesDesktop.deviceSync;
    if(!api || !loaded || loadError) return;
    let barrier:HTMLDialogElement|undefined;
    let savedForSync=false;
    const unsubscribe=api.onPrepare(async id=>{
      try {
        if(document.querySelector(".app-shell[inert]")) throw Error("Wait for the current save to finish.");
        if(barrier || document.querySelector('[role="dialog"]:not(.device-sync-panel), dialog[open]')) throw Error("Close the open dialog before syncing.");
        barrier=document.createElement("dialog");barrier.className="sync-progress";
        barrier.setAttribute("aria-label", "Syncing devices");
        document.body.append(barrier);barrier.showModal();
        setSyncFeedback(barrier);
        barrier.addEventListener("cancel",e=>e.preventDefault());
        barrier.addEventListener("keydown",e=>e.stopPropagation());
        const saved=await saveNow();if(!saved.ok)throw Error(saved.error);savedForSync=true;api.ready(id);
      } catch(e){api.ready(id,e instanceof Error?e.message:String(e));}
    });
    const finish=api.onFinish(async receiptSaved=>{
      if(!barrier)return;
      if(!savedForSync){barrier.remove();barrier=undefined;setSyncFeedback(null);return;}
      savedForSync=false;
      let completed = false;
      try {
        const result=await window.notesDesktop.loadWorkspace();
        if(!result.ok){setLoadError(result.error);return;}
        const next=result.workspace;
        clearTimeout(saveTimer.current);workspaceRef.current=next;setWorkspace(next);setSaveState("saved");setSyncRevision(n=>n+1);
        completed = receiptSaved;
        const status=await api.action("status");if(status.ok){const message=status.status.lastSyncMessage??status.status.message;if(message)showToast(message); }
      } finally{
        barrier?.remove();barrier=undefined;
        setSyncFeedback(completed ? "done" : null);
      }
    });
    return ()=>{unsubscribe();finish();barrier?.remove();if(barrier)setSyncFeedback(null);};
  },[loaded,loadError,saveNow,showToast]);
  async function syncNow(){
    const api=window.notesDesktop.deviceSync;if(!api)return;
    const state=await api.action("status");
    if(!state.ok || Number(state.status.connected) + Number(!!state.status.tablet?.connected) !== 1){setShowDevices(true);return;}
    const res=await api.action("sync");if(!res.ok){showToast(res.error);setShowDevices(true);}
  }
  const activeBook = useMemo(() => workspace.books.find(book => book.id === activeBookId) ?? null, [workspace.books, activeBookId]);
  const activePage = activeBook && activePageId ? activeBook.pages[activePageId] ?? null : null;
  const activeNoteId = mode === "book" ? activePage?.noteId ?? null : activeId;
  const activeNote = useMemo(() => workspace.notes.find(note => note.id === activeNoteId) ?? null, [workspace.notes, activeNoteId]);
  const viewMode = viewModes[activeNoteId ?? ""] ?? "edit";
  const setViewMode = (value: "edit" | "preview") => setViewModes(previous => ({ ...previous, [activeNoteId ?? ""]: value }));
  const writingActive = !activeReader && (mode === "notes" || mode === "book") && !!activeNote;
  const showRight = rightOpen && ((!!activeReader && activeReader.format !== "pptx") || writingActive);
  const lastChatContext = useRef<{ note: Note; inBook: boolean } | null>(null);
  if (writingActive && activeNote) lastChatContext.current = { note: activeNote, inBook: mode === "book" };
  const chatContext = lastChatContext.current;
  const sessionFor = (id: string) => { let session = editorSessions.current.get(id); if (!session) { session = {}; editorSessions.current.set(id, session); } return session; };
  useEffect(() => {
    if (!loaded || loadError) return;
    setWritingTabs(previous => {
      const next = writingTabIds(previous, workspace);
      if (writingActive && activeNote && !next.includes(activeNote.id)) next.push(activeNote.id);
      return JSON.stringify(previous) === JSON.stringify(next) ? previous : next;
    });
  }, [loaded, loadError, workspace.notes, workspace.books, writingActive, activeNoteId]);
  useEffect(() => { for (const id of editorSessions.current.keys()) if (!writingTabs.includes(id) && id !== activeNoteId) editorSessions.current.delete(id); }, [writingTabs, activeNoteId]);
  const activateWriting = (id: string) => {
    const target = writingLocation(workspaceRef.current, id); if (!target) return;
    setPdfId(null); setPreviewNavigation(null); setEditorNavigation(null);
    if (target.book && target.page) { setMode("book"); setActiveBookId(target.book.id); setActivePageId(target.page.id); }
    else { setMode("notes"); setActiveId(id); }
  };
  const selectWriting = async (id: string) => { const saved = await saveNow(); if (!saved.ok) { showToast(saved.error); return; } activateWriting(id); };
  function openImportedNotes(next: WorkspaceFile, ids: string[]) {
    workspaceRef.current = next;
    setWorkspace(next);
    setSaveState("saved");
    setViewModes(previous => {
      const modes = { ...previous };
      for (const id of ids) modes[id] = "preview";
      return modes;
    });
    setQuery("");
    setFilter("all");
    activateWriting(ids[0]);
    document.body.classList.remove("sidebar-open");
  }
  const closeWriting = async (id: string) => {
    const saved = await saveNow(); if (!saved.ok) { showToast(saved.error); return; }
    const previous = writingTabsRef.current, next = previous.filter(value => value !== id);
    if (writingActive && activeNoteId === id) { const target = next[Math.min(previous.indexOf(id), next.length - 1)]; if (target) activateWriting(target); else { setMode("notes"); setActiveId(null); } }
    writingTabsRef.current = next; setWritingTabs(next);
  };
  const previewDocuments = useMemo<PreviewDocument[]>(() => {
    if (mode !== "book" || !activeBook) return activeNote ? [{ id: activeNote.id, title: activeNote.title, content: activeNote.content }] : [];
    const notesById = new Map(workspace.notes.map(note => [note.id, note]));
    return Object.values(activeBook.pages).flatMap(page => {
      const note = notesById.get(page.noteId);
      return note && page.sourceType === "markdown" ? [{ id: note.id, title: note.title, content: note.content, path: page.exportPath, label: page.metadata.label, bibliography:activeBook.settings.bibliography?.flatMap(source=>source.entries) }] : [];
    });
  }, [mode, activeBook, activeNote, workspace.notes]);
  const navigatePreview = (noteId: string, anchor: string) => {
    const page = activeBook && Object.values(activeBook.pages).find(item => item.noteId === noteId);
    if (mode !== "book" || !page) return;
    setActivePageId(page.id); setViewModes(previous => ({ ...previous, [noteId]: "preview" })); setPreviewNavigation({ noteId, anchor, sequence: Date.now() });
  };

  const addOrdinaryNote = useCallback(() => {
    const note = createNote(); const next = { ...workspaceRef.current, notes: [...workspaceRef.current.notes, note] };
    setMode("notes"); setActiveId(note.id); setQuery(""); setFilter("all"); persist(next); showToast("New note created");
    requestAnimationFrame(() => (document.querySelector(".title-input") as HTMLInputElement | null)?.select());
  }, [persist, showToast]);

  const addBookPage = useCallback((section: boolean) => {
    const current = workspaceRef.current; const book = current.books.find(item => item.id === activeBookId); if (!book) return;
    const note = createNote({ title: section ? "New Section" : "Untitled Page", content: section ? "# New Section\n" : "" });
    const updated = addNoteToBook(book, note, { parentPageId: section ? undefined : activePageId ?? book.homePageId, section });
    const page = Object.values(updated.pages).find(item => item.noteId === note.id)!;
    persist({ ...current, notes: [...current.notes, note], books: current.books.map(item => item.id === book.id ? updated : item) });
    setActivePageId(page.id); showToast(section ? "Section created" : "Child page created");
  }, [activeBookId, activePageId, persist, showToast]);

  const switchMode = useCallback((value: WorkspaceMode) => {
    const current = workspaceRef.current;
    setPdfId(null); setMode(value);
    if (value === "notes") {
      const loose = current.notes.filter(note => !getBookForNote(current.books, note.id));
      setActiveId(loose.some(note => note.id === activeId) ? activeId : sortNotes(loose, notesSort)[0]?.id ?? null);
    } else if (value === "book") {
      const book = current.books.find(item => item.id === activeBookId) ?? current.books[0];
      setActiveBookId(book?.id ?? null);
      setActivePageId(book && activePageId && book.pages[activePageId] ? activePageId : book?.homePageId ?? null);
    }
  }, [activeId, activeBookId, activePageId, notesSort]);

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (document.querySelector(".app-shell[inert]")) return;
      if (event.defaultPrevented || event.isComposing || document.querySelector(".batch-book-dialog[open]") || (event.target instanceof Element && event.target.closest(".insert-dialog"))) return;
      const mod = event.ctrlKey || event.metaKey;
      if (document.querySelector(".document-reader") && !(event.ctrlKey && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "q")) return;
      if (event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "q") {
        event.preventDefault();
        if (!event.repeat && !document.querySelector(".modal-backdrop, dialog[open]")) switchMode(mode === "notes" ? "book" : mode === "book" ? "notes" : lastWritingMode.current);
      }
      if (mod && event.key.toLowerCase() === "k") { event.preventDefault(); if (!document.querySelector("dialog[open], .modal-backdrop")) { if (mode === "notes") { openSidebar(); searchRef.current?.focus(); requestAnimationFrame(() => searchRef.current?.focus()); } else if (mode === "book") { document.querySelector<HTMLButtonElement>('.book-rail [aria-label="Find a page"]')?.click(); } } }
      if (mod && event.key.toLowerCase() === "n" && (mode === "notes" || mode === "book")) { event.preventDefault(); mode === "book" ? addBookPage(false) : addOrdinaryNote(); }
      if (mod && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "e" && (mode === "notes" || mode === "book") && activeNoteId && !document.querySelector("dialog[open]")) {
        event.preventDefault();
        const next = viewMode === "edit" ? "preview" : "edit";
        setViewMode(next);
        if (next === "edit") requestAnimationFrame(() => document.querySelector<HTMLElement>(".markdown-workspace:not([hidden]) .cm-content")?.focus());
      }
      if (event.key === "Escape") { document.body.classList.remove("sidebar-open"); searchRef.current?.blur(); setShowBookSettings(false); setShowPageProperties(false); setShowCreateBook(false); setShowBookChooser(false); setShowDataLocation(false); setShowBookBuild(false); setShowGitHubPublishing(false); setShowEnvironmentSetup(false); }
    };
    document.addEventListener("keydown", shortcut); return () => document.removeEventListener("keydown", shortcut);
  }, [activeNoteId, addBookPage, addOrdinaryNote, mode, viewMode, switchMode, openSidebar]);

  const createNewBook = (title: string) => {
    const { book, homeNote } = createBook(title); const current = workspaceRef.current;
    persist({ ...current, notes: [...current.notes, homeNote], books: [...current.books, book] });
    setShowCreateBook(false); setMode("book"); setActiveBookId(book.id); setActivePageId(book.homePageId); showToast("Book created");
  };

  const switchBook = (bookId: string) => { setPdfId(null); const book = workspace.books.find(item => item.id === bookId); setActiveBookId(bookId); setActivePageId(book?.homePageId ?? null); };
  const updateActive = (patch: Partial<Pick<Note, "title" | "content" | "tags">>) => {
    const next = { ...workspaceRef.current, notes: workspaceRef.current.notes.map(note => note.id === activeNoteId ? { ...note, ...patch, ...(patch.tags ? { tags: parseTags(patch.tags.join(",")) } : {}), updatedAt: new Date().toISOString() } : note) };
    persist(next, 260);
  };
  const togglePin = () => { if (!activeNote) return; const pinned = !activeNote.pinned; persist({ ...workspaceRef.current, notes: workspaceRef.current.notes.map(note => note.id === activeNote.id ? { ...note, pinned, updatedAt: new Date().toISOString() } : note) }); showToast(pinned ? "Note pinned" : "Note unpinned"); };

  const joinActiveNoteToBook = (bookId: string) => {
    if (!activeNote || getBookForNote(workspace.books, activeNote.id) || !workspace.books.length) return;
    const book = workspace.books.find(item => item.id === bookId); if (!book) return;
    const updated = addNoteToBook(book, activeNote); const page = Object.values(updated.pages).find(item => item.noteId === activeNote.id)!;
    persist({ ...workspaceRef.current, books: workspaceRef.current.books.map(item => item.id === book.id ? updated : item) });
    setShowBookChooser(false); setMode("book"); setActiveBookId(book.id); setActivePageId(page.id); showToast("Note added to Book");
  };

  const addActiveToBook = () => {
    if (!activeNote || getBookForNote(workspace.books, activeNote.id) || !workspace.books.length) return;
    if (workspace.books.length === 1) joinActiveNoteToBook(workspace.books[0].id); else setShowBookChooser(true);
  };

  async function joinSelectedNotesToBook(bookId: string, noteIds: string[], parentPageId?: string, placement?: ImportPlacement): Promise<OperationResult> {
    try {
      const saved = await saveNow();
      if (!saved.ok) return saved;
      const current = workspaceRef.current;
      const target = current.books.find(book => book.id === bookId && book.id !== MANAGED_TUTORIAL_BOOK_ID);
      if (!target) return { ok: false, error: "Choose an available personal Book." };
      const available = new Map(availableBatchNotes(current).map(note => [note.id, note]));
      if (!noteIds.length) return { ok: false, error: "Select at least one Note." };
      const selected = noteIds.map(id => {
        const note = available.get(id);
        if (!note) throw Error("A selected Note is no longer available. Review the selection and try again.");
        return note;
      });
      const updated = addNotesToBook(target, selected, parentPageId, placement ? {
        allowAnyParent: true, placement, noteTitles: new Map(current.notes.map(note => [note.id, note.title]))
      } : undefined);
      const next = { ...current, books: current.books.map(book => book.id === target.id ? updated : book) };
      setSaveState("saving");
      const result = await window.notesDesktop.saveWorkspace(next);
      if (!result.ok) { setSaveState("error"); return result; }
      workspaceRef.current = next;
      setWorkspace(next);
      setSaveState("saved");
      activateWriting(selected[0].id);
      return result;
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Could not add the selected Notes to the Book." };
    }
  }

  const returnActiveToNotes = async () => {
    if (returningToNotes || !activeBook || !activePage || activePage.id === activeBook.homePageId || activeBook.id === MANAGED_TUTORIAL_BOOK_ID) return;
    setReturningToNotes(true);
    try {
      const draft = await saveNow();
      if (!draft.ok) throw new Error(draft.error);
      const current = workspaceRef.current;
      const book = current.books.find(item => item.id === activeBook.id);
      if (!book || book.pages[activePage.id]?.noteId !== activePage.noteId) throw new Error("This page is no longer in the selected Book.");
      const updated = returnPageToNotes(book, activePage.id);
      const next = { ...current, books: current.books.map(item => item.id === book.id ? updated : item) };
      setSaveState("saving");
      const saved = await window.notesDesktop.saveWorkspace(next);
      if (!saved.ok) throw new Error(saved.error);
      workspaceRef.current = next;
      setWorkspace(next);
      setSaveState("saved");
      setQuery("");
      setFilter("all");
      setActivePageId(null);
      activateWriting(activePage.noteId);
      showToast("Returned to Notes");
    } catch (error) {
      setSaveState("error");
      showToast(error instanceof Error ? error.message : "Could not return this page to Notes.");
    } finally {
      setReturningToNotes(false);
    }
  };

  const deleteActive = () => {
    if (!activeNote) return;
    if (mode === "book" && activeBook && activePage) {
      if (activePage.id === activeBook.homePageId) { showToast("The Book home page cannot be deleted"); return; }
      const result = removePageFromBook(activeBook, activePage.id);
      persist({ ...workspaceRef.current, notes: workspaceRef.current.notes.filter(note => !result.removedNoteIds.includes(note.id)), books: workspaceRef.current.books.map(book => book.id === activeBook.id ? result.book : book) });
      setActivePageId(activeBook.homePageId); showToast("Page permanently deleted"); return;
    }
    const notes = workspaceRef.current.notes.filter(note => note.id !== activeNote.id); const loose = notes.filter(note => !getBookForNote(workspaceRef.current.books, note.id));
    persist({ ...workspaceRef.current, notes }); setActiveId(sortNotes(loose, notesSort)[0]?.id ?? null); showToast("Note deleted");
  };

  const deleteBook = () => {
    if (!activeBook) return;
    const deletedNoteIds = new Set(Object.values(activeBook.pages).map(page => page.noteId));
    const books = workspaceRef.current.books.filter(book => book.id !== activeBook.id);
    const notes = workspaceRef.current.notes.filter(note => !deletedNoteIds.has(note.id));
    const loose = notes.filter(note => !getBookForNote(books, note.id));
    persist({ ...workspaceRef.current, notes, books });
    setMode("notes"); setActiveBookId(books[0]?.id ?? null); setActivePageId(null); setActiveId(sortNotes(loose, notesSort)[0]?.id ?? null); showToast("Book and all of its pages deleted");
  };

  const exportBook = async () => {
    if (!activeBook) return; const saved = await saveNow(); if (!saved.ok) { showToast(saved.error); return; }
    const result = await window.notesDesktop.exportBook(activeBook.id); if (result.ok) showToast(`Exported to ${result.destination}`); else if (!result.canceled) showToast(result.error);
  };

  const exportPdf = async () => {
    if (!activeNote || pdfBusy.current) return;
    const noteId = activeNote.id;
    pdfBusy.current = true; setPdfExporting(true); setPdfNotice("");
    try {
      const saved = await saveNow(); if (!saved.ok) throw new Error(saved.error);
      const result = await window.notesDesktop.exportPdf(noteId);
      if (result.ok) { setPdfNotice(`PDF exported to ${result.destination}${result.warnings.length ? ` · ${result.warnings.length} notice(s): ${result.warnings.slice(0, 3).join(" · ")}${result.warnings.length > 3 ? " · See Preview for further notices." : ""}` : ""}`); }
      else if (!result.canceled) setPdfNotice(result.error);
    } catch (error) { setPdfNotice(error instanceof Error ? error.message : "Failed to export PDF"); }
    finally { pdfBusy.current = false; setPdfExporting(false); }
  };

  const checkAndBuildBook = async () => {
    if (!activeBook) return; const saved = await saveNow(); if (!saved.ok) { showToast(saved.error); return; }
    setShowBookBuild(true);
  };

  const openPublishBook = async () => {
    if (!activeBook) return; const saved = await saveNow(); if (!saved.ok) { showToast(saved.error); return; }
    setShowGitHubPublishing(true);
  };

  const navigateBuildIssue = (item: BookCheckIssue) => {
    if (!item.pageId || !activeBook?.pages[item.pageId]) return;
    setActivePageId(item.pageId); setShowBookBuild(false); setViewMode("edit");
    showToast(item.line ? `Opened ${item.pageTitle ?? "page"}, line ${item.line}` : `Opened ${item.pageTitle ?? "page"}`);
  };

  const changeDataLocation = async () => {
    const saved = await saveNow();
    if (!saved.ok) { showToast(saved.error); return; }
    const result = await window.notesDesktop.changeDataLocation();
    if (result.ok) { setDataLocation(result.path); setShowDataLocation(false); showToast(`Data moved to ${result.path}`); }
    else if (!result.canceled) showToast(result.error);
  };

  const annotationReaderProps = {
    panelTarget: annotationTarget, rightOpen: showRight, onRightOpen: changeRightOpen,
    annotationId: readerAnnotation?.documentId === activeReader?.id ? readerAnnotation?.id : undefined,
    beforeExport: async () => { const result = await saveNow(); if (!result.ok) throw Error(result.error); },
    onNoteExported: (next: WorkspaceFile, noteId: string) => { clearTimeout(saveTimer.current); workspaceRef.current = next; setWorkspace(next); setSaveState("saved"); setPdfId(null); setActiveId(noteId); setMode("notes"); setViewModes(previous => ({ ...previous, [noteId]: "preview" })); }
  };
  const openDataLocation = async () => {
    const result = await window.notesDesktop.openDataLocation();
    if (!result.ok) showToast(result.error);
  };
  useEffect(() => {
    const open=(event:Event)=>{const detail=(event as CustomEvent<{id:string; citation?:CitationTarget; annotationId?:string}>).detail, id=detail?.id;if(!validReaderId(id))return;
      openRequests.current=openRequests.current.catch(()=>undefined).then(async()=>{const saved=await saveNow();if(!saved.ok)throw Error(saved.error);const result=await window.notesDesktop.library!.list();if(!result.ok)throw Error(result.error);const entry=result.entries.find(entry=>entry.id===id||entry.assetId===id);if(!entry||!isDocumentFormat(entry.format))throw Error("This document is no longer available.");if(entry.missing||entry.syncError)throw Error(entry.syncError??"This file is missing.");const tab:ReaderTab={id:entry.documentId??entry.id,name:entry.name,format:entry.format};const next=addReaderTab(tabsRef.current,tab);tabsRef.current=next;setReaderTabs(next);setReaderCitation(detail.citation);setReaderAnnotation(detail.annotationId ? {documentId:tab.id,id:detail.annotationId,requestId:crypto.randomUUID()} : undefined);setPdfId(tab.id);setAssetConflict(null);}).catch(error=>showToast(error.message));
    };window.addEventListener("lancarbon:open-pdf",open);return()=>window.removeEventListener("lancarbon:open-pdf",open);
  },[saveNow,showToast]);
  useEffect(()=>{
    if(!loaded||!window.notesDesktop.library)return;let live=true;
    const refresh=()=>{void window.notesDesktop.library!.list().then(result=>{if(!live||!result.ok)return;setPdfId(previous=>previous && !result.entries.some(entry=>entry.id===previous||entry.assetId===previous)?null:result.entries.find(entry=>entry.assetId===previous)?.id??previous);setReaderTabs(previous=>{const next=savedReaderTabs(previous.filter(tab=>result.entries.some(entry=>entry.id===tab.id||entry.assetId===tab.id)).map(tab=>{const entry=result.entries.find(entry=>entry.id===tab.id||entry.assetId===tab.id);return entry?{id:entry.documentId??entry.id,name:entry.name,format:entry.format}:tab;}));tabsRef.current=next;return JSON.stringify(previous)===JSON.stringify(next)?previous:next;});}).catch(()=>undefined);};refresh();const unsubscribe=window.notesDesktop.library.onChanged?.(refresh);return()=>{live=false;unsubscribe?.();};
  },[loaded,dataLocation]);
  useEffect(()=>{const reveal=()=>document.querySelector<HTMLElement>('.reader-tabs-scroll [role="tab"][aria-selected="true"]')?.scrollIntoView?.({block:"nearest",inline:"nearest"});reveal();window.addEventListener("resize",reveal);return()=>window.removeEventListener("resize",reveal);},[pdfId,readerTabs,writingTabs,activeNoteId,mode]);
  const closeReaderTab=(id:string)=>{const previous=tabsRef.current,index=previous.findIndex(tab=>tab.id===id),next=previous.filter(tab=>tab.id!==id);tabsRef.current=next;setReaderTabs(next);if(pdfId===id)setPdfId(next[Math.min(index,next.length-1)]?.id??null);};
  const navigateResource = async (usage: ResourceUsage) => {
    const saved = await saveNow();
    if (!saved.ok) { showToast(saved.error); return; }
    const current = workspaceRef.current;
    const book = usage.bookId ? current.books.find(book => book.id === usage.bookId) : undefined;
    const page = book && (usage.noteId ? Object.values(book.pages).find(page => page.noteId === usage.noteId) : book.pages[book.homePageId]);
    const noteId = page?.noteId ?? usage.noteId;
    if (!noteId || !current.notes.some(note => note.id === noteId) || (usage.bookId && !page)) { showToast("This reference is no longer available"); return; }
    if (book && page) { setMode("book"); setActiveBookId(book.id); setActivePageId(page.id); }
    else { setMode("notes"); setActiveId(noteId); }
    setPdfId(null); setViewModes(previous => ({ ...previous, [noteId]: "edit" })); setPreviewNavigation(null);
    if (usage.kind === "settings") setShowBookSettings(true);
    else setEditorNavigation({ noteId, line: usage.line || 1, sequence: Date.now(), bibliography: usage.kind === "bibliography" });
  };

  const savePageProperties = (value: { exportPath: string; showInToc: boolean; metadata: typeof activePage extends infer _T ? NonNullable<typeof activePage>["metadata"] : never }) => {
    if (!activeBook || !activePage) return;
    if (value.exportPath && !isValidExportPath(value.exportPath, activePage.sourceType)) { showToast("Invalid export path. Use a safe relative .md path."); return; }
    if (Object.values(activeBook.pages).some(page => page.id !== activePage.id && page.exportPath.toLocaleLowerCase("en-US") === value.exportPath.toLocaleLowerCase("en-US"))) { showToast("Another page already uses this export path"); return; }
    const updated = updatePageMetadata(activeBook, activePage.id, value);
    persist({ ...workspaceRef.current, books: workspaceRef.current.books.map(book => book.id === activeBook.id ? updated : book) }); setShowPageProperties(false); showToast("Page properties saved");
  };

  if (!loaded) return <div className="loading-screen" role="status">Loading notes…</div>;
  if (loadError) return <div className="loading-screen"><section className="foundation-card" role="alert"><h1>Workspace unavailable</h1><p>{loadError}</p><p>Your workspace is protected. Close LanCarbon and choose a compatible version or recover your backup.</p></section></div>;
  return <>
    {showDevices && <DeviceSync onClose={()=>setShowDevices(false)}/>}
    {syncFeedback && syncFeedback !== "done" && createPortal(
      <div role="status"><ActivityMark kind="sync" size={22}/>Syncing devices…</div>, syncFeedback)}
    <DesktopHeader inert={returningToNotes} mode={mode} theme={theme} onModeChange={next => { switchMode(next); if (window.innerWidth > 760) openSidebar(); }}
      syncActivity={syncFeedback === "done" ? "done" : syncFeedback ? "sync" : undefined}
      onDevices={() => setShowDevices(true)} onSync={() => void syncNow()} onEnvironmentSetup={() => setShowEnvironmentSetup(true)} onDataLocation={() => setShowDataLocation(true)}
      onThemeChange={value => { setTheme(value); showToast(value === "light" ? "Switched to light theme" : "Switched to dark theme"); }}/>
    <main className={`app-shell desktop-workspaces mode-${mode}${readerTabs.length || writingTabs.length ? " has-reader-tabs" : ""}${activeReader ? " reader-active" : ""}${sidebarCollapsed ? " sidebar-collapsed" : ""}${showRight ? " right-sidebar-open" : ""}`} inert={returningToNotes} aria-label="LanCarbon application">
      <Sidebar collapsed={sidebarCollapsed} onOpen={openSidebar} batchBookAction={<BatchAddNotesToBook getChoices={batchChoices} onAdd={joinSelectedNotesToBook} onAdded={count => showToast(count === 1 ? "1 Note added to Book" : `${count} Notes added to Book`)}/>}
        childPageActions={activeBook && activeBook.id !== MANAGED_TUTORIAL_BOOK_ID ? rail => <BookPageActions rail={rail} key={activeBook.id}
          book={activeBook} pageId={activePageId} newPage={() => addBookPage(false)} getChoices={batchChoices}
          onAdd={joinSelectedNotesToBook} onAdded={count => showToast(`${count} ${count === 1 ? "Note" : "Notes"} added to Book`)}
          flush={saveNow} onImported={openImportedNotes} notify={showToast} /> : undefined}
        markdownImport={<MarkdownNoteImport flush={saveNow} onImported={openImportedNotes} notify={showToast}/>} onCollapse={collapseSidebar} libraryFolders={libraryFolders} libraryFolderId={libraryFolderId} onLibraryFolderChange={setLibraryFolderId} libraryCollection={libraryCollection} onLibraryCollectionChange={setLibraryCollection} researchPage={researchPage} onResearchPageChange={setResearchPage} notesSort={notesSort} booksSort={booksSort} onNotesSortChange={setNotesSort} onBooksSortChange={setBooksSort} notes={workspace.notes} books={workspace.books} mode={mode} activeBookId={activeBookId} activePageId={activePageId} activeId={activeId} query={query} filter={filter} searchRef={searchRef} onBookChange={switchBook} onQueryChange={setQuery} onFilterChange={setFilter} onSelectNote={id => { setPdfId(null); setActiveId(id); document.body.classList.remove("sidebar-open"); }} onSelectPage={id => { setPdfId(null); setActivePageId(id); document.body.classList.remove("sidebar-open"); }} onNewNote={addOrdinaryNote} onNewBook={() => setShowCreateBook(true)} onNewPage={addBookPage} onMovePage={(pageId, targetId, placement) => { if (!activeBook) return; const updated = movePage(activeBook, pageId, targetId, placement); persist({ ...workspaceRef.current, books: workspaceRef.current.books.map(book => book.id === activeBook.id ? updated : book) }); }} onClose={() => document.body.classList.remove("sidebar-open")} />
      {(mode === "notes" || mode === "book") && <Editor isBookWorkspace={mode === "book"}
        bookActions={mode === "book" && activeBook ? {
          build: () => void checkAndBuildBook(), publish: () => void openPublishBook(),
          settings: () => setShowBookSettings(true), exportSource: () => void exportBook(), deleteBook
        } : undefined}
        pageLocation={mode === "book" && activePage && activeBook ? (activePage.id === activeBook.homePageId ? "Home" : activeBook.rootPageIds.includes(activePage.id) ? "Section" : "Child page") : undefined}
        session={activeNoteId ? sessionFor(activeNoteId) : undefined} rightOpen={showRight} onToggleChat={() => changeRightOpen(!showRight)} navigation={editorNavigation?.noteId === activeNoteId ? editorNavigation : null} onNavigated={() => setEditorNavigation(null)} onExportPdf={() => void exportPdf()} pdfExporting={pdfExporting} pdfNotice={pdfNotice} onDismissPdfNotice={() => setPdfNotice("")} bibliographyBook={mode === "book" ? activeBook ?? undefined : undefined} onBibliographyBookChange={updated => persist({...workspaceRef.current,books:workspaceRef.current.books.map(book=>book.id===updated.id?updated:book)})} onResourcesChanged={next => { clearTimeout(saveTimer.current); workspaceRef.current = next; setWorkspace(next); setSaveState("saved"); }} resourceBooks={workspace.books} beforeResourceChange={async () => { const result = await saveNow(); if (!result.ok) throw new Error(result.error); }} resourceNotes={workspace.notes} key={`${mode}:${activeNoteId ?? "empty"}`} previewDocuments={previewDocuments} previewNavigation={previewNavigation} onPreviewNavigate={navigatePreview} onPreviewNavigated={() => setPreviewNavigation(null)} note={activeNote} saveState={saveState} theme={theme} viewMode={viewMode} onViewModeChange={setViewMode} booksAvailable={workspace.books.length > 0} onChange={updateActive} onNew={mode === "book" ? () => setShowCreateBook(true) : addOrdinaryNote} onPin={togglePin} onDelete={deleteActive} onAddToBook={mode === "notes" ? addActiveToBook : undefined} onReturnToNotes={mode === "book" && activeBook && activePage && activeBook.id !== MANAGED_TUTORIAL_BOOK_ID && activePage.id !== activeBook.homePageId ? () => setReturnRequest(activePage.id) : undefined} onPageProperties={mode === "book" && activePage ? () => setShowPageProperties(true) : undefined} onOpenSidebar={openSidebar} />}
      <ResearchWorkspace onNoteExported={(next, noteId) => { clearTimeout(saveTimer.current); workspaceRef.current = next; setWorkspace(next); setSaveState("saved"); setPdfId(null); setActiveId(noteId); setMode("notes"); setViewModes(previous => ({ ...previous, [noteId]: "preview" })); }} beforeChange={async()=>{const result=await saveNow();if(!result.ok)throw Error(result.error);}} onCitationOpen={target=>{if(target.source.kind==="file"){window.dispatchEvent(new CustomEvent("lancarbon:open-pdf",{detail:{id:target.source.entityId,citation:target}}));}else{const location=target.source.locations[0];void navigateResource({id:target.source.entityId,noteId:location.noteId??target.source.entityId,bookId:location.bookId,title:target.source.title,location:location.label,line:target.anchor.line??1});}}} key={`research:${dataLocation}`} visible={mode === "research"} page={researchPage} onPageChange={setResearchPage} onOpenSidebar={openSidebar} />
      {mode === "library" && <LibraryWorkspace beforeChange={async () => { const result = await saveNow(); if (!result.ok) throw Error(result.error); }} onResourcesChanged={next => { clearTimeout(saveTimer.current); workspaceRef.current = next; setWorkspace(next); setSaveState("saved"); }} folderId={libraryFolderId} onFolderChange={setLibraryFolderId} onFoldersChange={setLibraryFolders} collection={libraryCollection} onCollectionChange={setLibraryCollection} onNavigate={usage => void navigateResource(usage)} key={dataLocation+syncRevision} notes={workspace.notes} books={workspace.books} selectedId={libraryAssetId} onSelect={setLibraryAssetId} onOpenSidebar={openSidebar} />}
      {!!(readerTabs.length || writingTabs.length)&&<div className="reader-tab-bar" data-translation-exclude><button className="icon-button reader-sidebar-toggle" title="Show sidebar" aria-label="Open workspace list" onClick={openSidebar}><SidebarIcon/></button><div className="reader-tabs-scroll" role="tablist" aria-label="Open files" onKeyDown={event=>{if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;const tabs=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button[role="tab"]')),index=tabs.indexOf(event.target as HTMLButtonElement);if(index<0)return;event.preventDefault();const next=event.key==="Home"?0:event.key==="End"?tabs.length-1:(index+(event.key==="ArrowRight"?1:-1)+tabs.length)%tabs.length;tabs[next].focus();tabs[next].click();}} data-translation-exclude>{!writingActive && <button role="tab" className="reader-workspace-tab" aria-selected={!activeReader && !writingActive} onClick={()=>setPdfId(null)}>Workspace</button>}{writingTabs.map(id => { const target = writingLocation(workspace, id); if (!target) return null; const name = target.note.title || "Untitled"; return <div className={`writing-tab${writingActive && activeNoteId === id ? " selected" : ""}`} key={id}><button role="tab" aria-selected={writingActive && activeNoteId === id} title={target.book ? `${target.book.settings.title} / ${name}` : name} onClick={() => void selectWriting(id)}><WorkspaceIcon name={target.book ? "book" : "note"}/><span className="reader-tab-name">{name}</span></button><button className="reader-tab-close" aria-label={`Close page ${name}`} onClick={() => void closeWriting(id)}>×</button></div>; })}{readerTabs.map(tab=><div className={pdfId===tab.id?"reader-tab selected":"reader-tab"} key={tab.id}><button role="tab" aria-selected={pdfId===tab.id} title={tab.name} onClick={()=>setPdfId(tab.id)}><span className="reader-tab-format" aria-hidden="true">{tab.format.toUpperCase()}</span><span className="reader-tab-name">{tab.name}</span></button><button className="reader-tab-close" aria-label={`Close ${tab.name}`} title="Close file" onClick={()=>closeReaderTab(tab.id)}>×</button></div>)}</div></div>}
      {activeReader&&<Suspense fallback={<section className="editor-panel document-reader pdf-reader" role="status">Opening reader…</section>}>{activeReader.format==="pptx"?<DesktopPresentation key={JSON.stringify([syncRevision,dataLocation,activeReader.id])} id={activeReader.id} name={activeReader.name}/>:activeReader.format==="epub"?<EpubReader {...annotationReaderProps} citation={readerCitation?.source.entityId===activeReader.id?readerCitation:undefined} key={`${syncRevision}:${dataLocation}:${activeReader.id}:${readerAnnotation?.documentId===activeReader.id?readerAnnotation.requestId:""}:${readerCitation?.source.entityId===activeReader.id?readerCitation.requestId:""}`} id={activeReader.id}/>:<PdfReader {...annotationReaderProps} citation={readerCitation?.source.entityId===activeReader.id?readerCitation:undefined} key={`${syncRevision}:${dataLocation}:${activeReader.id}:${readerAnnotation?.documentId===activeReader.id?readerAnnotation.requestId:""}:${readerCitation?.source.entityId===activeReader.id?readerCitation.requestId:""}`} id={activeReader.id} onClose={()=>setPdfId(null)}/>}</Suspense>}
      <aside className="workspace-right-sidebar ai-panel" aria-label="Page sidebar" hidden={!showRight} data-translation-exclude>
        <div ref={setAnnotationTarget} className="annotation-sidebar-host" hidden={!activeReader}/>
        {!activeReader && <header className="workspace-right-heading"><strong>AI Chat</strong><button className="quiet-button" aria-label="Close AI Chat" onClick={() => changeRightOpen(false)}>×</button></header>}
        {chatOpened && chatContext && <WritingChat key={dataLocation} dataLocation={dataLocation} noteId={chatContext.note.id} title={chatContext.note.title} inBook={chatContext.inBook} visible={showRight && !activeReader} getWorkspace={() => workspaceRef.current} beforeChange={annotationReaderProps.beforeExport} onNoteExported={annotationReaderProps.onNoteExported} onSettings={() => { changeRightOpen(false); switchMode("research"); setResearchPage("settings"); }} onCitationOpen={target => { if (target.source.kind === "file") window.dispatchEvent(new CustomEvent("lancarbon:open-pdf", {detail:{id:target.source.entityId,citation:target}})); else { const location = target.source.locations[0]; void navigateResource({id:target.source.entityId,noteId:location.noteId ?? target.source.entityId,bookId:location.bookId,title:target.source.title,location:location.label,line:target.anchor.line ?? 1}); } }}/>}
      </aside>
    </main>
    <TranslationWidget key={dataLocation} scope={`${pdfId ?? ""}:${mode}:${activeNoteId}:${viewMode}`} onSettings={() => { switchMode("research"); setResearchPage("translation"); }}/>
    <button className="sidebar-backdrop" aria-label="Close notes list" onClick={() => document.body.classList.remove("sidebar-open")} />
    <div className={`toast ${toast ? "show" : ""}`} role="status" aria-live="polite">{toast}</div>
    {showCreateBook && <CreateBookDialog onClose={() => setShowCreateBook(false)} onCreate={createNewBook} />}
    {removal && <RemovalDialog request={removal} key={removal.id} onAnswer={async approved => {
      const accepted = await window.notesDesktop.answerRemovalReview(removal.id, approved);
      setRemoval(null);
      if (!accepted) showToast("This request has expired. Refresh the list and try again.");
    }}/>}
    {returnRequest && <ConfirmationDialog title="Return to Notes" destructive={false} action="Return to Notes" onAnswer={approved => {
      setReturnRequest(null);
      if (approved && activePage?.id === returnRequest) void returnActiveToNotes();
    }}>
      <p>Move <strong>“{activeNote?.title || "Untitled"}”</strong> out of this Book and back to Notes?</p>
      {!!activePage?.children.length && <p>Its child pages will stay in this Book and move up one level.</p>}
    </ConfirmationDialog>}
    {assetConflict && <AssetConflictDialog key={assetConflict.id} request={assetConflict} onChoice={async choice => {
      const result = await window.notesDesktop.resolveAssetConflict(assetConflict.id, choice);
      if (!result.ok) throw new Error(result.error);
      setAssetConflict(null);
    }} />}
    {showBookChooser && <ChooseBookDialog books={workspace.books} onClose={() => setShowBookChooser(false)} onChoose={joinActiveNoteToBook} />}
    {showBookSettings && activeBook && <BookSettingsDialog book={activeBook} onClose={() => setShowBookSettings(false)} onSave={settings => { const updated: Book = { ...activeBook, settings, updatedAt: new Date().toISOString() }; persist({ ...workspaceRef.current, books: workspaceRef.current.books.map(book => book.id === activeBook.id ? updated : book) }); setShowBookSettings(false); showToast("Book settings saved"); }} />}
    {showPageProperties && activePage && <PagePropertiesDialog exportPath={activePage.exportPath} showInToc={activePage.showInToc} metadata={activePage.metadata} onClose={() => setShowPageProperties(false)} onSave={savePageProperties} />}
    {showDataLocation && <DataLocationDialog path={dataLocation} onClose={() => setShowDataLocation(false)} onChange={() => void changeDataLocation()} onOpen={() => void openDataLocation()} />}
    {showBookBuild && activeBook && <BookBuildPanel book={activeBook} onClose={() => setShowBookBuild(false)} onNavigate={navigateBuildIssue} onNotice={showToast} onEnvironmentSetup={() => setShowEnvironmentSetup(true)} />}
    {showGitHubPublishing && activeBook && <GitHubPublishingPanel book={activeBook} onClose={() => setShowGitHubPublishing(false)} onNotice={showToast} onEnvironmentSetup={() => setShowEnvironmentSetup(true)} onBinding={binding => {
      const updated: Book = { ...activeBook, settings: { ...activeBook.settings, github: binding.repositoryUrl, publishing: binding }, updatedAt: new Date().toISOString() };
      persist({ ...workspaceRef.current, books: workspaceRef.current.books.map(book => book.id === activeBook.id ? updated : book) });
    }} />}
    {showEnvironmentSetup && <EnvironmentSetupPanel onClose={() => setShowEnvironmentSetup(false)} onNotice={showToast} />}
  </>;
}
