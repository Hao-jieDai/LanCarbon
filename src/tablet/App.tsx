import { prepareAttachments } from "./importAttachments";
import { readDroppedFiles, type NativeFileDrop } from "./dropFiles";
import { AddToBookDialog } from "./AddToBookDialog";
import { readingDocument } from "./attachments";
import { syncTimeLabel } from "../shared/syncReceipt";
import { lazy, Suspense } from "react";
import { validatePresentation } from "../shared/presentationArchive";
import { isDocumentFormat, type DocumentFormat } from "../shared/library";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createNote } from "../shared/notes";
import { createBook, addNoteToBook, getBookForNote } from "../shared/books";
import { assetMarkdown, MAX_ASSET_BYTES } from "../shared/assets";
import { annotationLocation, annotationNoteContent, type ReadingAnnotation, type AnnotationKind } from "../shared/annotations";
import { renderMystPreview, type PreviewAssets } from "../preview/mystPreview";
import type { Note } from "../shared/types";
import { emptyData, sha256, toBase64, type TabletData } from "./model";
import { LocalTabletStorage } from "./storage";
import { ThemeSwitch, useColorTheme } from "../components/ThemeSwitch";
import { guideByKey } from "./guide";
import { GuideNavigation } from "./GuideNavigation";
import { TabletGuide, TabletReadMe } from "./TabletReadMe";
import { MarkdownEditor } from "../components/MarkdownEditor";
import { BookNavigation } from "./BookNavigation";
import { FolderDialog, type FolderAction, LibraryDeleteDialog } from "./LibraryNavigation";
import logo from "../../build/icon.png";
import darkLogo from "../../public/icon-dark.png";
import { TabletLibrary, LibrarySidebar, defaultFilters, type LibraryLocation } from "./TabletLibrary";
import { folderLocation } from "../shared/library";
import { createLibraryFolder, moveDocument } from "./folders";
import { removeLibraryItem, syncReferenceNames } from "./library";
import { TabletReader, type ReaderSelection } from "./Reader";
import { TabletConnection, offline } from "./connection";
import { nativeCall } from "./native";
import "katex/dist/katex.min.css";
import { DirectoryStorage } from "./directory";
import { exportWriting } from "./export";
import { AnnotationDialog, type AnnotationAction } from "./AnnotationDialog";
import { changeWriting, parentOf, type WritingAction } from "./writing";
import { WritingDialog } from "./WritingDialog";
import { WritingButton } from "./WritingButton";
import { fileTab, libraryWorkspace, noteTab, readmeTab, workspaceTitles, useWorkspaceTabs } from "./workspaceTabs";

import { rememberScroll, TabletResume } from "./resume";

const storage = new DirectoryStorage(new LocalTabletStorage());
const reason = (e: unknown) => e instanceof Error ? e.message : String(e);
const PresentationReader = lazy(() => import("../components/PresentationReader"));

