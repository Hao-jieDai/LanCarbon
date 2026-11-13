import { useEffect, useRef, useState } from "react";
import type { Book } from "../shared/types";
export function AddToBookDialog({ books, apply, close }: { books: Book[]; apply(bookId: string): Promise<void>; close(): void }) {
  const ref = useRef<HTMLDialogElement>(null), [id, setId] = useState(books[0]?.id ?? "");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className="library-delete-dialog" aria-label="Add to Book" onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
    <h2>Add to Book</h2>
    {books.length ? <label>Book<select value={id} onChange={e => setId(e.target.value)}>{books.map(book => <option value={book.id} key={book.id}>{book.settings.title || "Untitled Book"}</option>)}</select></label> : <p>Create a Book first.</p>}
    {error && <p role="alert">{error}</p>}
    <div className="library-dialog-actions"><button disabled={busy} onClick={close}>Cancel</button><button disabled={busy || !id} onClick={() => {
      setBusy(true); void apply(id).then(close).catch(e => setError(String(e))).finally(() => setBusy(false));
    }}>Add</button></div>
  </dialog>;
}
