import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { RemovalReview } from "../shared/assets";
import { DeleteIcon } from "./Icons";
import { WorkspaceIcon } from "./WorkspaceIcon";

interface ConfirmationProps {
  title: string;
  label?: string;
  action: string;
  children: ReactNode;
  destructive?: boolean;
  role?: "dialog" | "alertdialog";
  onAnswer(approved: boolean): void | Promise<void>;
}

export function ConfirmationDialog({ title, label, action, children, destructive = true, role = "alertdialog", onAnswer }: ConfirmationProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const description = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>(".confirmation-cancel")!.focus();
    return () => dialog.close();
  }, []);
  async function answer(approved: boolean) {
    if (busy) return;
    setBusy(true);
    try { await onAnswer(approved); }
    catch (reason) {
      setError(reason instanceof Error ? reason.message : "The operation could not be completed.");
      setBusy(false);
    }
  }
  return createPortal(<dialog ref={ref} role={role} aria-modal="true" aria-label={label ?? title}
    aria-describedby={description} className={destructive ? "confirmation destructive" : "confirmation"}
    onKeyDown={event => event.stopPropagation()} onCancel={event => { event.preventDefault(); void answer(false); }}>
    <header><span>{destructive ? <DeleteIcon/> : <WorkspaceIcon name="return"/>}</span><h2>{title}</h2></header>
    <div className="confirmation-details" id={description}>
      {children}
      {error && <p role="alert">{error}</p>}
    </div>
    <footer>
      <button type="button" className="confirmation-cancel" disabled={busy} onClick={() => void answer(false)}>Cancel</button>
      <button type="button" className="confirmation-accept" disabled={busy} onClick={() => void answer(true)}>{action}</button>
    </footer>
  </dialog>, document.body);
}

export function RemovalDialog({ request, onAnswer }: { request: RemovalReview; onAnswer: ConfirmationProps["onAnswer"] }) {
  const { files, uses, versions } = request;
  const library = request.kind === "library";
  const noun = library ? "file" : "resource";
  return <ConfirmationDialog title={`Delete ${files.length} ${noun}${files.length === 1 ? "" : "s"}?`}
    label={library ? "Delete Library files" : "Delete resources"} action="Delete permanently" onAnswer={onAnswer}>
    <ul className="confirmation-files">{files.map((file, index) =>
      <li key={index}><WorkspaceIcon name="note"/><div><bdi>{file.name}</bdi>{file.location && <small>{file.location}</small>}</div></li>
    )}</ul>
    {library
      ? <p>{versions === 1 ? "The stored version" : `All ${versions} stored versions`} will be deleted. Open tabs for these files will close. Files shared by other resources are kept.</p>
      : <p>Local resources and their versions will be deleted. Linked originals stay in Library / Imports.</p>}
    {uses.length > 0 ? <section>
      <strong>{uses.length} {uses.length === 1 ? "reference" : "references"} will also be removed</strong>
      <ul className="confirmation-references">{uses.map((use, index) =>
        <li key={index}>{use.location} / {use.title}{use.line ? ` · line ${use.line}` : ""}</li>
      )}</ul>
    </section> : <p>No current references.</p>}
    <p className="confirmation-warning">This cannot be undone.</p>
  </ConfirmationDialog>;
}
