import { useEffect, useRef, useState } from "react";
import type { ReadingAnnotation } from "../shared/annotations";
export type AnnotationAction = { mode: "create" | "edit" | "delete"; annotation: ReadingAnnotation };

export function AnnotationDialog({ action, apply, close }: {
  action: AnnotationAction; apply(value: string): Promise<void>; close(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState(action.annotation.comment), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const deleting = action.mode === "delete";
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} aria-labelledby="annotation-action-title" className="library-delete-dialog" onCancel={event => { event.preventDefault(); if (!busy) close(); }}>
    <h2 id="annotation-action-title">{deleting ? "Delete annotation" : action.mode === "create" ? "Add comment" : "Edit annotation"}</h2>
    <blockquote>{action.annotation.quote}</blockquote>
    {!deleting && <textarea aria-label="Comment" autoFocus maxLength={20000} value={text} onChange={event => setText(event.target.value)}/>}
    {error && <p role="alert">{error}</p>}
    <div className="library-dialog-actions"><button disabled={busy} onClick={close}>Cancel</button>
      <button disabled={busy || !deleting && action.annotation.kind === "comment" && !text.trim()} onClick={() => {
        setBusy(true); void apply(text).then(close).catch(e => setError(String(e))).finally(() => setBusy(false));
      }}>{deleting ? "Confirm deletion" : "Save annotation"}</button>
    </div>
  </dialog>;
}
