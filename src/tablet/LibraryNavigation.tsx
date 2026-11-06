import { useEffect, useRef, useState } from "react";
import { libraryRemoval } from "./library";
import type { TabletData } from "./model";

export function LibraryNavigation({ data, activeId, onOpen, onRemove, onNote }: {
  data: TabletData; activeId?: string; onOpen(id: string): void;
  onRemove(id: string): Promise<void>; onNote(id: string): void;
}) {
  const [removing, setRemoving] = useState<string>(), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const attachments = data.assets.filter(a => !a.documentId);
  const exists = !!removing && (data.documents.some(d => d.id === removing) || data.assets.some(a => a.id === removing));
  const plan = exists ? libraryRemoval(data, removing!) : undefined;
  useEffect(() => { if (removing) dialog.current?.showModal(); else dialog.current?.close(); }, [removing]);
  useEffect(() => { if (removing && !data.assets.some(a => a.id === removing) && !data.documents.some(d => d.id === removing)) setRemoving(undefined); }, [data, removing]);
  const deleteButton = (id: string, name: string, managed = false) => <button className="library-delete" disabled={managed} title={managed ? "系统教程附件" : `删除 ${name}`} aria-label={`删除 ${name}`} onClick={() => { setError(""); setRemoving(id); }}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/></svg></button>;
  return <div className="tablet-library-tree">
    <details open className="library-folder"><summary>Imports <small>{data.documents.length}</small></summary><div className="library-folder-files" role="region" aria-label="Imports 文件夹">
      {data.documents.map(d => <div key={d.id} className={`tablet-library-row ${d.id === activeId ? "selected" : ""}`}><button className="library-file" title={d.title} onClick={() => onOpen(d.id)}>{d.title}</button>{deleteButton(d.id, d.title)}</div>)}
      {!data.documents.length && <p className="library-empty">导入的 PDF / EPUB 显示在这里。</p>}
    </div></details>
    <details className="library-folder"><summary>assets <small>{attachments.length}</small></summary><div className="library-folder-files" role="region" aria-label="assets 文件夹">
      {attachments.map(a => <div key={a.id} className="tablet-library-row"><span className="library-file" title={a.name}>{a.name}</span>{deleteButton(a.id, a.name, a.systemManaged)}</div>)}
      {!attachments.length && <p className="library-empty">笔记中的图片和附件显示在这里。</p>}
    </div></details>
    <dialog ref={dialog} className="library-delete-dialog" aria-labelledby="library-delete-title" onCancel={e => { e.preventDefault(); if (!busy) setRemoving(undefined); }}>
      {plan && <><h2 id="library-delete-title">删除文件</h2><p className="library-delete-name">{plan.name}</p>
        {plan.usages.length ? <><p>文件仍被引用。请先从以下位置移除引用，再删除文件。</p><ul>{plan.usages.map((use, i) => <li key={i}>{use.noteId ? <button onClick={() => { onNote(use.noteId!); setRemoving(undefined); }}>{use.title || "Untitled Note"}</button> : use.title}<small>{use.location}{use.line ? ` · 第 ${use.line} 行` : ""}</small></li>)}</ul></> : <p>从 Library 删除此文件{plan.annotationCount ? `及其 ${plan.annotationCount} 条批注` : ""}？下次同步时，此删除也会同步到已配对设备。原始导入文件不受影响。</p>}
        {error && <p role="alert">{error}</p>}<div className="library-dialog-actions"><button disabled={busy} onClick={() => setRemoving(undefined)}>取消</button><button disabled={busy || !!plan.usages.length} onClick={() => { setBusy(true); void onRemove(removing!).then(() => setRemoving(undefined)).catch(e => setError(e instanceof Error ? e.message : String(e))).finally(() => setBusy(false)); }}>{busy ? "删除中…" : "确认删除"}</button></div>
      </>}
    </dialog>
  </div>;
}
