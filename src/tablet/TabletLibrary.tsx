import { useLayoutEffect, useMemo, useRef, type RefObject, type CSSProperties } from "react";
import { folderLocation, libraryFormat, orderedFolders, type LibraryCollection, type LibraryFolder, type LibraryFormat } from "../shared/library";
import type { TabletData } from "./model";
import { WritingButton } from "./WritingButton";

export interface LibraryLocation { collection: LibraryCollection; folderId: string | null }
interface Filters { query: string; format: string; sort: string }
export const defaultFilters: Filters = { query: "", format: "all", sort: "created" };
const collections = { all: "All files", imports: "Imports", materials: "Source materials" };
const formats: Record<LibraryFormat, string> = { pdf: "PDF", epub: "EPUB", image: "图片", attachment: "附件" };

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
  return <nav className="tablet-library-nav" aria-label="Library 分类">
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
  return <section className="tablet-library-workspace" aria-label="Library 资料库">
    <div className="shelf-toolbar"><span>{path ? "Library / " + path : "Library"}</span>
      <div><button onClick={onCreate}>新建子文件夹</button><button className="shelf-import" onClick={onImport}>导入 PDF / EPUB</button></div>
    </div>
    <div className="shelf-content">
      <header className="shelf-heading"><h1>{title}</h1><span>{visible.length === scope.length ? scope.length : visible.length + " / " + scope.length} 个文件</span>
        {onRefresh && <button onClick={onRefresh} aria-label="刷新 Library">刷新</button>}</header>
      <div className="shelf-filters">
        <label>查找文件<input type="search" placeholder="文件名" value={filters.query} onChange={e => onFilter({...filters, query: e.target.value})}/></label>
        <label>文件类型<select aria-label="文件类型" value={filters.format} onChange={e => onFilter({...filters, format: e.target.value})}><option value="all">全部类型</option>
          {Object.entries(formats).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>排序<select aria-label="排序" value={filters.sort} onChange={e => onFilter({...filters, sort: e.target.value})}><option value="created">最近添加</option><option value="name">文件名 A–Z</option></select></label>
      </div>
      <div className="shelf-list" ref={list} onScroll={e => { scroll.current = e.currentTarget.scrollTop; }}>
      <table className="shelf-files" aria-label="Library 文件"><thead><tr><th>文件名</th><th className="shelf-date">添加日期</th><th className="shelf-size">大小</th><th className="shelf-actions">操作</th></tr></thead>
        <tbody>{visible.map(r => <tr key={r.id}>
          <td><button className="shelf-file" aria-label={r.name} title={r.path + " / " + r.name} onClick={() => onOpen(r.id)}>
            <span className="shelf-kind" aria-hidden="true" data-format={r.format}>{formats[r.format]}</span>
            <span className="shelf-name"><strong>{r.name}</strong>{collection === "all" && <small>{r.path}</small>}</span>
          </button></td>
          <td className="shelf-date">{r.date.slice(0, 10)}</td>
          <td className="shelf-size">{r.size >= 1048576 ? (r.size / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(r.size / 1024)) + " KB"}</td>
          <td className="shelf-actions">{r.imported && <WritingButton icon="move" label={"移动 " + r.name} onClick={() => onMove(r.id)}/>}
            <WritingButton icon="delete" label={"删除 " + r.name} disabled={r.protected} onClick={() => onDelete(r.id)}/></td>
        </tr>)}</tbody></table>
      {!visible.length && <p className="shelf-empty">{scope.length ? "没有匹配的文件" : collection === "imports" ? "此文件夹为空" : collection === "materials" ? "暂无写作附件" : "资料库中还没有文件"}</p>}
      </div>
    </div>
  </section>;
}
