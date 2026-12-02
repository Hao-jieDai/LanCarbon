import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { bookSectionTargets } from "../shared/books";
import { BookImportDestination, type ImportPlacement } from "./BookImportDestination";
import type { Book, Note, OperationResult } from "../shared/types";

interface Choices {
  notes: Note[];
  books: Book[];
  noteTitles: ReadonlyMap<string, string>;
}

export interface BatchBookProps {
  getChoices(): Choices;
  onAdd(bookId: string, noteIds: string[], parentPageId?: string, placement?: ImportPlacement): Promise<OperationResult>;
  onAdded(count: number): void;
}

export function BatchAddNotesToBook(props: BatchBookProps) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="batch-add-notes" title="Add Notes to Book" aria-label="Add Notes to Book"
      aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 14v6H6a2 2 0 0 1 0-4h13M4 18V5a2 2 0 0 1 2-2h8m4 1v7m-3.5-3.5h7" /></svg>
    </button>
    {open && <BatchBookDialog {...props.getChoices()} onAdd={props.onAdd} onAdded={props.onAdded} onClose={() => setOpen(false)} />}
  </>;
}

export function BatchBookDialog({ notes, books, noteTitles, inBook, onAdd, onAdded, onClose }: Choices & Pick<BatchBookProps, "onAdd" | "onAdded"> & {
  inBook?: { bookId: string; pageId?: string };
  onClose(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [bookId, setBookId] = useState(inBook?.bookId ?? (books.length === 1 ? books[0].id : ""));
  const [sectionId, setSectionId] = useState(inBook?.pageId ?? "");
  const [placement, setPlacement] = useState<ImportPlacement>("append");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const needle = query.trim().toLocaleLowerCase();
  const shown = needle ? notes.filter(note =>
    [note.title, ...note.tags, note.content].some(field => field.toLocaleLowerCase().includes(needle))) : notes;
  const selectedIds = notes.filter(note => selected.has(note.id)).map(note => note.id);
  const targetBook = books.find(book => book.id === bookId);
  const sections = useMemo(() => targetBook ? bookSectionTargets(targetBook, noteTitles, !!inBook) : [], [targetBook, noteTitles, inBook]);
  const section = sections.find(item => item.id === sectionId);
  const missingSection = Boolean(sectionId && !section);
  const canAdd = !saving && targetBook && !missingSection && selectedIds.length > 0;

  useLayoutEffect(() => {
    const panel = dialog.current!;
    const trigger = document.activeElement;
    panel.showModal();
    return () => {
      panel.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  async function add() {
    if (!canAdd) return;
    setSaving(true);
    setError("");
    try {
      const result = await onAdd(bookId, selectedIds, sectionId || undefined, inBook ? placement : undefined);
      if (!result.ok) {
        setError(result.error);
        setSaving(false);
        return;
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add the selected Notes.");
      setSaving(false);
      return;
    }
    onClose();
    onAdded(selectedIds.length);
  }

  return createPortal(<dialog ref={dialog} className="settings-modal batch-book-dialog" aria-labelledby="batch-book-title"
    onKeyDown={event => event.stopPropagation()} onCancel={event => { event.preventDefault(); if (!saving) onClose(); }}>
    <h2 id="batch-book-title">Add Notes to Book</h2>
    {!books.length || !notes.length ? <p className="modal-help" role="status">
      {!books.length ? "Create a personal Book to add Notes to it." : "No personal Notes are available to add."}
    </p> : <>
      {inBook && targetBook ? <BookImportDestination bookTitle={targetBook.settings.title} pages={sections}
        parentId={sectionId} onParent={setSectionId} placement={placement} onPlacement={setPlacement} disabled={saving} /> : <>
      <label>Target Book
        <select value={targetBook?.id ?? ""} onChange={event => {
          setBookId(event.target.value);
          setSectionId("");
          setError("");
        }} disabled={saving}>
          <option value="" disabled>Choose a Book</option>
          {books.map(book => <option key={book.id} value={book.id}>{book.settings.title}</option>)}
        </select>
      </label>
      <label>Target Section
        <select value={sectionId} title={section?.path} disabled={saving || !targetBook}
          onChange={event => { setSectionId(event.target.value); setError(""); }}>
          <option value="">Top level</option>
          {missingSection && <option value={sectionId} disabled>Section unavailable — choose another destination</option>}
          {sections.map(item => <option key={item.id} value={item.id}>{item.path}</option>)}
        </select>
      </label>
      </>}
      <input type="search" aria-label="Search Notes" placeholder="Search Notes…" value={query} disabled={saving} onChange={event => setQuery(event.target.value)} />
      <div className="batch-book-selection">
        <button type="button" disabled={saving || !shown.some(note => !selected.has(note.id))}
          onClick={() => setSelected(new Set([...selected, ...shown.map(note => note.id)]))}>Select all shown</button>
        <button type="button" disabled={saving || !selectedIds.length} onClick={() => setSelected(new Set())}>Clear selection</button>
        <span role="status">{selectedIds.length} selected</span>
      </div>
      <div className="batch-book-notes" role="group" aria-label="Notes">
        {shown.length ? shown.map(note => <label className="checkbox-label" key={note.id}>
          <input type="checkbox" checked={selected.has(note.id)} disabled={saving} onChange={event => {
            const next = new Set(selected);
            if (event.target.checked) next.add(note.id); else next.delete(note.id);
            setSelected(next);
          }} />
          <span title={note.title}>{note.title.trim() || "Untitled Note"}</span>
        </label>) : <p className="modal-help">No matching Notes.</p>}
      </div>
    </>}
    {error && <p className="batch-book-error" role="alert">{error}</p>}
    <footer>
      <button type="button" className="text-button modal-button" disabled={saving} onClick={onClose}>Cancel</button>
      <button type="button" className="new-note compact" disabled={!canAdd} onClick={() => void add()}>
        {saving ? "Adding…" : "Add to Book"}
      </button>
    </footer>
  </dialog>, document.body);
}
