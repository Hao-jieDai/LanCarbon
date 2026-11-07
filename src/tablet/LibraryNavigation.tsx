import { useEffect, useRef, useState } from "react";
import { libraryRemoval } from "./library";
import type { TabletData } from "./model";

export function LibraryNavigation({ data, activeId, onOpen }: {
  data: TabletData; activeId?: string; onOpen(id: string): void;
}) {
  const attachments = data.assets.filter(a => !a.documentId);
  return <div className="tablet-library-tree">
    <details open className="library-folder"><summary>Imports <small>{data.documents.length}</small></summary><div className="library-folder-files" role="region" aria-label="Imports 文件夹">
      {data.documents.map(d => <div key={d.id} className={`tablet-library-row ${d.id === activeId ? "selected" : ""}`}><button className="library-file" title={d.title} onClick={() => onOpen(d.id)}>{d.title}</button></div>)}
      {!data.documents.length && <p className="library-empty">导入的 PDF / EPUB 显示在这里。</p>}
    </div></details>
    <details className="library-folder"><summary>assets <small>{attachments.length}</small></summary><div className="library-folder-files" role="region" aria-label="assets 文件夹">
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
