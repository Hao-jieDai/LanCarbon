import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { TodoChecklist } from "./TodoChecklist";
import { TODO_NOTE_ID } from "../shared/todo";
import { getStats, parseTags } from "../shared/notes";
import type { Note, Book, SaveState, Theme } from "../shared/types";
import { ChatIcon } from "./ChatIcon";
import { WorkspaceIcon } from "./WorkspaceIcon";
import { WritingBookBar, type WritingBookActions } from "./WritingBookBar";
import { SidebarIcon, DeleteIcon, PinIcon } from "./Icons";
import { MarkdownEditor, type EditorSession } from "./MarkdownEditor";
import { MarkdownPreview, type PreviewHeading } from "./MarkdownPreview";
import type { PreviewDocument } from "../preview/mystPreview";
import type { EditorNavigation } from "../shared/assets";

interface EditorProps {
  session?: EditorSession;
  bookActions?: WritingBookActions;
  pageLocation?: string;
  isBookWorkspace?: boolean;
  rightOpen?: boolean;
  onToggleChat?(): void;
  navigation?: EditorNavigation | null;
  onNavigated?(): void;
  bibliographyBook?: Book;
  onBibliographyBookChange?(book:Book):void;
  resourceNotes?: Note[];
  resourceBooks?: Book[];
  onResourcesChanged?(workspace: import("../shared/types").WorkspaceFile): void;
  beforeResourceChange?(): Promise<void>;
  note: Note | null;
  saveState: SaveState;
  theme: Theme;
  viewMode: "edit" | "preview";
  onViewModeChange(mode: "edit" | "preview"): void;
  previewDocuments?: PreviewDocument[];
  previewNavigation?: { noteId: string; anchor: string; sequence: number } | null;
  onPreviewNavigate?(noteId: string, anchor: string): void;
  onPreviewNavigated?(): void;
  booksAvailable?: boolean;
  onChange(patch: Partial<Pick<Note, "title" | "content" | "tags">>): void;
  onNew(): void;
  onPin(): void;
  onDelete(): void;
  onAddToBook?(): void;
  onReturnToNotes?(): void;
  onPageProperties?(): void;
  onOpenSidebar(): void;
  onExportPdf?(): void;
  pdfExporting?: boolean;
  pdfNotice?: string;
  onDismissPdfNotice?(): void;
}

function longDate(iso: string): string {
  return new Date(iso).toLocaleString("en-US", { year: "numeric", month: "long", day: "numeric", weekday: "long", hour: "2-digit", minute: "2-digit" });
}

const statusCopy: Record<SaveState, string> = {
  saved: "All changes saved",
  saving: "Saving…",
  error: "Save failed — edit again to retry"
};

