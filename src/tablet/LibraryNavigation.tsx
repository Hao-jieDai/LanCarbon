import { useEffect, useRef, useState } from "react";
import { folderLocation, orderedFolders } from "../shared/library";
import { libraryRemoval } from "./library";
import type { TabletData } from "./model";

export type FolderAction = { kind: "create"; parentId: string | null } | { kind: "move"; documentId: string };

export function LibraryFolderTools({ folders, folderId, onSelect, onCreate }: {
  folders: TabletData["folders"]; folderId: string | null; onSelect(id: string | null): void; onCreate(): void;
}) {
  return <div className="library-folder-tools"><select aria-label="当前 Library 文件夹" value={folderId ?? ""} onChange={e => onSelect(e.target.value || null)}>
      <option value="">Imports</option>{orderedFolders(folders).map(f => <option key={f.id} value={f.id}>{folderLocation(folders, f.id)}</option>)}
    </select><button aria-label="新建子文件夹" title="新建子文件夹" onClick={onCreate}>＋</button></div>;
}

export function LibraryContents({ data, activeId, folderId, onSelect, onOpen, assetsOpen, onAssetsOpen }: {
  data: TabletData; activeId: string; folderId: string | null; onSelect(id: string | null): void; onOpen(id: string): void;
  assetsOpen: boolean; onAssetsOpen(open: boolean): void;
}) {
  const attachments = data.assets.filter(a => !a.documentId);
  const documents = data.documents.filter(d => (d.folderId ?? null) === folderId);
  const children = data.folders.filter(f => f.parentId === folderId).sort((a,b) => a.name.localeCompare(b.name));
  return <div className="tablet-library-tree">
    <section className="library-folder-files" role="region" aria-label="Imports 文件夹">
      {folderId && <button className="library-child" onClick={() => onSelect(data.folders.find(f => f.id === folderId)?.parentId ?? null)}>↑ 上一级</button>}
      {children.map(f =>
        <button key={f.id} className="library-child" onClick={() => onSelect(f.id)}>▸ {f.name}</button>)}
      {documents.map(d => <div key={d.id} className={`tablet-library-row ${d.id === activeId ? "selected" : ""}`}><button className="library-file" title={d.title} onClick={() => onOpen(d.id)}>{d.title}</button></div>)}
      {!children.length && !documents.length && <p className="library-empty">此文件夹为空</p>}
    </section>
    <details className="library-folder" open={assetsOpen} onToggle={e => onAssetsOpen(e.currentTarget.open)}><summary>assets <small>{attachments.length}</small></summary><div className="library-folder-files" role="region" aria-label="assets 文件夹">
      {attachments.map(a => <div key={a.id} className={`tablet-library-row ${a.id === activeId ? "selected" : ""}`}><button className="library-file" title={a.name} onClick={() => onOpen(a.id)}>{a.name}</button></div>)}
      {!attachments.length && <p className="library-empty">笔记中的图片和附件显示在这里。</p>}
    </div></details>
  </div>;
}

export function LibraryDeleteDialog({ data, id, onNote, onRemove, close }: {
  data: TabletData; id: string; onRemove(id: string): Promise<void>; onNote(id: string): void; close(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const plan = libraryRemoval(data, id);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} className="library-delete-dialog" aria-labelledby="library-delete-title" onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
      <h2 id="library-delete-title">删除文件</h2><p className="library-delete-name">{plan.name}</p>
        {plan.usages.length ? <><p>文件仍被引用。请先从以下位置移除引用，再删除文件。</p><ul>{plan.usages.map((use, i) => <li key={i}>{use.noteId ? <button onClick={() => { onNote(use.noteId!); close(); }}>{use.title || "Untitled Note"}</button> : use.title}<small>{use.location}{use.line ? ` · 第 ${use.line} 行` : ""}</small></li>)}</ul></> : <p>从 Library 删除此文件{plan.annotationCount ? `及其 ${plan.annotationCount} 条批注` : ""}？下次同步时，此删除也会同步到已配对设备。原始导入文件不受影响。</p>}
        {error && <p role="alert">{error}</p>}<div className="library-dialog-actions"><button disabled={busy} onClick={close}>取消</button><button disabled={busy || !!plan.usages.length} onClick={() => { setBusy(true); void onRemove(id).then(close).catch(e => setError(e instanceof Error ? e.message : String(e))).finally(() => setBusy(false)); }}>{busy ? "删除中…" : "确认删除"}</button></div>
    </dialog>;
}

export function FolderDialog({ data, action, apply, close }: {
  data: TabletData; action: FolderAction; apply(value: string): Promise<void>; close(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const creating = action.kind === "create", title = creating ? "新建子文件夹" : "移动文档";
  const current = action.kind === "move" ? data.documents.find(d => d.id === action.documentId)?.folderId ?? "" : "";
  const [value, setValue] = useState(creating ? "" : current), [error, setError] = useState(""), [busy,setBusy] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} className="library-delete-dialog writing-dialog" aria-label={title} onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
    <form onSubmit={e => { e.preventDefault(); if (busy) return; setBusy(true); void apply(value).then(close).catch(e => setError(String(e.message ?? e))).finally(() => setBusy(false)); }}>
      <h2>{title}</h2>{action.kind === "create" ? <><p>{folderLocation(data.folders, action.parentId)}</p><label>文件夹名 <input autoFocus maxLength={80} required value={value} onChange={e => setValue(e.target.value)}/></label></>
      : <label>移动到<select value={value} onChange={e => setValue(e.target.value)}><option value="">Imports</option>{orderedFolders(data.folders).map(f =>
        <option key={f.id} value={f.id}>{folderLocation(data.folders, f.id)}</option>)}</select></label>}
      {error && <p role="alert">{error}</p>}<div className="library-dialog-actions"><button type="button" disabled={busy} onClick={close}>取消</button><button disabled={busy || (creating ? !value.trim() : current === value)}>{creating ? "创建" : "确认移动"}</button></div>
    </form></dialog>;
}
