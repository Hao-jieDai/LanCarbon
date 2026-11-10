import { useLayoutEffect, useMemo, useRef, type RefObject, type CSSProperties } from "react";
import { folderLocation, libraryFormat, orderedFolders, type LibraryCollection, type LibraryFolder, type LibraryFormat } from "../shared/library";
import type { TabletData } from "./model";
import { WritingButton } from "./WritingButton";

export interface LibraryLocation { collection: LibraryCollection; folderId: string | null }
interface Filters { query: string; format: string; sort: string }
export const defaultFilters: Filters = { query: "", format: "all", sort: "created" };
const collections = { all: "All files", imports: "Imports", materials: "Source materials" };
const formats: Record<LibraryFormat, string> = { pdf: "PDF", epub: "EPUB", pptx: "PPTX", image: "Image", attachment: "Attachment" };

export function LibrarySidebar({ folders, location, onBrowse }: {
  folders: LibraryFolder[]; location: LibraryLocation; onBrowse(next: LibraryLocation): void;
}) {
  function destination(collection: LibraryCollection, folder?: LibraryFolder & { depth: number }) {
    const folderId = folder?.id ?? null;
    const selected = location.collection === collection && location.folderId === folderId;
    const path = folder ? folderLocation(folders, folder.id) : collections[collection];
    return <button key={folder ? "folder/" + folder.id : collection} title={path} aria-current={selected ? "location" : undefined}
      style={folder ? { "--depth": folder.depth } as CSSProperties : undefined}
      className={folder ? "shelf-subfolder" : undefined} onClick={() => onBrowse({collection, folderId})}>
      {folder && <span aria-hidden="true">▱</span>}{folder?.name ?? path}
    </button>;
  }
  return <nav className="tablet-library-nav" aria-label="Library collections">
    {destination("all")}{destination("imports")}
    {orderedFolders(folders).map(f => destination("imports", f))}
    {destination("materials")}
  </nav>;
}

interface Props {
  scroll: RefObject<number>; data: TabletData; location: LibraryLocation; filters: Filters; onFilter(filters: Filters): void;
  onImport(): void; onCreate(): void; onRefresh?: () => void;
  onOpen(id: string): void; onMove(id: string): void; onDelete(id: string): void;
}

export function TabletLibrary({ data, location, filters, scroll, onFilter, onImport, onCreate, onRefresh, onOpen, onMove, onDelete }: Props) {
  const { collection, folderId } = location;
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = scroll.current;
  }, [scroll, collection, folderId, filters]);
  const rows = useMemo(() => {
    const protectedDocs = new Set(data.assets.filter(a => a.systemManaged && a.documentId).map(a => a.documentId));
    const documents = data.documents.map(d => ({ id: d.id, name: d.title, format: d.format, size: d.size, date: d.createdAt,
      path: folderLocation(data.folders, d.folderId), folder: d.folderId ?? null, imported: true, protected: protectedDocs.has(d.id) }));
    const attachments = data.assets.filter(a => !a.documentId).map(a => ({ id: a.id, name: a.name, format: libraryFormat(a), size: a.size,
      date: a.createdAt, path: "assets", folder: null, imported: false, protected: !!a.systemManaged }));
    return [...documents, ...attachments];
  }, [data.documents, data.folders, data.assets]);
  const scope = rows.filter(r => collection === "all" || (collection === "imports" ? r.imported && r.folder === folderId : !r.imported));
  const query = filters.query.trim().toLocaleLowerCase();
  const visible = scope.filter(r => (filters.format === "all" || filters.format === r.format) && r.name.toLocaleLowerCase().includes(query))
    .sort((a,b) => (filters.sort === "created" ? b.date.localeCompare(a.date) : 0) || a.name.localeCompare(b.name, undefined, { numeric: true }));
  const title = data.folders.find(f => f.id === folderId)?.name ?? collections[collection];
  const path = collection === "imports" ? folderLocation(data.folders, folderId) : collection === "materials" ? "assets" : "";
  return <section className="tablet-library-workspace" aria-label="Library workspace">
    <div className="shelf-toolbar"><span>{path ? "Library / " + path : "Library"}</span>
      <div><button onClick={onCreate}>New folder</button><button className="shelf-import" onClick={onImport}>Import documents</button></div>
    </div>
    <div className="shelf-content">
      <header className="shelf-heading"><h1>{title}</h1><span>{visible.length === scope.length ? scope.length : visible.length + " / " + scope.length} {scope.length === 1 ? "file" : "files"}</span>
        {onRefresh && <button onClick={onRefresh} aria-label="Refresh Library">Refresh</button>}</header>
      <div className="shelf-filters">
        <label>Find files<input type="search" placeholder="File name" value={filters.query} onChange={e => onFilter({...filters, query: e.target.value})}/></label>
        <label>File type<select aria-label="File type" value={filters.format} onChange={e => onFilter({...filters, format: e.target.value})}><option value="all">All types</option>
          {Object.entries(formats).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Sort by<select aria-label="Sort by" value={filters.sort} onChange={e => onFilter({...filters, sort: e.target.value})}><option value="created">Recently added</option><option value="name">File name A–Z</option></select></label>
      </div>
      <div className="shelf-list" ref={list} onScroll={e => { scroll.current = e.currentTarget.scrollTop; }}>
      <table className="shelf-files" aria-label="Library files"><thead><tr><th>File name</th><th className="shelf-date">Date added</th><th className="shelf-size">Size</th><th className="shelf-actions">Actions</th></tr></thead>
        <tbody>{visible.map(r => <tr key={r.id}>
          <td><button className="shelf-file" aria-label={r.name} title={r.path + " / " + r.name} onClick={() => onOpen(r.id)}>
            <span className="shelf-kind" aria-hidden="true" data-format={r.format}>{formats[r.format]}</span>
            <span className="shelf-name"><strong>{r.name}</strong>{collection === "all" && <small>{r.path}</small>}</span>
          </button></td>
          <td className="shelf-date">{r.date.slice(0, 10)}</td>
          <td className="shelf-size">{r.size >= 1048576 ? (r.size / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(r.size / 1024)) + " KB"}</td>
          <td className="shelf-actions">{r.imported && <WritingButton icon="move" label={"Move " + r.name} onClick={() => onMove(r.id)}/>}
            <WritingButton icon="delete" label={"Delete " + r.name} disabled={r.protected} onClick={() => onDelete(r.id)}/></td>
        </tr>)}</tbody></table>
      {!visible.length && <p className="shelf-empty">{scope.length ? "No matching files" : collection === "imports" ? "This folder is empty" : collection === "materials" ? "No writing attachments yet" : "No files in Library yet"}</p>}
      </div>
    </div>
  </section>;
}