export function Editor(props: EditorProps) {
  const article = useRef<HTMLDivElement>(null);
  const [outline, setOutline] = useState<PreviewHeading[]>([]);
  const [activeHeading, setActiveHeading] = useState("");
  const inBook = !!props.isBookWorkspace;
  const preview = props.viewMode === "preview";
  useLayoutEffect(() => {
    const element = article.current, session = props.session;
    if (!element || !session) return;
    const key = preview ? "previewScrollTop" : "articleScrollTop";
    element.scrollTop = session[key] ?? 0;
  }, [props.session, preview, outline.length]);
  useEffect(() => {
    const scroller = article.current;
    if (!scroller || !preview || outline.length < 2) return;
    let frame = 0;
    function locate() {
      const top = scroller!.getBoundingClientRect().top + 48;
      const headings = scroller!.querySelectorAll<HTMLElement>(".preview-body :is(h1,h2,h3)[id]");
      let first = 0, end = headings.length;
      while (first < end) {
        const mid = (first + end) >>> 1;
        if (headings[mid].getBoundingClientRect().top <= top) first = mid + 1;
        else end = mid;
      }
      setActiveHeading(headings[Math.max(0, first - 1)]?.id ?? "");
    }
    function onScroll() { cancelAnimationFrame(frame); frame = requestAnimationFrame(locate); }
    locate();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => { scroller.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, [preview, outline]);
  const stats = getStats(props.note?.content ?? "");
  const [tagsDraft, setTagsDraft] = useState("");
  const { viewMode, onViewModeChange: setViewMode } = props;
  const viewShortcut = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "Cmd+E" : "Ctrl+E";

  useEffect(() => {
    setTagsDraft(props.note?.tags.join(", ") ?? "");
  }, [props.note?.id]);

  return (
    <section className={`editor-panel writing-panel ${inBook ? "writing-book" : "writing-note"}`}>
      {props.bookActions && props.bibliographyBook && <WritingBookBar title={props.bibliographyBook.settings.title} actions={props.bookActions}/>}
      <header className="editor-toolbar">
        <button className="icon-button mobile-menu" title="Show sidebar" aria-label="Open notes list" onClick={props.onOpenSidebar}><SidebarIcon/></button>
        <div className="editor-toolbar-left">
          {inBook && props.pageLocation && <span className="writing-location" title={props.pageLocation}>{props.pageLocation}</span>}
          {props.note && <div className="view-mode-control">
            <div className="view-mode-switch" aria-label="Editor view" title={`Switch Edit / Preview · ${viewShortcut}`}>
              <button aria-pressed={viewMode === "edit"} onClick={() => setViewMode("edit")}>Edit</button>
              <button aria-pressed={viewMode === "preview"} onClick={() => setViewMode("preview")}>Preview</button>
            </div>

          </div>}
        </div>
        <div className="toolbar-actions">
          {props.onToggleChat && <button className="writing-action writing-chat-toggle" aria-label="AI Chat" title="AI Chat" aria-pressed={props.rightOpen} onClick={props.onToggleChat}><WorkspaceIcon name="sparkles"/><span>AI Chat</span></button>}
          {props.onExportPdf && <button className="writing-action" aria-label={props.pdfExporting ? "Exporting PDF…" : "Export PDF"} disabled={!props.note || props.pdfExporting} title="Export this page as PDF" onClick={props.onExportPdf}><ChatIcon name="export"/><span>{props.pdfExporting ? "Exporting PDF…" : "Export PDF"}</span></button>}
          <button className="writing-action writing-delete" disabled={!props.note} aria-label={inBook ? "Delete page" : "Delete note"} title={inBook ? "Delete page" : "Delete note"} onClick={props.onDelete}><DeleteIcon/><span>{inBook ? "Delete page" : "Delete note"}</span></button>
          <div className="writing-secondary">
            {props.onAddToBook && <button className="writing-action" aria-label="Add to Book" title="Add to Book" disabled={!props.note || !props.booksAvailable} onClick={props.onAddToBook}><WorkspaceIcon name="book"/></button>}
            {props.onReturnToNotes && <button type="button" className="writing-action return-note-button" aria-label="Return to Notes" title="Return to Notes" onClick={props.onReturnToNotes}><WorkspaceIcon name="return"/></button>}
            {props.onPageProperties && <button className="writing-action" aria-label="Page Properties" title="Page Properties" onClick={props.onPageProperties}><WorkspaceIcon name="properties"/></button>}
            <button className="writing-action" disabled={!props.note} aria-label={props.note?.pinned ? "Unpin note" : "Pin note"} aria-pressed={!!props.note?.pinned} title={props.note?.pinned ? "Unpin note" : "Pin note"} onClick={props.onPin}><PinIcon/></button>
          </div>
        </div>
      </header>
      {props.pdfNotice && <div className="pdf-notice" role="status"><span>{props.pdfNotice}</span><button type="button" className="icon-button" aria-label="Dismiss PDF export notice" onClick={props.onDismissPdfNotice}>×</button></div>}

      {props.note ? (
        <div className="writing-scroll" ref={article} onScroll={event => {
          if (props.session) props.session[preview ? "previewScrollTop" : "articleScrollTop"] = event.currentTarget.scrollTop;
        }}>
        <div className={`writing-desk${preview && outline.length > 1 ? " has-outline" : ""}`}>
        <article className={`editor ${preview ? "writing-preview" : "writing-edit"}`} spellCheck={false}>
          <header className="writing-doc-head">
            <textarea rows={1} onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }} spellCheck={false} autoCorrect="off" autoCapitalize="off" className="title-input" aria-label="Note title" placeholder={inBook ? "Untitled page" : "Untitled Note"} maxLength={120} value={props.note.title} onChange={event => props.onChange({ title: event.target.value.replace(/[\r\n]+/g, " ") })} />
            <div className="writing-metadata">
              <time className="date-line" dateTime={props.note.updatedAt}>{longDate(props.note.updatedAt)}</time>
              <label className="tag-area"><span className="tag-prefix" aria-hidden="true">#</span><input spellCheck={false} autoCorrect="off" autoCapitalize="off" aria-label="Tags" placeholder="Add tags, separated by commas" value={tagsDraft} onChange={event => { setTagsDraft(event.target.value); props.onChange({ tags: parseTags(event.target.value) }); }} /></label>
            </div>
          </header>
          {props.note.id === TODO_NOTE_ID && <TodoChecklist content={props.note.content} onChange={content => props.onChange({ content })}/>}
          <MarkdownEditor session={props.session} navigation={props.navigation} onNavigated={props.onNavigated} bibliographyBook={props.bibliographyBook} onBibliographyBookChange={props.onBibliographyBookChange} onResourcesChanged={props.onResourcesChanged} key={props.note.id} resourceNotes={props.resourceNotes} resourceBooks={props.resourceBooks} beforeResourceChange={props.beforeResourceChange} value={props.note.content} theme={props.theme} visible={viewMode === "edit"} onChange={content => props.onChange({ content })} />
          <MarkdownPreview content={props.note.content} visible={viewMode === "preview"} document={props.previewDocuments?.find(doc => doc.id === props.note?.id)} documents={props.previewDocuments} navigation={props.previewNavigation} onNavigate={props.onPreviewNavigate} onNavigated={props.onPreviewNavigated} onHeadingsChange={inBook ? undefined : setOutline}/>
        </article>
        {preview && !inBook && outline.length > 1 && <nav className="writing-outline" aria-label="On this note">
          <h2>On this note</h2>
          {outline.map(heading => <button type="button" key={heading.id} aria-current={activeHeading === heading.id ? "location" : undefined}
            onClick={() => article.current?.querySelector<HTMLElement>(`.preview-body #${CSS.escape(heading.id)}`)?.scrollIntoView({ block: "start" })}>{heading.title}</button>)}
        </nav>}
        </div></div>
      ) : (
        <div className="empty-editor">
          <h2>{inBook ? "Choose a Book" : "Choose a Note"}</h2>
          <button className="new-note compact" onClick={props.onNew}>{inBook ? "Create a Book" : "New Note"}</button>
        </div>
      )}

      <footer className="editor-footer"><span>{stats.chars} chars · {stats.lines} lines</span><span className={`save-status ${props.saveState === "error" ? "error" : ""}`} role="status"><i className="status-dot" />{statusCopy[props.saveState]}</span></footer>
    </section>
  );
}
