import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { resourceUsages, type ResourceUsage } from "../shared/assets";
import { isDocumentFormat, LibraryImportLimit, folderLocation, materialEntry, type LibraryBatchResult, type LibraryCollection, type LibraryEntry, type LibraryFolder, type LibraryFormat, type LibraryImportItem, type LibraryImportResult } from "../shared/library";
import type { Book, Note, WorkspaceFile } from "../shared/types";
import { requestPdfReading } from "../shared/pdfReader";
import { ResourceRenameDialog } from "./ResourceRenameDialog";
import { LibraryFolderDialog, LibraryDeleteFolderDialog, LibraryMoveDialog, LibraryBatchMoveDialog, LibraryVersionsDialog } from "./LibraryDialogs";
import { ThemedSelect } from "./ThemedSelect";
import { SidebarIcon, DeleteIcon } from "./Icons";
import { ChatIcon } from "./ChatIcon";
import { WorkspaceIcon } from "./WorkspaceIcon";
import "../library-selection.css";
const typeLabels: Record<LibraryFormat, string> = { pdf: "PDF", epub: "EPUB", pptx: "PPTX", image: "Image", attachment: "Attachment" };
const sizeLabel = (bytes: number) => bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${(bytes / 1024).toFixed(1)} KB`;
export function LibraryWorkspace({ notes, books, collection, onCollectionChange, folderId = null, onFolderChange, onFoldersChange, selectedId, onSelect, onNavigate, onOpenSidebar, beforeChange, onResourcesChanged }: {
  notes: Note[]; books: Book[]; collection: LibraryCollection; onCollectionChange(value: LibraryCollection): void;
  folderId?: string | null; onFolderChange?(id: string | null): void; onFoldersChange?(folders: LibraryFolder[]): void;
  selectedId: string | null; onSelect(id: string): void; onNavigate(usage: ResourceUsage): void; onOpenSidebar(): void;
  beforeChange?(): Promise<void>; onResourcesChanged?(workspace: WorkspaceFile): void;
}) {
  const api = window.notesDesktop.library;
  const [entries, setEntries] = useState<LibraryEntry[]>([]), [folders, setFolders] = useState<LibraryFolder[]>([]);
  const [query, setQuery] = useState(""), [format, setFormat] = useState("all"), [sort, setSort] = useState("created");
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [failures, setFailures] = useState<Array<{ name: string; error: string }>>([]), [report, setReport] = useState<LibraryImportItem[]>([]), [editErrors, setEditErrors] = useState<string[]>([]);
  const [loading, setLoading] = useState(true), [importing, setImporting] = useState(false), [dragging, setDragging] = useState(false), [newFolder, setNewFolder] = useState(false);
  const [renaming, setRenaming] = useState<LibraryEntry | null>(null), [moving, setMoving] = useState<{ entry: LibraryEntry; target?: string | null } | null>(null), [versionEntry, setVersionEntry] = useState<LibraryEntry | null>(null);
  const [editingFolder,setEditingFolder]=useState<LibraryFolder|null>(null),[deletingFolder,setDeletingFolder]=useState<LibraryFolder|null>(null);
  const [checked, setChecked] = useState<string[]>([]), [busy, setBusy] = useState(false), [batchMoving, setBatchMoving] = useState(false);
  const [batchMode, setBatchMode] = useState(false);
  const anchor = useRef<string | null>(null);
  const batchLock = useRef(false), selectAll = useRef<HTMLInputElement>(null);
  const importLock = useRef(false), dragDepth = useRef(0);
  const reload = useCallback(async () => {
    if (api) { const result = await api.list(); if (!result.ok) throw Error(result.error); setFolders(result.folders ?? []); onFoldersChange?.(result.folders ?? []); setEditErrors(result.editErrors ?? []); return result.entries; }
    if (!window.notesDesktop.assets) return [];
    const result = await window.notesDesktop.assets.list(); if (!result.ok) throw Error(result.error); return result.assets.map(materialEntry);
  }, [api, onFoldersChange]);
  useEffect(() => {
    let disposed = false;
    const refresh = () => { void reload().then(entries => { if (!disposed) setEntries(entries); }).catch(error => { if (!disposed) setError(String(error)); }).finally(() => { if (!disposed) setLoading(false); }); };
    refresh(); const unsubscribe = api?.onChanged?.(refresh); window.addEventListener("focus", refresh);
    return () => { disposed = true; unsubscribe?.(); window.removeEventListener("focus", refresh); };
  }, [reload, api]);
  useEffect(() => { if (!loading && folderId && !folders.some(folder => folder.id === folderId)) onFolderChange?.(null); }, [loading, folderId, folders, onFolderChange]);
  const usages = useMemo(() => resourceUsages(notes, books), [notes, books]);
  const usageMap = useMemo(() => { const map = new Map<string, ResourceUsage[]>(); for (const usage of usages) { const group = map.get(usage.id) ?? []; group.push(usage); map.set(usage.id, group); } return map; }, [usages]);
  const refs = (entry: LibraryEntry) => usageMap.get(entry.assetId ?? entry.id) ?? [];
  const collected = entries.filter(entry => collection === "all" || collection === "materials" && entry.source === "existing-resource" || collection === "imports" && entry.source === "import" && (!!query || (entry.folderId ?? null) === folderId));
  const visible = collected.filter(entry => entry.name.toLocaleLowerCase().includes(query.toLocaleLowerCase()) && (format === "all" || entry.format === format)).sort((a, b) => sort === "name" ? a.name.localeCompare(b.name, undefined, { numeric: true }) : b.createdAt.localeCompare(a.createdAt) || a.name.localeCompare(b.name));
  const selectable = visible.filter(entry => !entry.systemManaged);
  const checkedIds = new Set(checked);
  const checkedEntries = selectable.filter(entry => checkedIds.has(entry.id));
  const selecting = batchMode || checkedEntries.length > 0;
  const selectionDisabled = !api || loading || busy || importing;
  const canMove = checkedEntries.length > 0 && checkedEntries.every(entry => entry.source === "import");
  const clearChecks = useCallback(() => { anchor.current = null; setChecked([]); }, []);
  useEffect(clearChecks, [clearChecks, query, format, collection, folderId]);
  useEffect(() => {
    const eligible = new Set(entries.filter(entry => !entry.systemManaged).map(entry => entry.id));
    setChecked(previous => previous.filter(id => eligible.has(id)));
    if (anchor.current && !eligible.has(anchor.current)) anchor.current = null;
  }, [entries]);
  useEffect(() => { if (selectAll.current) selectAll.current.indeterminate = checkedEntries.length > 0 && checkedEntries.length < selectable.length; }, [checkedEntries.length, selectable.length, selecting]);
  useEffect(() => {
    if (selectionDisabled) return;
    const shortcut = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.altKey) return;
      const all = (event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "a";
      if (!(all && selectable.length) && !(event.key === "Escape" && selecting)) return;
      const target = event.target;
      if (!(target instanceof Element) || target.closest("textarea,input:not([type=checkbox]),select,[contenteditable=true],[role=combobox],.modal-backdrop,dialog")) return;
      // The Library stays mounted behind the document reader and modal dialogs.
      if (document.querySelector(".app-shell.reader-active, .app-shell[inert], dialog[open], .modal-backdrop, .themed-select-popup")) return;
      if (target !== document.body && !target.closest(".library-workspace, .library-sidebar, .workspace-tabs [aria-current=page], .reader-workspace-tab")) return;
      event.preventDefault();
      if (all) setChecked(selectable.map(entry => entry.id));
      else { clearChecks(); setBatchMode(false); }
    };
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [clearChecks, selectable, selecting, selectionDisabled]);
  const pick = (entry: LibraryEntry, event: Pick<ReactMouseEvent, "ctrlKey" | "metaKey" | "shiftKey">, checkbox = false) => {
    if (busy) return;
    const additive = event.ctrlKey || event.metaKey;
    if (!checkbox && !batchMode && !additive && !event.shiftKey) {
      if (selecting) clearChecks();
      anchor.current = entry.systemManaged ? null : entry.id;
      onSelect(entry.id);
      return;
    }
    if (selectionDisabled || entry.systemManaged) return;
    const start = selectable.findIndex(item => item.id === anchor.current);
    if (event.shiftKey && start !== -1) {
      const end = selectable.indexOf(entry);
      const range = selectable.slice(Math.min(start, end), Math.max(start, end) + 1).map(item => item.id);
      setChecked(additive ? Array.from(new Set([...checked, ...range])) : range);
      return;
    }
    // A normal row click previews a single file. The first Ctrl-click extends that selection.
    const next = new Set(checked);
    if (!checkbox && additive && !selecting && start !== -1) next.add(selectable[start].id);
    if (next.has(entry.id)) next.delete(entry.id); else next.add(entry.id);
    anchor.current = next.size ? entry.id : null;
    setChecked([...next]);
  };
  const selected = collected.find(entry => entry.id === selectedId), selectedUsages = selected ? refs(selected) : [];
  const destination = collection === "imports" ? folderId : null;
  const currentFolder = destination ? folders.find(folder=>folder.id===destination) : undefined;
  const collectionTitle = currentFolder?.name ?? (collection === "imports" ? "Imports" : collection === "materials" ? "Source materials" : "All files");
  const action = async (request: () => Promise<{ ok: boolean; error?: string }>) => { setError(""); try { const result = await request(); if (!result.ok) setError(result.error ?? "Unable to complete this action"); } catch (error) { setError(String(error)); } };
  const locate = (entry: LibraryEntry) => { onCollectionChange(entry.source === "import" ? "imports" : "materials"); onFolderChange?.(entry.folderId ?? null); onSelect(entry.id); setQuery(""); setFormat("all"); };
  const importDocuments = async (request: () => Promise<LibraryImportResult>) => {
    if (importLock.current) return;
    importLock.current = true; setImporting(true); setError(""); setNotice(""); setFailures([]); setReport([]);
    try {
      const result = await request(); if (!result.ok) { if (!result.canceled) setError(result.error); return; }
      const { items, failures } = result.batch; setFailures(failures); setReport(items); setEntries(await reload());
      const counts = { imported: 0, existing: 0, repaired: 0 }; for (const item of items) counts[item.status]++;
      setNotice([counts.imported && `${counts.imported} imported`, counts.existing && `${counts.existing} already in Library`, counts.repaired && `${counts.repaired} repaired`].filter(Boolean).join(" · ") + (items.length ? "." : ""));
      const last = items.at(-1)?.entry; if (last) locate(last);
    } catch (error) { setError(error instanceof Error ? error.message : String(error)); } finally { importLock.current = false; setImporting(false); }
  };
  const open = (entry: LibraryEntry) => { if (api && !entry.missing && !entry.syncError) { if (isDocumentFormat(entry.format) && window.notesDesktop.reader) requestPdfReading(entry.id); else void action(() => api.open(entry.id)); } };
  const updateEntry = (next: LibraryEntry) => setEntries(current => current.map(entry => entry.id === next.id ? { ...entry, ...next } : entry));
  const completeBatch = async (batch: LibraryBatchResult, verb: string) => {
    setNotice(`${batch.items.length} ${verb}${batch.failures.length ? ` · ${batch.failures.length} failed` : ""}.`);
    setFailures(batch.failures); setEntries(await reload());
  };
  const removeFiles = async (ids: string[]) => {
    if (!api || batchLock.current) return;
    batchLock.current = true; setBusy(true); setError(""); setNotice(""); setFailures([]);
    try {
      await beforeChange?.(); const result = await api.remove(ids); if (!result.ok) throw Error(result.error);
      if (result.removed) { if (result.workspace) onResourcesChanged?.(result.workspace); setChecked(previous => previous.filter(id => !result.ids.includes(id))); setNotice(`${result.ids.length} deleted.`); setError(result.warning ?? ""); setEntries(await reload()); }
    } catch (error) { setError(error instanceof Error ? error.message : String(error)); }
    finally { batchLock.current = false; setBusy(false); }
  };
  const exportFiles = async () => {
    if (!api || batchLock.current) return;
    batchLock.current = true; setBusy(true); setError(""); setFailures([]);
    try { const result = await api.exportMany(checkedEntries.map(entry => entry.id)); if (!result.ok) throw Error(result.error); if (!result.canceled) await completeBatch(result.batch, "exported"); }
    catch (error) { setError(error instanceof Error ? error.message : String(error)); }
    finally { batchLock.current = false; setBusy(false); }
  };
  return <section className={`editor-panel foundation-panel library-workspace${selecting ? " library-selecting" : ""}${dragging ? " library-dragging" : ""}`} aria-label="Library workspace"
    onDragEnter={event => { if (Array.from(event.dataTransfer.types).includes("Files")) { event.preventDefault(); dragDepth.current++; setDragging(true); } }} onDragOver={event => { if (Array.from(event.dataTransfer.types).includes("Files")) { event.preventDefault(); event.dataTransfer.dropEffect = importing ? "none" : "copy"; } }} onDragLeave={event => { event.preventDefault(); dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragging(false); }} onDrop={event => { event.preventDefault(); dragDepth.current = 0; setDragging(false); const files = Array.from(event.dataTransfer.files); if (files.length && api) void importDocuments(() => api.importFiles(files, destination)); }}>
    <article className="foundation-content library-content">
      <header className="library-catalog-heading">
        <button className="icon-button mobile-menu" title="Show sidebar" aria-label="Open workspace list" onClick={onOpenSidebar}><SidebarIcon/></button>
        <div className="library-overview"><h1>{collectionTitle}</h1>{currentFolder && <small>{folderLocation(folders, currentFolder.parentId)}</small>}</div>
        <div className="library-toolbar-actions">
          {window.notesDesktop.foundation && <button className="library-action-icon" aria-label="Open Library folder" title="Open Library folder" onClick={() => void action(() => window.notesDesktop.foundation!.openLibrary())}><WorkspaceIcon name="folder"/></button>}
          <button className="toolbar-text-button" disabled={!api || loading || importing || busy} onClick={() => setNewFolder(true)}><WorkspaceIcon name="plus"/>New folder</button>
          <button className="library-import-button" disabled={!api || importing || loading || busy} onClick={() => api && void importDocuments(() => api.choose(destination))}><WorkspaceIcon name="download"/>{importing ? "Importing…" : "Import documents"}</button>
        </div>
      </header>
      {currentFolder && <div className="library-folder-actions"><button className="toolbar-text-button" disabled={!api || currentFolder.missing} onClick={()=>setEditingFolder(currentFolder)}>Rename folder</button><button className="toolbar-text-button" disabled={!api || currentFolder.missing} onClick={()=>setDeletingFolder(currentFolder)}>Delete folder</button>{currentFolder.missing && <span>Folder missing on disk</span>}</div>}
      <div className="library-filters"><label className="library-search">Find a resource<input type="search" aria-label="Find Library resource" value={query} disabled={busy} onChange={event => setQuery(event.target.value)} placeholder="File name" /></label><label>File type<ThemedSelect disabled={busy} label="Library file type" value={format} options={[{ value: "all", label: "All types" }, ...Object.entries(typeLabels).map(([value, label]) => ({ value, label }))]} onChange={setFormat}/></label><label>Sort by<ThemedSelect disabled={busy} label="Sort Library" value={sort} options={[{ value: "created", label: "Date added" }, { value: "name", label: "Name (A–Z)" }]} onChange={setSort}/></label></div>
      {error && <p role="alert" className="foundation-error">{error}</p>}{notice && <div className="library-import-notice"><span role="status">{notice}</span><button className="text-button" aria-label="Dismiss import report" onClick={() => { setNotice(""); setReport([]); setFailures([]); }}>Dismiss</button></div>}
      {!!report.length && <details className="library-import-report" open={report.some(item => item.status !== "imported" || item.numbered)}><summary>Import details</summary><div>{report.map((item, index) => <p key={index}><span>{item.incomingName ?? item.entry.name} → <strong>{item.entry.name}</strong> · {item.entry.location ?? "Imports"}{item.status === "existing" ? ` · Already exists${item.matchedVersion ? ` as version ${item.matchedVersion}` : ""}` : item.numbered ? " · Renamed to keep both" : item.status === "repaired" ? " · Repaired" : " · Imported"}{item.matchedVersion && item.matchedVersion !== item.entry.version ? ` (current: version ${item.entry.version})` : ""}</span><button className="text-button" onClick={() => locate(item.entry)}>Locate</button>{item.status === "existing" && item.entry.source === "import" && (item.entry.folderId ?? null) !== (item.targetFolderId ?? null) && <button className="text-button" onClick={() => setMoving({ entry: item.entry, target: item.targetFolderId ?? null })}>Move to {folderLocation(folders, item.targetFolderId)}</button>}</p>)}</div></details>}
      {!!failures.length && <div role="alert" className="library-import-failures"><strong>{failures.length} file{failures.length === 1 ? "" : "s"} could not be processed</strong>{failures.map((failure, index) => <p key={index}>{failure.name}: {failure.error}</p>)}</div>}
      {!!editErrors.length && <details className="library-import-failures" open><summary>Library needs attention</summary>{editErrors.map((message, index) => <p key={index}>{message}</p>)}</details>}
      <div className="library-heading">
        {selecting ? (
          <div className="library-batch-toolbar" role="group" aria-label="Library selection">
            <label className="library-check-all" title="Select visible files (Ctrl+A)">
              <input ref={selectAll} type="checkbox" aria-label="Select all visible Library files" aria-keyshortcuts="Control+A"
                disabled={selectionDisabled || !selectable.length} checked={!!selectable.length && checkedEntries.length === selectable.length}
                onChange={event => event.target.checked ? setChecked(selectable.map(entry => entry.id)) : clearChecks()}/>
              <span>Select visible</span>
            </label>
            <span className="library-selection-count" role="status">{checkedEntries.length} selected</span>
            {!!checkedEntries.length && <>
              <button className="toolbar-text-button library-clear" aria-label="Clear selection" title="Clear selection" disabled={selectionDisabled} onClick={clearChecks}>Clear</button>
              <div className="library-batch-actions">
                <button className="toolbar-text-button" aria-label="Move selected" disabled={selectionDisabled || !canMove}
                  title={canMove ? "Move selected files" : "Only imported originals can be moved"} onClick={() => setBatchMoving(true)}>
                  <WorkspaceIcon name="move"/><span>Move</span>
                </button>
                <button className="toolbar-text-button" aria-label="Export selected" title="Export selected files" disabled={selectionDisabled} onClick={() => void exportFiles()}>
                  <WorkspaceIcon name="download"/><span>Export</span>
                </button>
                <button className="toolbar-text-button danger-text" aria-label="Delete selected" title="Delete selected files"
                  disabled={selectionDisabled} onClick={() => void removeFiles(checkedEntries.map(entry => entry.id))}>
                  <DeleteIcon/><span>Delete</span>
                </button>
              </div>
            </>}
          </div>
        ) : <span>{query || format !== "all" ? `${visible.length} of ` : ""}{collected.length} files</span>}
        <div className="library-list-actions">
          <button className="text-button" disabled={selectionDisabled} aria-pressed={selecting}
            aria-label={selecting ? "Exit selection" : "Batch select"}
            title={selecting ? "Exit selection (Esc)" : "Batch select (Ctrl+click or Shift+click)"}
            onClick={() => { clearChecks(); setBatchMode(!selecting); }}>
            {selecting ? <span aria-hidden="true">×</span> : "Batch select"}
          </button>
          <button className="text-button" aria-label="Refresh Library" disabled={selectionDisabled} onClick={() => void action(async () => { setEntries(await reload()); return { ok: true }; })} title="Refresh Library"><ChatIcon name="retry"/></button>
        </div>
      </div>
      <div className="library-column-heading" aria-hidden="true">
        <span/><span>File name</span><span className="library-size">Size</span><span className="library-reference-column">References</span><span>Actions</span>
      </div>
      <div className="library-resource-list" role="region" aria-label="Library files" aria-busy={loading}>
        {loading ? <div className="library-skeleton" role="status" aria-label="Loading resources">
          {[0, 1, 2, 3].map(key => <div key={key}/>)}
        </div> : visible.map(entry => (
          <div className={`library-resource${entry.id === selectedId ? " selected" : ""}${checkedIds.has(entry.id) && !entry.systemManaged ? " is-checked" : ""}`}
            data-resource-id={entry.id} key={entry.id}
            onClick={event => { if (!(event.target as Element).closest(".library-row-actions")) pick(entry, event); }}
            onDoubleClick={event => {
              if (!busy && !batchMode && !event.ctrlKey && !event.metaKey && !event.shiftKey && !(event.target as Element).closest(".library-row-actions, .library-file-check")) open(entry);
            }}>
            <input className={selecting ? "library-file-check library-check" : "library-file-check"} type="checkbox"
              aria-label={`Select ${entry.name}`} disabled={selectionDisabled || entry.systemManaged}
              title={entry.systemManaged ? "Built-in tutorial resource" : "Select file (Shift+click for a range)"}
              checked={checkedIds.has(entry.id) && !entry.systemManaged}
              onClick={event => event.stopPropagation()} onChange={event => pick(entry, event.nativeEvent as MouseEvent, true)}/>
            <button className="library-select" disabled={busy} aria-label={entry.name} aria-pressed={entry.id === selectedId}
              title={`${entry.name} · ${entry.location ?? "Source materials"}`}>
              <span className="library-file-kind" data-format={entry.format} aria-hidden="true">{entry.name.split(".").pop()?.toUpperCase().slice(0, 6) ?? "FILE"}</span>
              <span className="library-file-label"><strong>{entry.name}</strong><small>{entry.location ?? "Source materials"}</small></span>
              {entry.missing ? <span className="library-missing" title={entry.syncError}>Missing</span> : entry.syncError && <span className="library-missing" title={entry.syncError}>Changed</span>}
            </button>
            <span className="library-size">{sizeLabel(entry.size)}</span>
            <span className="library-reference-column">{refs(entry).length}</span>
            <div className="library-row-actions">{api && <button disabled={busy || entry.missing || !!entry.syncError} aria-label={`Open ${entry.name}`} title={isDocumentFormat(entry.format) ? "Read in LanCarbon" : "Open with your default app"} onClick={event => { event.stopPropagation(); open(entry); }}>Open</button>}<button disabled={busy || entry.missing || !api && !window.notesDesktop.assets?.reveal} aria-label={`Open folder for ${entry.name}`} title="Open containing folder" onClick={event => { event.stopPropagation(); void action(() => api ? api.reveal(entry.id) : window.notesDesktop.assets!.reveal!(entry.id)); }}><WorkspaceIcon name="folder"/></button>{api && entry.source === "import" && <button disabled={busy} aria-label={`Move ${entry.name}`} title="Move file" onClick={event => { event.stopPropagation(); setMoving({ entry }); }}><WorkspaceIcon name="move"/></button>}<button disabled={busy || entry.systemManaged || !api && !window.notesDesktop.assets?.rename} aria-label={`Rename ${entry.name}`} title={entry.systemManaged ? "Built-in tutorial resource" : "Rename resource"} onClick={event => { event.stopPropagation(); onSelect(entry.id); setRenaming(entry); }}><WorkspaceIcon name="rename"/></button>{api && <button className="danger-text" disabled={busy || importing || entry.systemManaged} aria-label={`Delete ${entry.name}`} title="Delete file" onClick={event => { event.stopPropagation(); void removeFiles([entry.id]); }}><DeleteIcon/></button>}</div>
          </div>
        ))}
        {!loading && !visible.length && <div className="library-empty">{query || format !== "all" ? "No matching resources." : collection === "materials" ? "Attachments and images added while writing appear here." : "Import PDF, EPUB or PPTX documents, or drop them here."}</div>}</div><p className="library-drop-hint">Drop PDF / EPUB / PPTX files here · Up to {LibraryImportLimit.MaxFiles} files, 100 MB each · Local copies</p>
      {selected && <section className="library-detail" aria-label="Selected resource"><div className="library-detail-heading"><h2 title={selected.name}>{selected.name}</h2>{api && <><button className="toolbar-text-button" disabled={selected.missing || !!selected.syncError} title={isDocumentFormat(selected.format) ? "Read in LanCarbon" : "Open with your default app"} onClick={() => open(selected)}>Open</button><button className="toolbar-text-button" onClick={() => setVersionEntry(selected)}>Versions</button></>}<button className="toolbar-text-button" disabled={selected.missing || !!selected.syncError} onClick={() => void action(() => api ? api.saveCopy(selected.id) : window.notesDesktop.assets!.saveCopy(selected.id))}>Save a copy</button></div><p className="library-resource-meta">{selected.location ?? (selected.source === "import" ? "Imports" : "Source materials")} · {typeLabels[selected.format]} · {sizeLabel(selected.size)} · Version {selected.version ?? 1}</p><div className="library-reference-list">{selectedUsages.map((usage, index) => <button key={index} className="library-reference" onClick={() => onNavigate(usage)}>{usage.location} / {usage.title}{usage.line ? ` · line ${usage.line}` : ""}<span aria-hidden="true">↗</span></button>)}{!selectedUsages.length && <p>No current references.</p>}</div></section>}
    </article>{dragging && <div className="library-drop-overlay" aria-hidden="true"><strong>Import to Library</strong><span>Drop PDF, EPUB or PPTX documents</span></div>}
    {batchMoving && <LibraryBatchMoveDialog entries={checkedEntries} folders={folders} onClose={() => setBatchMoving(false)} onMoved={async batch => { await completeBatch(batch, "moved"); setChecked(batch.failures.map(item => item.id)); setBatchMoving(false); }}/>}
    {editingFolder && <LibraryFolderDialog folders={folders} parentId={editingFolder.parentId} folder={editingFolder} onClose={()=>setEditingFolder(null)} onCreated={async()=>{setEntries(await reload());setEditingFolder(null);}}/>}{deletingFolder && <LibraryDeleteFolderDialog folder={deletingFolder} folders={folders} onClose={()=>setDeletingFolder(null)} onDeleted={async parent=>{setEntries(await reload());setDeletingFolder(null);onFolderChange?.(parent);}}/>}
    {renaming && <ResourceRenameDialog asset={renaming} onClose={() => setRenaming(null)} onSave={async name => { if (api) { const result = await api.rename(renaming.id, name); if (!result.ok) throw Error(result.error); updateEntry(result.entry); } else { const result = await window.notesDesktop.assets!.rename!(renaming.id, name); if (!result.ok) throw Error(result.error); updateEntry(materialEntry(result.asset)); } setRenaming(null); }}/>} {newFolder && <LibraryFolderDialog folders={folders} parentId={destination} onClose={() => setNewFolder(false)} onCreated={async folder => { setEntries(await reload()); setNewFolder(false); onCollectionChange("imports"); onFolderChange?.(folder.id); setQuery(""); }}/>} {moving && <LibraryMoveDialog entry={moving.entry} folders={folders} initialTarget={moving.target} onClose={() => setMoving(null)} onMoved={async next => { setEntries(await reload()); setMoving(null); locate(next); setReport([]); setNotice(`Moved to ${next.location}.`); }}/>} {versionEntry && <LibraryVersionsDialog entry={versionEntry} onClose={() => setVersionEntry(null)}/>}
  </section>;
}
