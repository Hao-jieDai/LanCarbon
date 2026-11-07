import { useEffect, useRef, useState } from "react";
import { folderLocation, orderedFolders } from "../shared/library";
import { libraryRemoval } from "./library";
import type { TabletData } from "./model";

export type FolderAction = { kind: "create"; parentId: string | null } | { kind: "move"; documentId: string };

export function LibraryDeleteDialog({ data, id, onNote, onRemove, close }: {
  data: TabletData; id: string; onRemove(id: string): Promise<void>; onNote(id: string): void; close(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const plan = libraryRemoval(data, id);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} className="library-delete-dialog" aria-labelledby="library-delete-title" onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
      <h2 id="library-delete-title">Delete file</h2><p className="library-delete-name">{plan.name}</p>
        {plan.usages.length ? <><p>This file is still in use. Remove the references listed below before deleting it.</p><ul>{plan.usages.map((use, i) => <li key={i}>{use.noteId ? <button onClick={() => { onNote(use.noteId!); close(); }}>{use.title || "Untitled Note"}</button> : use.title}<small>{use.location}{use.line ? ` · line ${use.line}` : ""}</small></li>)}</ul></> : <p>Delete this file from Library{plan.annotationCount ? ` and its ${plan.annotationCount} annotation${plan.annotationCount === 1 ? "" : "s"}` : ""}? The paired device will apply the deletion on the next sync. Separately stored originals are kept.</p>}
        {error && <p role="alert">{error}</p>}<div className="library-dialog-actions"><button disabled={busy} onClick={close}>Cancel</button><button disabled={busy || !!plan.usages.length} onClick={() => { setBusy(true); void onRemove(id).then(close).catch(e => setError(e instanceof Error ? e.message : String(e))).finally(() => setBusy(false)); }}>{busy ? "Deleting…" : "Confirm deletion"}</button></div>
    </dialog>;
}

export function FolderDialog({ data, action, apply, close }: {
  data: TabletData; action: FolderAction; apply(value: string): Promise<void>; close(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const creating = action.kind === "create", title = creating ? "New folder" : "Move document";
  const current = action.kind === "move" ? data.documents.find(d => d.id === action.documentId)?.folderId ?? "" : "";
  const [value, setValue] = useState(creating ? "" : current), [error, setError] = useState(""), [busy,setBusy] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} className="library-delete-dialog writing-dialog" aria-label={title} onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
    <form onSubmit={e => { e.preventDefault(); if (busy) return; setBusy(true); void apply(value).then(close).catch(e => setError(String(e.message ?? e))).finally(() => setBusy(false)); }}>
      <h2>{title}</h2>{action.kind === "create" ? <><p>{folderLocation(data.folders, action.parentId)}</p><label>Folder name <input autoFocus maxLength={80} required value={value} onChange={e => setValue(e.target.value)}/></label></>
      : <label>Move to<select value={value} onChange={e => setValue(e.target.value)}><option value="">Imports</option>{orderedFolders(data.folders).map(f =>
        <option key={f.id} value={f.id}>{folderLocation(data.folders, f.id)}</option>)}</select></label>}
      {error && <p role="alert">{error}</p>}<div className="library-dialog-actions"><button type="button" disabled={busy} onClick={close}>Cancel</button><button disabled={busy || (creating ? !value.trim() : current === value)}>{creating ? "Create" : "Confirm move"}</button></div>
    </form></dialog>;
}