export function TabletApp() {
  const [theme, setTheme] = useColorTheme("light");
  const [data, setData] = useState<TabletData>(emptyData()), dataRef = useRef(data);
  const [loaded, setLoaded] = useState(false), [section, setSection] = useState("notes");
  const [notice, setNotice] = useState("Loading local workspace…"), [saved, setSaved] = useState(false), [locked, setLocked] = useState(false), lockedRef = useRef(false), [previewNotes, setPreviewNotes] = useState<Set<string>>(new Set()), [revision, setRevision] = useState(0);
  const [selection, setSelection] = useState<ReaderSelection>(), [jump, setJump] = useState<ReadingAnnotation>(), [assets, setAssets] = useState<PreviewAssets>({});
  const [panel, setPanel] = useState<"translation" | "sync" | undefined>(), [continuous, setContinuous] = useState(false), [source, setSource] = useState(""), [translated, setTranslated] = useState(""), [translating, setTranslating] = useState(false);
  const [endpoint, setEndpoint] = useState(localStorage.getItem("translation-endpoint") ?? "https://api.siliconflow.cn/v1/chat/completions"), [model, setModel] = useState(localStorage.getItem("translation-model") ?? ""), [key, setKey] = useState("");
  const [savedEndpoint, setSavedEndpoint] = useState(""), [savedModel, setSavedModel] = useState(""), [savingSettings, setSavingSettings] = useState(false);
  const settingsChanged = useRef(false);
  useEffect(() => {
    if (!storage.available) return;
    let live = true;
    void nativeCall("translation.status").then(raw => {
      if (!raw || !live) return;
      const [url, name] = JSON.parse(raw) as [string, string];
      setSavedEndpoint(url); setSavedModel(name);
      if (!settingsChanged.current) { setEndpoint(url); setModel(name); }
    }).catch(() => { if (live) setNotice("Could not read translation settings. Unlock the tablet and try again."); });
    return () => { live = false; };
  }, []);
  async function saveSettings() {
    setSavingSettings(true);
    try {
      await nativeCall("translation.save", { endpoint, model, key });
      previousTranslation.current = undefined;
      setSavedEndpoint(endpoint); setSavedModel(model); setKey(""); setNotice("Translation settings saved on this device");
    } finally { setSavingSettings(false); }
  }
  const [joiningNote, setJoiningNote] = useState("");
  const [lastSync, setLastSync] = useState("");
  const [syncing, setSyncing] = useState(false);
  const syncHistoryKey = () => "lancarbon-last-sync:" + storage.root;
  const [readerToolbar, setReaderToolbar] = useState<HTMLDivElement | null>(null);
  const [writingAction, setWritingAction] = useState<WritingAction>();
  const [action, setAction] = useState<AnnotationAction>();
  const [invitation, setInvitation] = useState(""), [connection, setConnection] = useState(offline);
  const sync = useRef<TabletConnection | undefined>(undefined), write = useRef<Promise<void>>(Promise.resolve()), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const assetInput = useRef<HTMLInputElement>(null), libraryInput = useRef<HTMLInputElement>(null), invitationInput = useRef<HTMLInputElement>(null);
  const [removingFile, setRemovingFile] = useState("");
  const tabs = useWorkspaceTabs(data);
  const guidePage = guideByKey.get(tabs.activeKey);
  const browsingLibrary = tabs.activeKey === libraryWorkspace;
  const [location, setLocation] = useState<LibraryLocation>({ collection: "all", folderId: null });
  const [filters, updateFilters] = useState(defaultFilters);
  const libraryScroll = useRef(0);
  function setFilters(next: typeof defaultFilters) {
    libraryScroll.current = 0;
    updateFilters(next);
  }
  const [folderAction, setFolderAction] = useState<FolderAction>();
  const folder = location.collection === "imports" && data.folders.some(f => f.id === location.folderId) ? location.folderId : null;
  const lastWriting = useRef<Record<string, string>>({});
  const selectedTab = useRef<HTMLButtonElement>(null);
  useEffect(() => { selectedTab.current?.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [tabs.activeKey]);
  const active = tabs.activeKey.startsWith("note/") ? tabs.activeKey.slice(5) : "";
  const activeRef = useRef(active); activeRef.current = active;
  const fileId = tabs.activeKey.startsWith("file/") ? tabs.activeKey.slice(5) : "";
  const document = readingDocument(data, fileId);
  const attachment = data.assets.find(a => a.id === fileId && !a.documentId);
  const [readerFile, setReaderFile] = useState<{ hash: string; bytes?: Uint8Array; error?: string }>();
  const [resume, setResume] = useState<TabletResume>();
  const slideAttachment = attachment?.name.toLowerCase().endsWith(".pptx") ? attachment : undefined;
  const readerHash = document?.sha256 ?? slideAttachment?.file?.split(".")[0] ?? slideAttachment?.id.split(".")[0];
  const readerKey = readerHash ? fileTab(fileId) + "/" + readerHash : "";
  const preview = previewNotes.has(active);
  const note = data.notes.find(n => n.id === active), activeBook = getBookForNote(data.books, active);
  const isBookHome = !!activeBook && activeBook.pages[activeBook.homePageId].noteId === active;
  const activePage = activeBook && Object.values(activeBook.pages).find(p => p.noteId === active);
  const freeze = (value: boolean) => { lockedRef.current = value; setLocked(value); };
  const persist = (snapshot: TabletData) => {
    const job = write.current.catch(() => {}).then(() => storage.save(snapshot)); write.current = job;
    void job.then(() => { if (dataRef.current === snapshot) setSaved(true); }).catch(e => { setSaved(false); setNotice("Could not save. Your changes are still in the editor. " + reason(e)); }); return job;
  };
  const flush = async () => { if (!loaded) throw Error("The workspace folder is not ready."); clearTimeout(timer.current); await persist(dataRef.current); };
  const change = (next: TabletData) => {
    if (lockedRef.current) return;
    dataRef.current = next; setData(next); setSaved(false); clearTimeout(timer.current);
    timer.current = setTimeout(() => { void persist(next); }, 250);
  };
  function restoreWorkspace(value: TabletData) {
    const local = new TabletResume(storage.root), layout = local.layout(), titles = workspaceTitles(value);
    const first = value.notes[0];
    const keys = layout ? [...new Set(layout.tabs.filter(key => titles.has(key)))] : first ? [noteTab(first.id)] : [];
    const selected = layout?.active ?? keys[0] ?? "";
    const restored = !selected || selected === libraryWorkspace || keys.includes(selected) ? selected
      : selected.startsWith("file/") ? libraryWorkspace : keys.at(-1) ?? "";
    const category = (key: string) => guideByKey.has(key) || (key.startsWith("note/") && getBookForNote(value.books, key.slice(5))) ? "books" : "notes";
    lastWriting.current = {};
    for (const key of [...keys, restored]) {
      if (key && key !== libraryWorkspace && !key.startsWith("file/")) lastWriting.current[category(key)] = key;
    }
    tabs.restore(keys, restored);
    setSection(layout && selected === restored ? layout.section : restored === libraryWorkspace || restored.startsWith("file/") ? "library" : category(restored));
    setPreviewNotes(new Set(layout?.previews.filter(id => titles.has(noteTab(id)))));
    setResume(local);
    try { setLastSync(localStorage.getItem(syncHistoryKey()) ?? ""); } catch { setLastSync(""); }
  }
  useLayoutEffect(() => {
    if (loaded && resume) resume.saveLayout({ tabs: tabs.visible, active: tabs.activeKey, section, previews: [...previewNotes] });
  }, [loaded, resume, tabs.visible, tabs.activeKey, section, previewNotes]);
  useEffect(() => {
    if (!resume) return;
    const save = () => resume.flush();
    window.addEventListener("pagehide", save);
    globalThis.document.addEventListener("visibilitychange", save);
    return () => { window.removeEventListener("pagehide", save); globalThis.document.removeEventListener("visibilitychange", save); save(); };
  }, [resume]);
  useEffect(() => {
    let live = true;
    void (async () => {
      let value = await storage.load(), status = "Local workspace ready";
      if (storage.root) {
        try { value = await storage.refresh(); status = storage.warning || status; }
        catch (e) { status = "Could not refresh Library · " + reason(e); }
      }
      if (!live) return;
      dataRef.current = value; setData(value);
      restoreWorkspace(value);
      setLoaded(true); setSaved(true); setNotice(status);
    })().catch(e => { if (live) setNotice("Could not load the local workspace. Your files are intact. " + reason(e)); });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    const visible = () => { if (globalThis.document.visibilityState === "hidden" && loaded && !lockedRef.current) void flush().catch(() => {}); };
    const unload = (e: BeforeUnloadEvent) => { if (!saved) { e.preventDefault(); e.returnValue = ""; } };
    globalThis.document.addEventListener("visibilitychange", visible); window.addEventListener("beforeunload", unload);
    return () => { globalThis.document.removeEventListener("visibilitychange", visible); window.removeEventListener("beforeunload", unload); };
  }, [loaded, saved]);
  useEffect(() => {
    let live = true; const urls: string[] = [];
    void (async () => { const values: PreviewAssets = {}; for (const a of data.assets) { values[a.id] = { name: a.name }; if (!/^image\/(png|jpeg|gif|webp)$/.test(a.mime) || a.size > 20 * 1024 * 1024) continue; const doc = a.documentId ? data.documents.find(d => d.id === a.documentId) : undefined; const hash = doc?.sha256 ?? (a.file ?? a.id).split(".")[0], bytes = await storage.blob(hash); if (bytes) values[a.id].url = `data:${a.mime};base64,${toBase64(bytes)}`; } if (live) setAssets(values); })().catch(e => setNotice(reason(e)));
    return () => { live = false; urls.forEach(URL.revokeObjectURL); };
  }, [data.assets, data.documents]);
  useEffect(() => {
    const hotkey = (e: KeyboardEvent) => {
      if (e.repeat || e.isComposing || lockedRef.current || globalThis.document.querySelector("dialog[open]")) return;
      const key = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
      if (key === "t" && e.ctrlKey && e.altKey && !e.shiftKey && !e.metaKey) {
        e.preventDefault(); setPanel(old => old === "translation" ? undefined : "translation"); return;
      }
      if (key === "escape" && panel) { e.preventDefault(); setPanel(undefined); return; }
      if (mod && !e.shiftKey && !e.altKey) {
        if (key === "n" && loaded && section !== "library") {
          e.preventDefault();
          if (section === "notes") addNote();
          else if (activeBook && activePage) addNote(activeBook.id, activePage.id);
        }
        if (key === "s") { e.preventDefault(); void flush().catch(() => {}); }
        if (key === "e" && active) {
          e.preventDefault(); togglePreview();
          if (preview) requestAnimationFrame(() => globalThis.document.querySelector<HTMLElement>(".cm-content")?.focus());
        }
      }
      if (key === "z" && !mod && !e.altKey && !e.shiftKey && !(e.target as HTMLElement)?.closest("input,textarea,[contenteditable=true]")) { e.preventDefault(); setContinuous(v => !v); }
    }; window.addEventListener("keydown", hotkey, true); return () => window.removeEventListener("keydown", hotkey, true);
  });
  const togglePreview = () => setPreviewNotes(old => {
    const next = new Set(old); if (next.has(active)) next.delete(active); else next.add(active); return next;
  });
  const selected = (text: string) => { setSource(old => continuous && old ? old + "\n" + text : text); };
  const previewArea = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = previewArea.current, key = tabs.activeKey;
    if (resume && element && key) return rememberScroll(element, resume.position(key).fraction, fraction => resume.update(key, { fraction }));
  }, [resume, tabs.activeKey, preview]);
  useEffect(() => {
    const root = previewArea.current;
    if (!root) return;
    let timer: ReturnType<typeof setTimeout>, dragging = false, last = "";
    const report = () => {
      const range = window.getSelection();
      if (!range?.rangeCount || range.isCollapsed || !root.contains(range.getRangeAt(0).commonAncestorContainer)) { last = ""; return; }
      const text = range.toString().trim();
      if (text && last !== text) { last = text; selected(text); }
    };
    const schedule = () => { clearTimeout(timer); if (!dragging) timer = setTimeout(report, 180); };
    const down = () => { dragging = true; clearTimeout(timer); };
    const up = () => { dragging = false; schedule(); };
    root.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    globalThis.document.addEventListener("selectionchange", schedule);
    return () => {
      clearTimeout(timer); root.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      globalThis.document.removeEventListener("selectionchange", schedule);
    };
  }, [tabs.activeKey, preview, continuous]);
  function openTab(key: string) {
    if (!key) return;
    if (key === libraryWorkspace || key.startsWith("file/")) setSection("library");
    else if (guideByKey.has(key)) { lastWriting.current.books = key; setSection("books"); }
    else if (key === readmeTab) { lastWriting.current.notes = key; setSection("notes"); }
    else {
      const category = getBookForNote(dataRef.current.books, key.slice(5)) ? "books" : "notes";
      lastWriting.current[category] = key;
      setSection(category);
    }
    tabs.open(key);
  }
  const openNote = (id: string) => openTab(noteTab(id));
  useEffect(() => { setSelection(undefined); setJump(undefined); }, [tabs.activeKey, readerKey]);
  useEffect(() => {
    let live = true;
    const hash = readerHash;
    setReaderFile(undefined);
    if (hash) void storage.blob(hash).then(bytes => {
      if (!bytes) throw Error(storage.root ? "Original file missing. Restore it in Files or remove its Library entry." : "Attachment missing. Sync again to restore it.");
      if (live) setReaderFile({ hash, bytes });
    }).catch(e => { if (live) setReaderFile({ hash, error: reason(e) }); });
    return () => { live = false; };
  }, [readerHash, revision]);
  const addNote = (bookId?: string, parentPageId?: string) => {
    const current = dataRef.current, book = current.books.find(item => item.id === bookId);
    if (lockedRef.current || (bookId && !book) || (parentPageId && !book?.pages[parentPageId])) return;
    const section = !!book && !parentPageId;
    const n = createNote({ title: section ? "New Section" : book ? "Untitled Page" : "Untitled Note", content: section ? "# New Section\n" : "" });
    const books = book ? current.books.map(item => item.id === book.id ? addNoteToBook(book, n, { parentPageId, section }) : item) : current.books;
    change({ ...current, notes: [...current.notes, n], books }); openNote(n.id);
  };
  const applyWriting = async (parent: string) => {
    if (!writingAction || lockedRef.current) throw Error("Wait for the current operation to finish.");
    freeze(true);
    try {
      await flush();
      const current = dataRef.current, next = changeWriting(current, writingAction, parent);
      await storage.save(next);
      dataRef.current = next; setData(next); setSaved(true);
      if (writingAction.kind === "move") {
        const book = next.books.find(b => b.id === writingAction.bookId)!;
        openNote(book.pages[writingAction.pageId].noteId);
      } else if (!document && active && !next.notes.some(n => n.id === active)) {
        const book = writingAction.kind === "page" && next.books.find(b => b.id === writingAction.bookId);
        const previous = current.books.find(b => book && b.id === book.id);
        const parentId = previous && writingAction.kind === "page" ? parentOf(previous, writingAction.pageId) : "";
        if (book) openNote(book.pages[parentId || book.homePageId].noteId);
        else {
          const remaining = tabs.visible.filter(key => key.startsWith("file/") || next.notes.some(n => noteTab(n.id) === key));
          const last = remaining.at(-1);
          if (last) openTab(last);
          else if (next.notes.length) openNote(next.notes[0].id);
        }
      }
    } finally { freeze(false); }
  };
  async function joinBook(bookId: string) {
    if (lockedRef.current) throw Error("Wait for the current operation to finish.");
    freeze(true);
    try {
      await flush(); const current = dataRef.current;
      const n = current.notes.find(n => n.id === joiningNote), book = current.books.find(b => b.id === bookId);
      if (!n || !book || getBookForNote(current.books, n.id)) throw Error("The Note or Book has changed. Select it again.");
      const next = { ...current, books: current.books.map(b => b.id === book.id ? addNoteToBook(b, n) : b) };
      await storage.save(next); dataRef.current = next; setData(next); setSaved(true); setSection("books");
    } finally { freeze(false); }
  }
  const addBook = () => { if (lockedRef.current) return; const { book, homeNote } = createBook("Untitled Book"); const current = dataRef.current; change({ ...current, notes: [...current.notes, homeNote], books: [...current.books, book] }); openNote(homeNote.id); };
  const editNote = (patch: Partial<Note>) => {
    const previous = dataRef.current, updatedAt = new Date().toISOString();
    const current = patch.content === undefined ? previous : syncReferenceNames(previous, previous.notes.find(n => n.id === active)?.content ?? "", patch.content, updatedAt);
    // A home-title edit renames its Book in the same persisted snapshot. Other page edits never rename the Book.
    change({ ...current,
      notes: current.notes.map(n => n.id === active ? { ...n, ...patch, updatedAt } : n),
      books: patch.title === undefined ? current.books : current.books.map(book => book.pages[book.homePageId]?.noteId === active && book.settings.title !== patch.title
        ? { ...book, settings: { ...book.settings, title: patch.title! }, updatedAt } : book)
    });
  };
  const importAttachments = async (files: File[]) => {
    if (lockedRef.current || !loaded) throw Error("Wait for the current operation to finish.");
    freeze(true);
    try {
      await flush(); const result = await prepareAttachments(storage, dataRef.current, files);
      await storage.save(result.data); dataRef.current = result.data; setData(result.data); setSaved(true);
      return result.assets;
    } finally { freeze(false); }
  };
  useEffect(() => {
    const drop = async (event: Event) => {
      const detail = (event as CustomEvent<NativeFileDrop>).detail, noteId = active;
      try {
        if (!noteId || lockedRef.current) {
          await nativeCall("drop.release", { tokens: detail.files.map(f => f.token) });
          throw Error("Open a Note or Book page to insert attachments.");
        }
        const files = await readDroppedFiles(detail);
        if (activeRef.current !== noteId) throw Error("The page changed. Drop the files onto the intended page again.");
        if (preview) {
          const items = await importAttachments(files), current = dataRef.current;
          change({ ...current, notes: current.notes.map(n => n.id === noteId ? { ...n, content: n.content + "\n\n" + items.map(assetMarkdown).join("\n\n"), updatedAt: new Date().toISOString() } : n) });
        } else window.dispatchEvent(new CustomEvent("lancarbon-editor-files", { detail: { ...detail, files } }));
      } catch (e) { setNotice(reason(e)); }
    };
    const listener = (event: Event) => { void drop(event); };
    const failed = () => setNotice("Could not read the dropped files. Try Attachment to choose the files.");
    window.addEventListener("lancarbon-drop-error", failed);
    window.addEventListener("lancarbon-native-files", listener);
    return () => { window.removeEventListener("lancarbon-native-files", listener); window.removeEventListener("lancarbon-drop-error", failed); };
  });
  const imported = async (file: File, asDocument: boolean) => {
    if (lockedRef.current || !loaded) return;
    freeze(true);
    try {
      await flush();
      if (!file.size || file.size > MAX_ASSET_BYTES) throw Error("Each attachment must be between 1 byte and 100 MB.");
      const bytes = new Uint8Array(await file.arrayBuffer()), hash = await sha256(bytes), ext = file.name.split(".").pop()?.toLowerCase() ?? "bin", now = new Date().toISOString();
      if (!/^[a-z0-9]{1,12}$/.test(ext)) throw Error("Unsupported filename extension");
      if (asDocument && !isDocumentFormat(ext)) throw Error("Select a PDF, EPUB or PPTX file.");
      if (asDocument && ext === "pptx") validatePresentation(bytes);
      await storage.putBlob(hash, bytes); let next = dataRef.current;
      if (asDocument) {
        if (!next.documents.some(d => d.sha256 === hash)) next = { ...next, documents: [...next.documents, { id: "import:" + hash + "." + ext, folderId: folder, relativePath: folderLocation(next.folders, folder) + "/" + hash + "." + ext, sha256: hash, title: file.name.slice(0, 200), format: ext as DocumentFormat, source: "import", size: bytes.length, createdAt: now, version: 1 }] };
      } else {
        const prepared = await prepareAttachments(storage, next, [file]);
        next = { ...prepared.data, notes: next.notes.map(n => n.id === active ? { ...n, content: n.content + "\n\n" + assetMarkdown(prepared.assets[0]) + "\n", updatedAt: now } : n) };
      }
      await storage.save(next); dataRef.current = next; setData(next); setSaved(true); setRevision(n => n + 1); setNotice("File saved on this device");
      if (asDocument && browsingLibrary) {
        const existing = next.documents.find(d => d.sha256 === hash);
        setLocation({ collection: "imports", folderId: existing?.folderId ?? null });
        setFilters(defaultFilters);
      }
    } finally { freeze(false); }
  };
  async function applyFolder(value: string) {
    if (!folderAction || lockedRef.current) throw Error("Wait for the current operation to finish.");
    freeze(true);
    try {
      await flush();
      const current = dataRef.current;
      let next: TabletData, target: string | null;
      if (folderAction.kind === "create") {
        const added = createLibraryFolder(current.folders, folderAction.parentId, value);
        next = { ...current, folders: [...current.folders, added] }; target = added.id;
      } else {
        target = value || null; next = moveDocument(current, folderAction.documentId, target);
      }
      await storage.save(next); dataRef.current = next; setData(next); setLocation({ collection: "imports", folderId: target }); setFilters(defaultFilters); setSaved(true);
      setNotice(storage.warning || (folderAction.kind === "create" ? "Created " : "Moved to ") + folderLocation(next.folders, target));
    } finally { freeze(false); }
  }
  const removeFile = async (id: string) => {
    if (lockedRef.current) throw Error("Wait for the current operation to finish.");
    // Lock before awaiting persistence; a sync cannot interleave with this metadata commit.
    freeze(true);
    try {
      await flush(); const next = removeLibraryItem(dataRef.current, id);
      await storage.save(next); dataRef.current = next; setData(next); setSaved(true);
      if (fileId === id) openTab(tabs.close(fileTab(id)));
      setNotice(storage.warning || "File removed from Library");
    } finally { freeze(false); }
  };
  const annotate = (kind: AnnotationKind) => {
    if (!document || !selection) return;
    const now = new Date().toISOString();
    const annotation: ReadingAnnotation = { id: crypto.randomUUID(), documentId: document.id, fingerprint: document.sha256,
      fileVersion: document.version ?? 1, kind, color: "pink", quote: selection.text, comment: "", anchor: selection.anchor, createdAt: now, updatedAt: now };
    if (kind === "comment") { setAction({ mode: "create", annotation }); return; }
    change({ ...dataRef.current, annotations: [...dataRef.current.annotations, annotation] });
  };
  const applyAnnotation = async (comment: string) => {
    if (!action || lockedRef.current) throw Error("Wait for the current operation to finish.");
    const current = dataRef.current, annotation = action.annotation;
    if (readingDocument(current, annotation.documentId)?.sha256 !== annotation.fingerprint) throw Error("The document has changed. Reopen it to continue.");
    const updated = { ...annotation, comment, updatedAt: new Date().toISOString() };
    const annotations = action.mode === "create" ? [...current.annotations, updated]
      : action.mode === "delete" ? current.annotations.filter(a => a.id !== annotation.id)
      : current.annotations.map(a => a.id === annotation.id ? updated : a);
    change({ ...current, annotations }); await flush();
  };
  const directoryJob = async (operation: "choose" | "refresh" | "note" | "book") => {
    if (lockedRef.current) return;
    freeze(true);
    try {
      if (loaded) await flush();
      if (operation === "choose" || !storage.root) {
        const migrated = await storage.bind(); dataRef.current = migrated; setData(migrated); setLoaded(true); setSaved(true);
        if (resume?.root !== storage.root) restoreWorkspace(migrated);
      }
      if (operation === "choose" || operation === "refresh") {
        const next = await storage.refresh();
        dataRef.current = next; setData(next);
        setNotice(storage.warning || (operation === "choose" ? storage.root : "Library refreshed"));
      } else {
        const id = operation === "book" ? activeBook?.id : active;
        if (!id) throw Error("Open a Note or Book to export.");
        const location = await exportWriting(dataRef.current, id, operation, storage);
        setNotice("Exported to " + location);
      }
    } finally { freeze(false); }
  };
  useEffect(() => {
    const refresh = () => {
      if (loaded && storage.root && globalThis.document.visibilityState === "visible" && !lockedRef.current)
        void directoryJob("refresh").catch(e => setNotice(reason(e)));
    };
    globalThis.document.addEventListener("visibilitychange", refresh);
    return () => globalThis.document.removeEventListener("visibilitychange", refresh);
  }, [loaded, active, document]);
  const previousTranslation = useRef<{ request: string; result: Promise<string> } | undefined>(undefined);
  useEffect(() => {
    let live = true;
    setTranslating(false);
    setTranslated("");
    const text = source.trim();
    if (panel !== "translation" || !text || key || !savedEndpoint || savedEndpoint !== endpoint || savedModel !== model) return;
    if (text.length > 20000) { setTranslated("Select up to 20,000 characters to translate."); return; }
    const timeout = setTimeout(async () => {
      setTranslating(true);
      const request = JSON.stringify([endpoint, model, text]);
      try {
        if (previousTranslation.current?.request !== request) {
          const result = nativeCall("translate", { endpoint, model, text, key: "" }).then(raw => {
            const answer = JSON.parse(raw).choices?.[0]?.message?.content;
            if (typeof answer !== "string" || !answer.trim()) throw Error("The translation service returned no text.");
            return answer;
          });
          previousTranslation.current = { request, result };
        }
        const result = await previousTranslation.current.result;
        if (live) setTranslated(result);
      } catch (e) {
        if (previousTranslation.current?.request === request) previousTranslation.current = undefined;
        if (live) setTranslated(reason(e));
      } finally { if (live) setTranslating(false); }
    }, 500);
    return () => { live = false; clearTimeout(timeout); };
  }, [panel, source, endpoint, model, key, savedEndpoint, savedModel]);
  useEffect(() => {
    if (!loaded || !storage.available) return;
    const client = new TabletConnection(storage, {
      flush: async () => {
        await flush();
        if (storage.root) { const next = await storage.refresh(); dataRef.current = next; setData(next); }
      }, locked: value => {
        if (value && lockedRef.current) throw Error("A file operation is in progress. Try syncing when it finishes.");
        if (value) { setWritingAction(undefined); setRemovingFile(""); setFolderAction(undefined); }
        freeze(value); setSyncing(value);
      },
      finished: async (message, completedAt) => {
        if (completedAt) { localStorage.setItem(syncHistoryKey(), completedAt); setLastSync(completedAt); }
        const value = await storage.load();
        dataRef.current = value; setData(value); setSaved(true); setRevision(n => n + 1);
        setSelection(undefined); setJump(undefined); setNotice(message);
      }
    }, state => { setConnection(state); if (state.connected) setInvitation(""); });
    sync.current = client; void client.start().catch(e => setNotice(reason(e)));
    return () => { client.close(); sync.current = undefined; };
  }, [loaded]);
  const run = (job: () => Promise<unknown>) => { void job().catch(e => setNotice(reason(e))); };
  const visibleNotes = data.notes.filter(n => !getBookForNote(data.books, n.id));
  function selectSection(category: string) {
    if (category === "library") { openTab(libraryWorkspace); return; }
    setSection(category);
    if (!browsingLibrary && !fileId && tabs.activeKey !== readmeTab && !guidePage) return;
    const remembered = lastWriting.current[category];
    const first = category === "books" ? data.books[0]?.pages[data.books[0].homePageId]?.noteId : visibleNotes[0]?.id;
    if (remembered && tabs.visible.includes(remembered)) openTab(remembered);
    else if (first) openNote(first);
    else tabs.open("");
  }
  function browse(next: LibraryLocation) {
    setLocation(next);
    setFilters(defaultFilters);
    openTab(libraryWorkspace);
  }
  const currentAnnotations = document ? data.annotations.filter(a => a.documentId === document.id && a.fingerprint === document.sha256) : [];
  const previewMarkup = useMemo(() => ({
    __html: note && preview ? renderMystPreview(note, data.notes, assets).html : "",
  }), [note, preview, data.notes, assets]);
  const slides = resume && readerFile?.hash === readerHash && readerFile?.bytes ?
    <Suspense fallback={<p role="status">Opening presentation…</p>}><PresentationReader key={readerKey}
      bytes={readerFile.bytes} name={document?.title ?? attachment?.name ?? "Presentation"} toolbar={readerToolbar}
      initialSlide={resume.position(readerKey).index} onTurn={index => resume.update(readerKey, { index, fraction: 0 })}/></Suspense> :
    <p role="status">{readerFile?.error ?? "Opening presentation…"}</p>;
  return <div className="tablet-app">
    <header><div className="tablet-brand"><img src={theme === "dark" ? darkLogo : logo} alt=""/><strong>LanCarbon</strong></div>{storage.available && <button disabled={locked} title={storage.root || undefined} onClick={() => storage.root && loaded ? setNotice(storage.root) : run(() => directoryJob("choose"))}>{storage.root && loaded ? "Workspace folder" : "Choose workspace folder"}</button>}<span className="save-status" role="status">{saved ? "Saved" : "Pending changes"}</span></header>
    <div className="tablet-body" inert={locked}><aside className="tablet-sidebar"><nav>{["notes", "books", "library"].map(s => <button key={s} className={section === s ? "selected" : ""} disabled={!loaded} onClick={() => selectSection(s)}>{s === "notes" ? "Notes" : s === "books" ? "Books" : "Library"}</button>)}</nav>
      {section === "books" ? <>
        <button disabled={!loaded || locked} onClick={addBook}>＋ New Book</button>
        <BookNavigation systemGuide={<GuideNavigation selected={tabs.activeKey} onOpen={openTab}/>} books={data.books} notes={data.notes} activeNoteId={document ? "" : active} onOpen={openNote} onAddPage={addNote}/>
      </> : section === "notes" ? <>
        <button disabled={!loaded || locked} onClick={() => addNote()}>＋ New Note</button>
        <div className="item-list"><button className={"tablet-readme-entry" + (tabs.activeKey === readmeTab ? " selected" : "")}
          aria-label="ReadMe · Release notes" onClick={() => openTab(readmeTab)}>ReadMe <small>Release notes</small></button>{visibleNotes.map(n => <div className="writing-row" key={n.id}>
          <button className={`note-open ${n.id === active && !document ? "selected" : ""}`} onClick={() => openNote(n.id)}>{n.title || "Untitled Note"}</button>
        </div>)}</div>
      </> : <LibrarySidebar folders={data.folders} location={{collection: location.collection, folderId: folder}} onBrowse={browse}/>}
      <footer><button title="Translate (Ctrl+Alt+T)" aria-keyshortcuts="Control+Alt+T" onClick={() => setPanel(panel === "translation" ? undefined : "translation")}>Translate</button><button onClick={() => setPanel(panel === "sync" ? undefined : "sync")}>Sync</button><ThemeSwitch theme={theme} onChange={setTheme}/></footer>
    </aside><main><div className="tablet-tabs" hidden={!tabs.visible.length}>{tabs.visible.map(key => {
      const title = tabs.titles.get(key)!;
      return <div key={key} className={`tablet-tab ${key === tabs.activeKey ? "selected" : ""}`}>
        <button className="tablet-tab-open" ref={key === tabs.activeKey ? selectedTab : undefined} aria-current={key === tabs.activeKey ? "page" : undefined} title={title} onClick={() => openTab(key)}>{title}</button>
        <button className="tablet-tab-close" aria-label={`Close ${title} tab`} onClick={() => { const next = tabs.close(key); if (key === tabs.activeKey) openTab(next); }}>×</button>
      </div>;
    })}</div>
      {guidePage ? <TabletGuide key={guidePage.key} page={guidePage} articleRef={previewArea}/> : tabs.activeKey === readmeTab ? <TabletReadMe articleRef={previewArea}/> : browsingLibrary ? <TabletLibrary scroll={libraryScroll} data={data} location={{collection: location.collection, folderId: folder}} filters={filters} onFilter={setFilters}
        onImport={() => libraryInput.current?.click()} onCreate={() => setFolderAction({kind: "create", parentId: folder})}
        onRefresh={storage.root ? () => run(() => directoryJob("refresh")) : undefined}
        onOpen={id => openTab(fileTab(id))} onMove={id => setFolderAction({kind: "move", documentId: id})} onDelete={setRemovingFile}/> : document ? <><div className="content-toolbar reading-toolbar"><strong title={document.title}>{document.title}</strong><div className="reading-navigation" ref={setReaderToolbar}/><div className="reading-actions">{document.format !== "pptx" && (["highlight", "underline", "comment"] as const).map(kind =>
        <WritingButton icon={kind} key={kind} label={kind} disabled={!selection || locked} onClick={() => annotate(kind)}/>)}
        <WritingButton icon="delete" label={`Delete ${document.title}`} disabled={!!attachment?.systemManaged || data.assets.some(a => a.documentId === fileId && a.systemManaged)} onClick={() => setRemovingFile(fileId)}/>
        {!attachment && <WritingButton icon="move" label="Move document" onClick={() => setFolderAction({kind:"move", documentId:fileId})}/>}
      </div></div>
      {resume && readerFile?.hash === document.sha256 && readerFile.bytes ? document.format === "pptx" ? slides : <TabletReader key={JSON.stringify([resume?.root, readerKey])} resume={resume} positionKey={readerKey}
        toolbar={readerToolbar} onPageChange={() => setSelection(undefined)}
        bytes={readerFile.bytes} format={document.format} annotations={currentAnnotations} jump={jump} onSelection={value => { setSelection(value); selected(value.text); }}/>
        : <p role="status">{readerFile?.hash === document.sha256 && readerFile.error || "Opening document…"}</p>}
      {document.format !== "pptx" && <details className="annotation-list"><summary>Annotations ({currentAnnotations.length})</summary><button onClick={() => { const n = createNote({ title: document.title.slice(0, 90) + " · Annotations", content: annotationNoteContent(document.title, document.id, currentAnnotations, new Date().toISOString()) }); change({ ...dataRef.current, notes: [...dataRef.current.notes, n] }); openNote(n.id); }}>Export to Note</button>{currentAnnotations.map(a => <div key={a.id}><button onClick={() => setJump({ ...a })}>{annotationLocation(a)}</button><button onClick={() => setAction({ mode: "edit", annotation: a })}>Edit</button><button onClick={() => setAction({ mode: "delete", annotation: a })}>Delete</button><blockquote>{a.quote}</blockquote><p>{a.comment}</p></div>)}</details>}</> : attachment ? <>
        <div className="content-toolbar"><strong>{attachment.name}</strong><WritingButton icon="delete" label={`Delete ${attachment.name}`} disabled={attachment.systemManaged} onClick={() => setRemovingFile(fileId)}/></div>
        {slideAttachment ? slides : <article className="tablet-preview">{assets[attachment.id]?.url && <img src={assets[attachment.id].url} alt={attachment.name}/>}<p>{attachment.mime} · {Math.ceil(attachment.size / 1024)} KB</p></article>}
      </> : note ? <><div className="writing-location" aria-label="Current location">{activeBook ? <><span>Books</span><span aria-hidden="true">/</span><strong>{activeBook.settings.title || "Untitled Book"}</strong><span aria-hidden="true">/</span><span>{isBookHome ? "Home" : "Page"}</span></> : <span>Notes</span>}</div><div className="content-toolbar"><input aria-label={isBookHome ? "Book title" : "Note title"} maxLength={120} value={note.title} onChange={e => editNote({ title: e.target.value })}/>
        <WritingButton icon={preview ? "edit" : "preview"} label={preview ? "Edit" : "Preview"} hint={(preview ? "Edit" : "Preview") + " (Ctrl+E)"} onClick={togglePreview}/>
        <WritingButton icon="attachment" label="Attachment" onClick={() => assetInput.current?.click()}/>
        {storage.available && <WritingButton icon="exportPage" label={activeBook ? "Export page" : "Export Note"} onClick={() => run(() => directoryJob("note"))}/>}
        {activeBook && storage.available && <WritingButton icon="exportBook" label="Export Book" onClick={() => run(() => directoryJob("book"))}/>}
        {!activeBook && <WritingButton icon="addBook" label="Add to Book" onClick={() => setJoiningNote(active)}/>}
        {activeBook && activePage && !isBookHome && <WritingButton icon="move" label={`Move ${note.title || "Untitled Page"}`} onClick={() => setWritingAction({ kind: "move", bookId: activeBook.id, pageId: activePage.id })}/>}
        {activeBook && activePage ? isBookHome
          ? <WritingButton icon="delete" label={`Delete Book ${activeBook.settings.title || "Untitled Book"}`} onClick={() => setWritingAction({ kind: "book", bookId: activeBook.id })}/>
          : <WritingButton icon="delete" label={`Delete page ${note.title || "Untitled Page"}`} onClick={() => setWritingAction({ kind: "page", bookId: activeBook.id, pageId: activePage.id })}/>
          : <WritingButton icon="delete" label={`Delete Note ${note.title || "Untitled Note"}`} onClick={() => setWritingAction({ kind: "note", noteId: active })}/>}
      </div>{preview ? <article key={tabs.activeKey} ref={previewArea} className="tablet-preview" onClick={e => { const link = (e.target as HTMLElement).closest("a"); if (link) { e.preventDefault(); const asset = dataRef.current.assets.find(a => a.id === link.getAttribute("data-asset-id")); if (asset) openTab(fileTab(asset.documentId ?? asset.id)); } }} dangerouslySetInnerHTML={previewMarkup}/> : <div className="tablet-editor"><MarkdownEditor theme={theme} key={JSON.stringify([resume?.root, note.id, revision])} value={note.content}
          initialPosition={resume?.position(tabs.activeKey)} onPositionChange={change => resume?.update(tabs.activeKey, change)}
          importAttachments={importAttachments} compactToolbar visible={true} onChange={content => editNote({ content })} onTextSelection={selected}/></div>}</> : <div className="empty-state"><h1>Start writing</h1><p>Create a Note or Book, or import a PDF, EPUB or PPTX into Library.</p><p>Write and read offline. Connect to translate or sync.</p></div>}
    </main>{panel && <aside className="tablet-panel"><div className="panel-heading"><strong>{panel === "translation" ? "Translation" : "Sync"}</strong><button onClick={() => setPanel(undefined)}>×</button></div>{panel === "translation" ? <><label><input type="checkbox" checked={continuous} onChange={e => setContinuous(e.target.checked)}/> Continuous translation (Z)</label><textarea aria-label="Translation source" placeholder="Select text or paste it here to translate" maxLength={20000} value={source} onChange={e => setSource(e.target.value)}/><button onClick={() => setSource("")}>Clear selection</button><details><summary>Translation settings</summary><fieldset disabled={savingSettings} className="translation-fields">
      <label>HTTPS endpoint<input value={endpoint} onChange={e => { settingsChanged.current = true; setEndpoint(e.target.value); }}/></label>
      <label>Model ID<input value={model} onChange={e => { settingsChanged.current = true; setModel(e.target.value); }}/></label>
      <label>API Key<input type="password" autoComplete="off" placeholder={savedEndpoint && savedEndpoint === endpoint ? "Key saved. Enter a new key to replace it." : ""} value={key} onChange={e => { settingsChanged.current = true; setKey(e.target.value); }}/></label>
      {!!window.LanCarbonNative && <button disabled={!endpoint || !model.trim() || (!key && savedEndpoint !== endpoint)} onClick={() => run(saveSettings)}>Save translation settings</button>}</fieldset></details>
      <div className="translation-output" aria-live="polite">{translating ? "Translating…" : translated || (source.trim() && (!savedEndpoint || savedEndpoint !== endpoint || savedModel !== model || key) ? "Save your translation settings first." : "")}</div></> : <>{connection.host ? <p>Paired computer · {connection.host}</p> : <><button disabled={connection.connecting || !loaded} onClick={() => invitationInput.current?.click()}>Import pairing invitation</button><textarea aria-label="Pairing invitation" placeholder="Or paste the pairing invitation" value={invitation} onChange={e => setInvitation(e.target.value)}/></>}
      <p role="status">{connection.connected ? "Connected" : connection.connecting ? "Connecting…" : connection.error || "Disconnected"}</p>
      {!connection.connected && <button disabled={locked || connection.connecting || !loaded || (!connection.host && !invitation.trim())} onClick={() => run(async () => { await sync.current?.connect(invitation || undefined); })}>Connect</button>}
      <button disabled={!connection.connected || locked} onClick={() => run(async () => { await sync.current?.trigger(); })}>Sync now</button>
      {connection.connected && <button disabled={locked} onClick={() => run(async () => { await sync.current?.pause(); })}>Disconnect</button>}
      {connection.host && <button disabled={locked || connection.connecting} onClick={() => run(async () => { await sync.current?.forget(); localStorage.removeItem(syncHistoryKey()); setLastSync(""); setInvitation(""); })}>Forget pairing</button>}</>}</aside>}</div>
    {joiningNote && <AddToBookDialog books={data.books} apply={joinBook} close={() => setJoiningNote("")}/>}
    {folderAction && <FolderDialog data={data} action={folderAction} apply={applyFolder} close={() => setFolderAction(undefined)}/>}
    {removingFile && (data.documents.some(d => d.id === removingFile) || data.assets.some(a => a.id === removingFile)) &&
      <LibraryDeleteDialog data={data} id={removingFile} onNote={openNote} onRemove={removeFile} close={() => setRemovingFile("")}/>}
    {writingAction && <WritingDialog data={data} action={writingAction} apply={applyWriting} close={() => setWritingAction(undefined)}/>}
    {action && <AnnotationDialog action={action} apply={applyAnnotation} close={() => setAction(undefined)}/>}
    <div className="tablet-status"><span className="tablet-notice" role="status">{notice}</span><span className="tablet-sync-status" title={lastSync ? new Date(lastSync).toLocaleString() : undefined}>{syncTimeLabel(lastSync)}{syncing ? " · Syncing…" : connection.host ? connection.connected ? " · Connected" : " · Disconnected" : ""}</span></div>
    <input hidden ref={assetInput} type="file" onChange={e => { const file = e.target.files?.[0]; if (file) run(() => imported(file, false)); e.target.value = ""; }}/>
    <input hidden ref={libraryInput} type="file" accept=".pdf,.epub,.pptx" onChange={e => { const file = e.target.files?.[0]; if (file) run(() => imported(file, true)); e.target.value = ""; }}/>
    <input hidden ref={invitationInput} type="file" accept=".json" onChange={e => { const file = e.target.files?.[0]; if (file) run(async () => { if (file.size > 20000) throw Error("Invalid invitation file"); const text = await file.text(); setInvitation(text); await sync.current?.connect(text); }); e.target.value = ""; }}/>
    {locked && <div className="tablet-lock" role="alertdialog" aria-modal="true" aria-label="File operation"><p>Working…</p></div>}
  </div>;
}
