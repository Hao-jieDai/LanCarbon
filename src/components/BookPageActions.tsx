import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { bookSectionTargets } from "../shared/books";
import type { Book, MarkdownImportIssue, OperationResult, WorkspaceFile } from "../shared/types";
import { BatchBookDialog, type BatchBookProps } from "./BatchAddNotesToBook";
import { WorkspaceIcon } from "./WorkspaceIcon";
import { BookImportDestination, type ImportPlacement } from "./BookImportDestination";

interface Props extends BatchBookProps {
  book: Book;
  pageId: string | null;
  rail: HTMLElement | null;
  newPage(): void;
  flush(): Promise<OperationResult>;
  onImported(workspace: WorkspaceFile, noteIds: string[]): void;
  notify(message: string): void;
}

type FileSelection = { token: string; fileNames: string[] };
type FileReport = { message: string; issues: MarkdownImportIssue[] };

export function BookPageActions({ book, pageId, rail, newPage, getChoices, onAdd, onAdded, flush, onImported, notify }: Props) {
  const [menu, setMenu] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [selection, setSelection] = useState<FileSelection | null>(null);
  const [parentId, setParentId] = useState("");
  const [placement, setPlacement] = useState<ImportPlacement>("append");
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<FileReport | null>(null);
  const actionGroup = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const token = useRef("");
  const api = window.notesDesktop;

  useEffect(() => {
    if (!menu) return;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !actionGroup.current?.contains(event.target)) setMenu(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [menu]);

  useEffect(() => () => {
    if (token.current) void api.cancelBookMarkdownImport?.(token.current);
  }, [api]);

  function closeFiles() {
    if (token.current) {
      void api.cancelBookMarkdownImport?.(token.current);
      token.current = "";
    }
    dialog.current?.close();
    setSelection(null);
    setReport(null);
    trigger.current?.focus();
  }

  async function chooseFiles() {
    setMenu(false);
    const panel = dialog.current;
    if (!panel || panel.open || !api.prepareBookMarkdownImport) return;
    setParentId(pageId ?? "");
    setPlacement("append");
    setBusy(true);
    panel.showModal();
    try {
      const saved = await flush();
      if (!saved.ok) throw Error(saved.error);
      const result = await api.prepareBookMarkdownImport();
      if (!result.ok) throw Error(result.error);
      if (result.canceled) { closeFiles(); return; }
      if (!panel.isConnected) { void api.cancelBookMarkdownImport?.(result.token); return; }
      token.current = result.token;
      setSelection(result);
    } catch (error) {
      setReport({ message: error instanceof Error ? error.message : "Could not select Markdown files.", issues: [] });
    } finally { setBusy(false); }
  }

  async function importFiles() {
    if (busy || !selection || !api.confirmBookMarkdownImport) return;
    setBusy(true);
    try {
      const result = await api.confirmBookMarkdownImport(selection.token, { bookId: book.id, parentPageId: parentId || undefined, placement });
      if (!result.ok) throw Error(result.error);
      token.current = "";
      const count = result.importedNoteIds.length;
      if (result.workspace && count) onImported(result.workspace, result.importedNoteIds);
      const message = `Imported ${count} ${count === 1 ? "page" : "pages"}.`;
      if (result.issues.length) setReport({ message, issues: result.issues });
      else { closeFiles(); notify(message); }
    } catch (error) {
      setReport({ message: error instanceof Error ? error.message : "Could not import these files.", issues: [] });
    } finally { setBusy(false); }
  }

  const pages = selection && !report ? bookSectionTargets(book, getChoices().noteTitles, true) : [];
  const invalidParent = !!parentId && !pages.some(page => page.id === parentId);
  return <>
    <div className="book-child-actions" ref={actionGroup}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setMenu(false); }}
      onKeyDown={event => { if (menu && event.key === "Escape") { event.stopPropagation(); setMenu(false); trigger.current?.focus(); } }}>
      <button type="button" onClick={newPage}>＋ Child Page</button>
      <button type="button" ref={trigger} title="Import or add pages" aria-label="Import or add pages" aria-expanded={menu}
        onClick={() => setMenu(!menu)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
      {menu && <div className="book-import-menu" role="group" aria-label="Add book pages">
        {api.prepareBookMarkdownImport && <button type="button" onClick={() => void chooseFiles()}>Import Markdown…</button>}
        <button type="button" onClick={() => { setMenu(false); setNotesOpen(true); }}>Add existing Notes…</button>
      </div>}
    </div>
    {rail && createPortal(<>
      {api.prepareBookMarkdownImport && <button type="button" title="Import Markdown" aria-label="Import Markdown" onClick={() => void chooseFiles()}><WorkspaceIcon name="download"/></button>}
      <button type="button" title="Add existing Notes" aria-label="Add existing Notes" onClick={() => { setMenu(false); setNotesOpen(true); }}><WorkspaceIcon name="addPage"/></button>
    </>, rail)}
    {notesOpen && <BatchBookDialog {...getChoices()} inBook={{ bookId: book.id, pageId: pageId ?? undefined }}
      onAdd={onAdd} onAdded={onAdded} onClose={() => { setNotesOpen(false); trigger.current?.focus(); }} />}
    {createPortal(<dialog className="settings-modal batch-book-dialog book-file-dialog" ref={dialog} aria-labelledby="book-file-import-title"
      onKeyDown={event => event.stopPropagation()} onCancel={event => { event.preventDefault(); if (!busy) closeFiles(); }}>
      <h2 id="book-file-import-title">Import Markdown to Book</h2>
      {report ? <>
        <p className="modal-help" role="status">{report.message}</p>
        {!!report.issues.length && <ul className="book-import-issues">{report.issues.map((issue, i) => <li key={i}><strong>{issue.fileName}</strong> — {issue.message}</li>)}</ul>}
        <footer><button type="button" className="text-button modal-button" onClick={closeFiles}>Close</button></footer>
      </> : selection ? <>
        <BookImportDestination bookTitle={book.settings.title} pages={pages} parentId={parentId} onParent={setParentId}
          placement={placement} onPlacement={setPlacement} disabled={busy} />
        <div className="book-import-files"><p>{selection.fileNames.length} {selection.fileNames.length === 1 ? "file" : "files"}</p>
          <ol className="batch-book-notes" aria-label="Files in import order">{selection.fileNames.map((name, index) => <li key={index}>{name}</li>)}</ol>
        </div>
        <footer><button type="button" className="text-button modal-button" onClick={closeFiles} disabled={busy}>Cancel</button>
          <button type="button" className="new-note compact" onClick={() => void importFiles()} disabled={busy || invalidParent}>{busy ? "Importing…" : "Import"}</button></footer>
      </> : <p className="modal-help" role="status">Selecting files…</p>}
    </dialog>, document.body)}
  </>;
}
