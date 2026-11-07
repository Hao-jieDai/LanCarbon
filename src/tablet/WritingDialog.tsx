import { useEffect, useRef, useState } from "react";
import { collectPageIds } from "../shared/books";
import type { TabletData } from "./model";
import { parentOf, type WritingAction } from "./writing";

export function WritingDialog({ data, action, apply, close }: {
  data: TabletData; action: WritingAction; apply(parent: string): Promise<void>; close(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const book = action.kind === "note" ? undefined : data.books.find(item => item.id === action.bookId);
  const pageId = "pageId" in action ? action.pageId : "";
  const page = book?.pages[pageId];
  const noteTitles = new Map(data.notes.map(note => [note.id, note.title]));
  const title = action.kind === "book" ? book?.settings.title : noteTitles.get(action.kind === "note" ? action.noteId : page?.noteId ?? "");
  const branch = new Set(book && page ? collectPageIds(book, [page.id]) : []);
  const moving = action.kind === "move", original = book && page ? parentOf(book, page.id) : "";
  const [parent, setParent] = useState(original), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const choices: { id: string; label: string }[] = [];
  const visited = new Set<string>();
  function visit(id: string, depth: number) {
    if (!book?.pages[id] || branch.has(id) || visited.has(id)) return;
    visited.add(id);
    const item = book.pages[id];
    choices.push({ id, label: "　".repeat(depth) + (id === book.homePageId ? "首页" : noteTitles.get(item.noteId) || "Untitled Page") });
    item.children.forEach(child => visit(child, depth + 1));
  }
  if (moving) book?.rootPageIds.forEach(id => visit(id, 0));
  return <dialog ref={dialog} className="library-delete-dialog writing-dialog" aria-labelledby="writing-action-title"
    onCancel={e => { e.preventDefault(); if (!busy) close(); }}>
    <h2 id="writing-action-title">{moving ? "移动页面" : action.kind === "book" ? "删除 Book" : action.kind === "note" ? "删除 Note" : "删除页面"}</h2>
    <p className="library-delete-name">{title || "Untitled"}</p>
    {moving ? <label>移动到<select value={parent} onChange={e => setParent(e.target.value)}>
      <option value="">本书顶层</option>{choices.map(choice => <option key={choice.id} value={choice.id}>{choice.label}</option>)}
    </select></label> : <p>{action.kind === "book" ? `将删除整本书，共 ${Object.keys(book?.pages ?? {}).length} 页。` :
      action.kind === "page" && branch.size > 1 ? `将删除本页及其 ${branch.size - 1} 个子页面。` : "将删除此项。"}下次同步时，对端也会删除。</p>}
    {error && <p role="alert">{error}</p>}
    <div className="library-dialog-actions"><button autoFocus disabled={busy} onClick={close}>取消</button>
      <button disabled={busy || (moving && original === parent)} onClick={() => {
        setBusy(true); void apply(parent).then(close).catch(e => setError(e instanceof Error ? e.message : String(e))).finally(() => setBusy(false));
      }}>{moving ? "确认移动" : "确认删除"}</button></div>
  </dialog>;
}
