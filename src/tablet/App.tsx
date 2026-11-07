import { useEffect, useRef, useState } from "react";
import { createNote } from "../shared/notes";
import { createBook, addNoteToBook, getBookForNote } from "../shared/books";
import { assetMarkdown, MAX_ASSET_BYTES, type Asset } from "../shared/assets";
import { annotationLocation, annotationNoteContent, type ReadingAnnotation, type AnnotationKind } from "../shared/annotations";
import { renderMystPreview, type PreviewAssets } from "../preview/mystPreview";
import type { Note } from "../shared/types";
import { emptyData, sha256, toBase64, type TabletData } from "./model";
import { LocalTabletStorage } from "./storage";
import { TabletEditor } from "./Editor";
import { BookNavigation } from "./BookNavigation";
import { LibraryNavigation } from "./LibraryNavigation";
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
const storage = new DirectoryStorage(new LocalTabletStorage());
const reason = (e: unknown) => e instanceof Error ? e.message : String(e);
interface OpenDocument { id: string; title: string; hash: string; version: number; format: "pdf" | "epub"; bytes: Uint8Array }
export function TabletApp() {
  const [data, setData] = useState<TabletData>(emptyData()), dataRef = useRef(data);
  const [loaded, setLoaded] = useState(false), [active, setActive] = useState(""), [tabs, setTabs] = useState<string[]>([]), [section, setSection] = useState("notes");
  const [notice, setNotice] = useState("Loading local workspace…"), [saved, setSaved] = useState(false), [locked, setLocked] = useState(false), lockedRef = useRef(false), [preview, setPreview] = useState(false), [revision, setRevision] = useState(0);
  const [document, setDocument] = useState<OpenDocument>(), [selection, setSelection] = useState<ReaderSelection>(), [jump, setJump] = useState<ReadingAnnotation>(), [assets, setAssets] = useState<PreviewAssets>({});
  const [panel, setPanel] = useState<"translation" | "sync" | "help" | undefined>(), [continuous, setContinuous] = useState(false), [source, setSource] = useState(""), [translated, setTranslated] = useState(""), [translating, setTranslating] = useState(false);
  const [endpoint, setEndpoint] = useState(localStorage.getItem("translation-endpoint") ?? "https://api.siliconflow.cn/v1/chat/completions"), [model, setModel] = useState(localStorage.getItem("translation-model") ?? ""), [key, setKey] = useState("");
  const [writingAction, setWritingAction] = useState<WritingAction>();
  const [action, setAction] = useState<AnnotationAction>();
  const [invitation, setInvitation] = useState(""), [connection, setConnection] = useState(offline);
  const sync = useRef<TabletConnection | undefined>(undefined), write = useRef<Promise<void>>(Promise.resolve()), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const assetInput = useRef<HTMLInputElement>(null), libraryInput = useRef<HTMLInputElement>(null), invitationInput = useRef<HTMLInputElement>(null);
  const note = data.notes.find(n => n.id === active), activeBook = getBookForNote(data.books, active);
  const isBookHome = !!activeBook && activeBook.pages[activeBook.homePageId].noteId === active;
  const freeze = (value: boolean) => { lockedRef.current = value; setLocked(value); };
  const persist = (snapshot: TabletData) => {
    const job = write.current.catch(() => {}).then(() => storage.save(snapshot)); write.current = job;
    void job.then(() => { if (dataRef.current === snapshot) setSaved(true); }).catch(e => { setSaved(false); setNotice("保存失败，当前内容仍保留在编辑器：" + reason(e)); }); return job;
  };
  const flush = async () => { if (!loaded) throw Error("工作目录尚未就绪"); clearTimeout(timer.current); await persist(dataRef.current); };
  const change = (next: TabletData) => {
    if (lockedRef.current) return;
    dataRef.current = next; setData(next); setSaved(false); clearTimeout(timer.current);
    timer.current = setTimeout(() => { void persist(next); }, 250);
  };
  useEffect(() => {
    let live = true;
    void (async () => {
      let value = await storage.load(), status = "离线笔记已就绪";
      if (storage.root) {
        try { value = await storage.refresh(); status = storage.warning || status; }
        catch (e) { status = "Library 刷新失败 · " + reason(e); }
      }
      if (!live) return;
      dataRef.current = value; setData(value);
      const first = value.notes[0]?.id;
      setActive(first ?? ""); setTabs(first ? [first] : []);
      setSection(first && getBookForNote(value.books, first) ? "books" : "notes");
      setLoaded(true); setSaved(true); setNotice(status);
    })().catch(e => { if (live) setNotice("本地数据读取失败，未覆盖原内容：" + reason(e)); });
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
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); void flush().catch(() => {}); }
      if (e.key.toLowerCase() === "z" && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target as HTMLElement)?.closest("input,textarea,[contenteditable=true]")) { e.preventDefault(); setContinuous(v => !v); }
    }; window.addEventListener("keydown", hotkey); return () => window.removeEventListener("keydown", hotkey);
  });
  const selected = (text: string) => { setSource(old => continuous && old ? old + "\n" + text : text); };
  const openNote = (id: string) => { setSection(getBookForNote(dataRef.current.books, id) ? "books" : "notes"); setActive(id); setTabs(t => t.includes(id) ? t : [...t, id]); setDocument(undefined); setSelection(undefined); };
  const addNote = (bookId?: string, parentPageId?: string) => {
    const current = dataRef.current, book = current.books.find(item => item.id === bookId);
    if (lockedRef.current || (bookId && !book) || (parentPageId && !book?.pages[parentPageId])) return;
    const section = !!book && !parentPageId;
    const n = createNote({ title: section ? "New Section" : book ? "Untitled Page" : "Untitled Note", content: section ? "# New Section\n" : "" });
    const books = book ? current.books.map(item => item.id === book.id ? addNoteToBook(book, n, { parentPageId, section }) : item) : current.books;
    change({ ...current, notes: [...current.notes, n], books }); openNote(n.id);
  };
  const applyWriting = async (parent: string) => {
    if (!writingAction || lockedRef.current) throw Error("请等待当前操作完成");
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
        const fallback = book ? book.pages[parentId || book.homePageId].noteId :
          tabs.filter(id => next.notes.some(n => n.id === id)).at(-1) ?? next.notes[0]?.id;
        if (fallback) openNote(fallback); else setActive("");
      }
    } finally { freeze(false); }
  };
  useEffect(() => {
    const ids = new Set(data.notes.map(n => n.id));
    setTabs(old => old.some(id => !ids.has(id)) ? old.filter(id => ids.has(id)) : old);
    if (active && !ids.has(active)) setActive("");
  }, [data.notes, active]);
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
  const imported = async (file: File, asDocument: boolean) => {
    if (lockedRef.current || !loaded) return;
    freeze(true);
    try {
      await flush();
      if (!file.size || file.size > MAX_ASSET_BYTES) throw Error("每个附件须在 1 字节至 100 MB 之间。");
      const bytes = new Uint8Array(await file.arrayBuffer()), hash = await sha256(bytes), ext = file.name.split(".").pop()?.toLowerCase() ?? "bin", now = new Date().toISOString();
      if (!/^[a-z0-9]{1,12}$/.test(ext)) throw Error("Unsupported filename extension");
      if (asDocument && !["pdf", "epub"].includes(ext)) throw Error("请选择 PDF 或 EPUB");
      await storage.putBlob(hash, bytes); let next = dataRef.current;
      if (asDocument) {
        if (!next.documents.some(d => d.sha256 === hash)) next = { ...next, documents: [...next.documents, { id: "import:" + hash + "." + ext, relativePath: "Imports/" + hash + "." + ext, sha256: hash, title: file.name.slice(0, 200), format: ext as "pdf" | "epub", source: "import", size: bytes.length, createdAt: now, version: 1 }] };
      } else {
        const asset: Asset = { id: hash + "." + ext, file: hash + "." + ext, name: file.name, size: bytes.length, mime: file.type || "application/octet-stream", createdAt: now, version: 1 };
        next = { ...next, assets: next.assets.some(a => a.id === asset.id) ? next.assets : [...next.assets, asset], notes: next.notes.map(n => n.id === active ? { ...n, content: n.content + "\n\n" + assetMarkdown(asset) + "\n", updatedAt: now } : n) };
      }
      await storage.save(next); dataRef.current = next; setData(next); setSaved(true); setRevision(n => n + 1); setNotice("文件已保存到本机");
    } finally { freeze(false); }
  };
  const openDocument = async (id: string) => {
    await flush(); const d = dataRef.current.documents.find(x => x.id === id); if (!d) return;
    const bytes = await storage.blob(d.sha256); if (!bytes) throw Error(storage.root ? "找不到原件，请在文件管理中恢复文件，或从 Library 删除条目" : "附件缺失，请重新同步");
    setDocument({ id, title: d.title, hash: d.sha256, version: d.version ?? 1, format: d.format, bytes }); setSelection(undefined); setJump(undefined);
  };
  const removeFile = async (id: string) => {
    if (lockedRef.current) throw Error("请等待当前操作完成。");
    // Lock before awaiting persistence; a sync cannot interleave with this metadata commit.
    freeze(true);
    try {
      await flush(); const next = removeLibraryItem(dataRef.current, id);
      await storage.save(next); dataRef.current = next; setData(next); setSaved(true);
      if (document?.id === id) { setDocument(undefined); setSelection(undefined); setJump(undefined); }
      setNotice(storage.warning || "文件已从 Library 删除");
    } finally { freeze(false); }
  };
  const annotate = (kind: AnnotationKind) => {
    if (!document || !selection) return;
    const now = new Date().toISOString();
    const annotation: ReadingAnnotation = { id: crypto.randomUUID(), documentId: document.id, fingerprint: document.hash,
      fileVersion: document.version, kind, color: "pink", quote: selection.text, comment: "", anchor: selection.anchor, createdAt: now, updatedAt: now };
    if (kind === "comment") { setAction({ mode: "create", annotation }); return; }
    change({ ...dataRef.current, annotations: [...dataRef.current.annotations, annotation] });
  };
  const applyAnnotation = async (comment: string) => {
    if (!action || lockedRef.current) throw Error("当前操作尚未完成");
    const current = dataRef.current, annotation = action.annotation;
    if (!current.documents.some(d => d.id === annotation.documentId && d.sha256 === annotation.fingerprint)) throw Error("原文已变化，请重新打开");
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
        if (!active && migrated.notes.length) openNote(migrated.notes[0].id);
      }
      if (operation === "choose" || operation === "refresh") {
        const next = await storage.refresh();
        dataRef.current = next; setData(next);
        if (document && !next.documents.some(d => d.id === document.id && d.sha256 === document.hash)) { setDocument(undefined); setSelection(undefined); }
        setNotice(storage.warning || (operation === "choose" ? storage.root : "Library 已刷新"));
      } else {
        const id = operation === "book" ? activeBook?.id : active;
        if (!id) throw Error("请先打开要导出的内容");
        const location = await exportWriting(dataRef.current, id, operation, storage);
        setNotice("已导出到 " + location);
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
  const translate = async () => {
    setTranslating(true); setTranslated("");
    try { localStorage.setItem("translation-endpoint", endpoint); localStorage.setItem("translation-model", model); const response = JSON.parse(await nativeCall("translate", { endpoint, model, key, text: source })); const text = response.choices?.[0]?.message?.content; if (typeof text !== "string" || !text.trim()) throw Error("翻译服务没有返回正文"); setTranslated(text); }
    catch (e) { setTranslated(reason(e)); } finally { setTranslating(false); }
  };
  useEffect(() => {
    if (!loaded || !storage.available) return;
    const client = new TabletConnection(storage, {
      flush, locked: value => {
        if (value && lockedRef.current) throw Error("本机文件操作尚未完成，请稍后同步");
        if (value) setWritingAction(undefined);
        freeze(value);
      },
      finished: async message => {
        const value = await storage.load();
        dataRef.current = value; setData(value); setSaved(true); setRevision(n => n + 1);
        setDocument(undefined); setSelection(undefined); setNotice(message);
      }
    }, state => { setConnection(state); if (state.connected) setInvitation(""); });
    sync.current = client; void client.start().catch(e => setNotice(reason(e)));
    return () => { client.close(); sync.current = undefined; };
  }, [loaded]);
  const run = (job: () => Promise<unknown>) => { void job().catch(e => setNotice(reason(e))); };
  const visibleNotes = data.notes.filter(n => !getBookForNote(data.books, n.id));
  const currentAnnotations = document ? data.annotations.filter(a => a.documentId === document.id && a.fingerprint === document.hash) : [];
  const html = note && preview ? renderMystPreview(note, data.notes, assets).html : "";
  return <div className="tablet-app">
    <header><strong>LanCarbon</strong><span>鸿蒙真机验证</span>{storage.available && <button disabled={locked} title={storage.root || undefined} onClick={() => storage.root && loaded ? setNotice(storage.root) : run(() => directoryJob("choose"))}>{storage.root && loaded ? "工作目录" : "选择工作目录"}</button>}<span className="save-status" role="status">{saved ? "已保存" : "保存中 / 尚未保存"}</span><button onClick={() => setPanel(panel === "help" ? undefined : "help")}>验收说明</button></header>
    <div className="tablet-body" inert={locked}><aside className="tablet-sidebar"><nav>{["notes", "books", "library"].map(s => <button key={s} className={section === s ? "selected" : ""} onClick={() => { setSection(s); if (s === "library" && storage.root) run(() => directoryJob("refresh")); }}>{s === "notes" ? "Notes" : s === "books" ? "Books" : "Library"}</button>)}</nav>
      {section === "books" ? <>
        <button disabled={!loaded || locked} onClick={addBook}>＋ New Book</button>
        <BookNavigation books={data.books} notes={data.notes} activeNoteId={document ? "" : active} onOpen={openNote} onAddPage={addNote} onAction={setWritingAction}/>
      </> : section === "notes" ? <>
        <button disabled={!loaded || locked} onClick={() => addNote()}>＋ New Note</button>
        <div className="item-list">{visibleNotes.map(n => <div className="writing-row" key={n.id}>
          <button className={`note-open ${n.id === active && !document ? "selected" : ""}`} onClick={() => openNote(n.id)}>{n.title || "Untitled Note"}</button>
          <WritingButton label={`删除 Note ${n.title || "Untitled Note"}`} onClick={() => setWritingAction({kind:"note", noteId:n.id})}/>
        </div>)}</div>
      </> : <><button disabled={!loaded || locked} onClick={() => libraryInput.current?.click()}>导入 PDF / EPUB</button>{storage.root && <button onClick={() => run(() => directoryJob("refresh"))}>刷新 Library</button>}<LibraryNavigation data={data} activeId={document?.id} onOpen={id => run(() => openDocument(id))} onRemove={removeFile} onNote={openNote}/></>}
      <footer><button onClick={() => setPanel(panel === "translation" ? undefined : "translation")}>Translate</button><button onClick={() => setPanel(panel === "sync" ? undefined : "sync")}>Devices / Sync</button></footer>
    </aside><main><div className="tablet-tabs">{tabs.filter(id => data.notes.some(n => n.id === id)).map(id => {
      const title = data.notes.find(n => n.id === id)!.title || "Untitled";
      return <div key={id} className={`tablet-tab ${id === active && !document ? "selected" : ""}`}>
        <button className="tablet-tab-open" aria-current={id === active && !document ? "page" : undefined} title={title} onClick={() => openNote(id)}>{title}</button>
        <button className="tablet-tab-close" aria-label={`关闭 ${title} 标签`} onClick={() => { const remaining = tabs.filter(t => t !== id); setTabs(remaining); if (active === id) { const next = remaining.at(-1); if (next) openNote(next); else setActive(""); } }}>×</button>
      </div>;
    })}</div>
      {document ? <><div className="content-toolbar"><strong>{document.title}</strong>{(["highlight", "underline", "comment"] as AnnotationKind[]).map(kind => <button key={kind} disabled={!selection || locked} onClick={() => annotate(kind)}>{kind}</button>)}</div><TabletReader onPageChange={() => setSelection(undefined)} key={document.id + revision} bytes={document.bytes} format={document.format} annotations={currentAnnotations} jump={jump} onSelection={value => { setSelection(value); selected(value.text); }}/><details className="annotation-list"><summary>Annotations ({currentAnnotations.length})</summary><button onClick={() => { const n = createNote({ title: document.title.slice(0, 90) + " · 批注", content: annotationNoteContent(document.title, document.id, currentAnnotations, new Date().toISOString()) }); change({ ...dataRef.current, notes: [...dataRef.current.notes, n] }); openNote(n.id); }}>Export to Note</button>{currentAnnotations.map(a => <div key={a.id}><button onClick={() => setJump({ ...a })}>{annotationLocation(a)}</button><button onClick={() => setAction({ mode: "edit", annotation: a })}>Edit</button><button onClick={() => setAction({ mode: "delete", annotation: a })}>Delete</button><blockquote>{a.quote}</blockquote><p>{a.comment}</p></div>)}</details></> : note ? <><div className="writing-location" aria-label="当前位置">{activeBook ? <><span>Books</span><span aria-hidden="true">/</span><strong>{activeBook.settings.title || "Untitled Book"}</strong><span aria-hidden="true">/</span><span>{isBookHome ? "首页" : "页面"}</span></> : <span>Notes</span>}</div><div className="content-toolbar"><input aria-label={isBookHome ? "Book title" : "Note title"} maxLength={120} value={note.title} onChange={e => editNote({ title: e.target.value })}/><button onClick={() => setPreview(v => !v)}>{preview ? "Edit" : "Preview"}</button><button onClick={() => assetInput.current?.click()}>附件 / 图片</button><button onClick={() => run(flush)}>保存</button>{storage.available && <button onClick={() => run(() => directoryJob("note"))}>导出 {activeBook ? "页面" : "Note"}</button>}{activeBook && storage.available && <button onClick={() => run(() => directoryJob("book"))}>导出 Book</button>}</div>{preview ? <article className="tablet-preview" onMouseUp={() => { const text = window.getSelection()?.toString(); if (text) selected(text); }} onClick={e => { const link = (e.target as HTMLElement).closest("a"); if (link) e.preventDefault(); }} dangerouslySetInnerHTML={{ __html: html }}/> : <TabletEditor key={note.id + revision} id={note.id + revision} value={note.content} onChange={content => editNote({ content })} onSelection={selected}/>}</> : <div className="empty-state"><h1>开始记笔记</h1><p>创建 Note 或 Book，或者从 Library 导入 PDF、EPUB。</p><p>本机内容可离线编辑；翻译和同步需要连接。</p></div>}
    </main>{panel && <aside className="tablet-panel"><div className="panel-heading"><strong>{panel === "translation" ? "Translation" : panel === "sync" ? "Device sync" : "验收说明"}</strong><button onClick={() => setPanel(undefined)}>×</button></div>{panel === "translation" ? <><label><input type="checkbox" checked={continuous} onChange={e => setContinuous(e.target.checked)}/> Continuous translation (Z)</label><textarea aria-label="Translation source" placeholder="选择正文，或粘贴待翻译内容" maxLength={20000} value={source} onChange={e => setSource(e.target.value)}/><button onClick={() => setSource("")}>清空选文</button><details><summary>翻译设置</summary><label>HTTPS 接口<input value={endpoint} onChange={e => setEndpoint(e.target.value)}/></label><label>模型 ID<input value={model} onChange={e => setModel(e.target.value)}/></label><label>API Key<input type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)}/></label><p>验证版密钥仅保留到退出应用，不参与同步。</p></details><button disabled={translating || !source.trim() || !key || !model} onClick={() => void translate()}>{translating ? "翻译中…" : "翻译"}</button><div className="translation-output">{translated}</div></> : panel === "sync" ? <>{connection.host ? <p>已配对电脑 · {connection.host}</p> : <><button disabled={connection.connecting || !loaded} onClick={() => invitationInput.current?.click()}>导入电脑邀请文件</button><textarea aria-label="Pairing invitation" placeholder="或粘贴配对邀请" value={invitation} onChange={e => setInvitation(e.target.value)}/></>}
      <p role="status">{connection.connected ? "Connected" : connection.connecting ? "正在连接…" : connection.error || "未连接"}</p>
      {!connection.connected && <button disabled={locked || connection.connecting || !loaded || (!connection.host && !invitation.trim())} onClick={() => run(async () => { await sync.current?.connect(invitation || undefined); })}>连接</button>}
      <button disabled={!connection.connected || locked} onClick={() => run(async () => { await sync.current?.trigger(); })}>Sync now</button>
      {connection.connected && <button disabled={locked} onClick={() => run(async () => { await sync.current?.pause(); })}>断开</button>}
      {connection.host && <button disabled={locked || connection.connecting} onClick={() => run(async () => { await sync.current?.forget(); setInvitation(""); })}>忘记配对</button>}</> : <><p>系统说明，请勿编辑。升级会更新此说明。用户笔记与附件单独保存在本机。</p><p>System guide: do not edit. Upgrades replace this guide. LanCarbon is not responsible for loss of edits to this system guide.</p><ol><li>创建中文 Note，插入图片，保存后关闭并重开。</li><li>打开 Book，通过 ＋ Section 新建章节，通过 ＋ Child Page 建立子页。点击导出 Book 后，在工作目录的 Exports 中查看全书。</li><li>Library 的 Imports 存放导入的 PDF / EPUB；展开 assets 查看笔记图片和附件。修改 Markdown 引用的方括号文字会更新附件显示名，链接地址保持不变。文件行右侧垃圾桶用于删除；仍被引用时先按提示移除引用，删除会在下次同步时传到对端。</li><li>导入 PDF / EPUB，选字、批注；跨页选文后翻译。</li><li>与 Windows 双向同步，检查图片、文档及批注。</li><li>断网修改、重新连接同步，检查两边的冲突副本。</li></ol><p>尚未完成鸿蒙真机验收。请保留电脑端原数据及备份。备份工作目录时，请一起复制 Data 和 Library。</p><p>在 Annotations 中选择位置可回到 PDF 或 EPUB 的标记。</p></>}</aside>}</div>
    {writingAction && <WritingDialog data={data} action={writingAction} apply={applyWriting} close={() => setWritingAction(undefined)}/>}
    {action && <AnnotationDialog action={action} apply={applyAnnotation} close={() => setAction(undefined)}/>}
    <div className="tablet-status" role="status">{notice}</div>
    <input hidden ref={assetInput} type="file" onChange={e => { const file = e.target.files?.[0]; if (file) run(() => imported(file, false)); e.target.value = ""; }}/>
    <input hidden ref={libraryInput} type="file" accept=".pdf,.epub" onChange={e => { const file = e.target.files?.[0]; if (file) run(() => imported(file, true)); e.target.value = ""; }}/>
    <input hidden ref={invitationInput} type="file" accept=".json" onChange={e => { const file = e.target.files?.[0]; if (file) run(async () => { if (file.size > 20000) throw Error("Invalid invitation file"); const text = await file.text(); setInvitation(text); await sync.current?.connect(text); }); e.target.value = ""; }}/>
    {locked && <div className="tablet-lock" role="alertdialog" aria-modal="true" aria-label="文件操作"><p>正在处理…</p></div>}
  </div>;
}
