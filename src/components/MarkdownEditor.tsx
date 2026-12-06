import { indentWithTab } from "@codemirror/commands";
import { markdownHighlighting } from "../editor/markdownHighlighting";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { Compartment, EditorState, Prec, StateEffect } from "@codemirror/state";
import { EditorView, keymap, placeholder } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { useEffect, useRef, useState } from "react";
import type { Theme } from "../shared/types";
import { applyDraft, openDraft, runCommand, type Command, type PanelDraft, type PanelKind } from "../editor/markdownTools";
import { FormattingToolbar } from "./FormattingToolbar";
import { MarkdownInsertDialog } from "./MarkdownInsertDialog";
import { AssetPanel } from "./AssetPanel";
import { assetMarkdown, MAX_ASSET_BYTES, MAX_IMAGE_BYTES, type Asset, type EditorNavigation } from "../shared/assets";
import type { Note, Book } from "../shared/types";
import { ImageSettingsDialog } from "./ImageSettingsDialog";
import { WorkspaceIcon } from "./WorkspaceIcon";
import { BibliographyPanel } from "./BibliographyPanel";

export interface EditorSession { state?: EditorState; scrollTop?: number; articleScrollTop?: number; previewScrollTop?: number }

interface MarkdownEditorProps {
  session?: EditorSession;
  initialPosition?: { cursor: number; editTop: number };
  onPositionChange?(change: { cursor?: number; editTop?: number }): void;
  navigation?: EditorNavigation | null;
  onNavigated?(): void;
  bibliographyBook?: Book;
  onBibliographyBookChange?(book:Book):void;
  resourceNotes?: Note[];
  resourceBooks?: Book[];
  onResourcesChanged?(workspace: import("../shared/types").WorkspaceFile): void;
  beforeResourceChange?(): Promise<void>;
  value: string;
  theme: Theme;
  visible?: boolean;
  compactToolbar?: boolean;
  onTextSelection?(text: string): void;
  importAttachments?(files: File[]): Promise<Asset[]>;
  onChange(value: string): void;
}

function editorTheme(theme: Theme) {
  const dark = theme === "dark";
  return [
    EditorView.theme({
      "&": {
        height: "100%",
        color: "var(--input-copy)",
        backgroundColor: "transparent",
        fontFamily: "var(--serif)",
        fontSize: "16px"
      },
      ".cm-scroller": { overflow: "auto", fontFamily: "inherit", lineHeight: "2" },
      ".cm-content": { minHeight: "100%", padding: "0 0 30px", caretColor: "var(--accent-light)" },
      ".cm-line": { padding: "0 10px" },
      ".cm-gutters": {
        minWidth: "42px",
        color: "var(--footer-copy)",
        backgroundColor: "transparent",
        border: "0"
      },
      ".cm-lineNumbers .cm-gutterElement": { padding: "0 12px 0 4px" },
      ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "rgba(178, 119, 119, .08)" },
      ".cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection": { backgroundColor: "var(--selection) !important" },
      "&.cm-focused": { outline: "none" },
      "&.cm-focused .cm-cursor": { borderLeftColor: "var(--accent-light)" },
      ".cm-placeholder": { color: "var(--placeholder)", fontStyle: "normal" },
      ".cm-panels, .cm-tooltip": { color: "var(--ink)", backgroundColor: "var(--surface)", borderColor: "var(--line)" },
      ".cm-searchMatch": { backgroundColor: "var(--accent-soft)", outline: "1px solid var(--accent)" }
    }, { dark }),
    markdownHighlighting(theme)
  ];
}

export function MarkdownEditor({ session, initialPosition, onPositionChange, value, theme, visible = true, onChange, onTextSelection, importAttachments, compactToolbar = false, resourceNotes = [], resourceBooks = [], beforeResourceChange, onResourcesChanged,bibliographyBook,onBibliographyBookChange,navigation,onNavigated }: MarkdownEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const selectionListener = useRef(onTextSelection);
  selectionListener.current = onTextSelection;
  const themeCompartmentRef = useRef(new Compartment());
  const [editorView, setEditorView] = useState<EditorView | null>(null);
  const [revision, setRevision] = useState(0);
  const [draft, setDraft] = useState<PanelDraft | null>(null);
  const [message, setMessage] = useState("");
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [imageSettings,setImageSettings]=useState<{source:string;cursor:number}|null>(null);
  const [citationsOpen,setCitationsOpen]=useState(false);
  const insertAssets = (items: Asset[], expected = viewRef.current) => {
    if (!items.length || !expected || viewRef.current !== expected) return;
    expected.dispatch(expected.state.replaceSelection(items.map(assetMarkdown).join("\n\n")));
    expected.focus(); setResourcesOpen(false);
  };
  const chooseAssets = async (imageOnly: boolean) => {
    const expected = viewRef.current;
    setImporting(true); setMessage("");
    try {
      await beforeResourceChange?.();
      const result = await window.notesDesktop.assets!.choose(imageOnly);
      if (result.ok) insertAssets(result.assets,expected); else if (!result.canceled) setMessage(result.error);
    } catch (error) { setMessage(String(error)); } finally { setImporting(false); }
  };
  const importFiles = async (files: File[], imageOnly: boolean) => {
    const expected = viewRef.current;
    setImporting(true); setMessage("");
    try {
      if (importAttachments) { insertAssets(await importAttachments(files), expected); return; }
      await beforeResourceChange?.();
      if (files.length > 20) throw new Error("Import up to 20 files at a time");
      const imported: Asset[] = [];
      for (const file of files) {
        if (file.size > (imageOnly ? MAX_IMAGE_BYTES : MAX_ASSET_BYTES)) throw new Error("File too large (images: 20 MB; attachments: 100 MB)");
        const base64 = await new Promise<string>((resolve,reject) => {
          const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1]); reader.onerror = () => reject(new Error("Could not read file")); reader.readAsDataURL(file);
        });
        const result = await window.notesDesktop.assets!.import(file.name || "Screenshot.png",base64,imageOnly);
        if (!result.ok) { if(result.canceled)continue;throw new Error(result.error); }
        imported.push(result.asset);
      }
      insertAssets(imported,expected);
    } catch (error) { setMessage(String(error)); } finally { setImporting(false); }
  };
  useEffect(() => {
    if (!visible || !importAttachments) return;
    const receive = (event: Event) => {
      const drop = event as CustomEvent<{ files: File[]; x: number; y: number }>;
      const view = viewRef.current;
      if (!view || importing) return;
      const pos = view.posAtCoords({ x: drop.detail.x, y: drop.detail.y });
      if (pos != null) view.dispatch({ selection: { anchor: pos } });
      void importFiles(drop.detail.files, false);
    };
    window.addEventListener("lancarbon-editor-files", receive);
    return () => window.removeEventListener("lancarbon-editor-files", receive);
  });
  const command = (value: Command) => {
    if (viewRef.current) setMessage(runCommand(viewRef.current, value) ?? "");
  };
  const panel = (kind: PanelKind) => {
    if (!viewRef.current) return;
    if (kind === "keyboard" && !viewRef.current.state.selection.main.empty) { command("kbd"); return; }
    try { setDraft(openDraft(viewRef.current, kind)); setMessage(""); }
    catch (error) { setMessage(error instanceof Error ? error.message : "This panel could not be opened."); }
  };
  const closePanel = () => { setDraft(null); requestAnimationFrame(() => viewRef.current?.focus()); };

  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

  useEffect(() => {
    if (!hostRef.current) return;
    let selectionFrame = 0, lastSelection = "";
    const reportSelection = (_event: Event, view: EditorView) => {
      cancelAnimationFrame(selectionFrame);
      selectionFrame = requestAnimationFrame(() => {
        const { from, to, empty } = view.state.selection.main;
        const text = view.state.sliceDoc(from, to);
        const range = empty ? "" : JSON.stringify([from, to, text]);
        if (range && range !== lastSelection) selectionListener.current?.(text);
        lastSelection = range;
      });
    };
    const extensions = [
          selectionListener.current ? EditorView.domEventHandlers({
            mouseup: reportSelection, keyup: reportSelection, touchend: reportSelection,
          }) : [],
          basicSetup,
          markdown({ base: markdownLanguage }),
          Prec.highest(keymap.of([
            { key: "Mod-z", run: () => { command("undo"); return true; } },
            { key: "Mod-Shift-z", run: () => { command("redo"); return true; } },
            { key: "Mod-b", run: () => { command("bold"); return true; } },
            { key: "Mod-i", run: () => { command("italic"); return true; } },
            { key: "Mod-k", run: () => { panel("link"); return true; }, preventDefault: true, stopPropagation: true }
          ])),
          keymap.of([indentWithTab]),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({ "aria-label": "Note content", spellcheck: "false", translate: "no" }),
          placeholder("Start writing here…"),
          themeCompartmentRef.current.of(editorTheme(theme)),
          EditorView.updateListener.of(update => {
            if (update.selectionSet || update.docChanged) onPositionChange?.({ cursor: update.state.selection.main.head });
            if (update.docChanged) onChangeRef.current(update.state.doc.toString());
            if (update.docChanged || update.selectionSet) setRevision(value => value + 1);
          })
        ];
    const baseState = session?.state && session.state.doc.eq(session.state.toText(value))
      ? session.state.update({ effects: StateEffect.reconfigure.of(extensions) }).state
      : EditorState.create({ doc: value, extensions });
    const state = initialPosition?.cursor
      ? baseState.update({ selection: { anchor: Math.min(initialPosition.cursor, baseState.doc.length) } }).state
      : baseState;
    const view = new EditorView({ parent: hostRef.current, state });
    const top = initialPosition?.editTop;
    if (top) view.requestMeasure({ read: () => top, write: y => { view.scrollDOM.scrollTop = y; } });
    else if (session?.scrollTop) requestAnimationFrame(() => { if (viewRef.current === view) view.scrollDOM.scrollTop = session.scrollTop!; });
    const scrolled = () => { if (view.scrollDOM.clientHeight) onPositionChange?.({ editTop: view.scrollDOM.scrollTop }); };
    if (onPositionChange) view.scrollDOM.addEventListener("scroll", scrolled, { passive: true });
    viewRef.current = view;
    setEditorView(view);
    return () => { cancelAnimationFrame(selectionFrame); view.scrollDOM.removeEventListener("scroll", scrolled); if (session) { session.state = view.state; session.scrollTop = view.scrollDOM.scrollTop; } viewRef.current = null; view.destroy(); };
    // The editor belongs to one note. External value/theme changes are handled
    // by the focused effects below without recreating selection or undo history.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const incoming = view.state.toText(value);
    // Compare lines as CodeMirror reads them so opening a CRLF file does not mark it edited.
    if (view.state.doc.eq(incoming)) return;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: incoming } });
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({ effects: themeCompartmentRef.current.reconfigure(editorTheme(theme)) });
  }, [theme]);

  useEffect(() => { if (visible) viewRef.current?.requestMeasure(); else { setDraft(null); setImageSettings(null); setResourcesOpen(false); setCitationsOpen(false); setMessage(""); } }, [visible]);
  useEffect(() => {
    const view = viewRef.current;
    if (!visible || !view || !navigation) return;
    const line = view.state.doc.line(Math.min(view.state.doc.lines, Math.max(1, navigation.line)));
    view.dispatch({ selection: { anchor: line.from, head: line.to }, effects: EditorView.scrollIntoView(line.from, { y: "center" }) });
    view.focus();
    if (navigation.bibliography && bibliographyBook) setCitationsOpen(true);
    onNavigated?.();
  }, [visible, navigation, bibliographyBook, onNavigated]);

  return <div className="markdown-workspace" hidden={!visible}
    data-text-selected={compactToolbar && editorView?.state.selection.ranges.some(range => !range.empty) || undefined}
    onPasteCapture={event => {
      if ((!window.notesDesktop?.assets && !importAttachments) || !event.clipboardData.files.length) return;
      const files = Array.from(event.clipboardData.files).filter(file => file.type.startsWith("image/"));
      if (!files.length) return;
      event.preventDefault(); event.stopPropagation(); if (!importing) void importFiles(files,true);
    }}
    onDragOver={event => { if ((window.notesDesktop?.assets || importAttachments) && event.dataTransfer.types.includes("Files")) event.preventDefault(); }}
    onDropCapture={event => {
      if ((!window.notesDesktop?.assets && !importAttachments) || !event.dataTransfer.files.length) return;
      event.preventDefault(); event.stopPropagation();
      const view = viewRef.current, pos = view?.posAtCoords({ x: event.clientX, y: event.clientY });
      if (view && pos != null) view.dispatch({ selection: { anchor: pos } });
      if (!importing) void importFiles(Array.from(event.dataTransfer.files),false);
    }}>
    {visible && window.notesDesktop?.assets && <div className="asset-toolbar" aria-label="Attachments">
      <button disabled={importing} onClick={() => void chooseAssets(true)}><WorkspaceIcon name="image"/>Insert image</button>
      <button disabled={importing} onClick={()=>{const view=viewRef.current;if(view)setImageSettings({source:view.state.doc.toString(),cursor:view.state.selection.main.head});}}><WorkspaceIcon name="properties"/>Image settings</button>
      <button disabled={importing} onClick={() => void chooseAssets(false)}><WorkspaceIcon name="clip"/>Attach file</button>
      <button disabled={importing} onClick={() => setResourcesOpen(true)}><WorkspaceIcon name="folder"/>Resources</button>
      {bibliographyBook&&<button disabled={importing} onClick={()=>setCitationsOpen(true)}><WorkspaceIcon name="citation"/>Citations</button>}
      {importing && <span role="status">Importing…</span>}
    </div>}
    {visible && <FormattingToolbar compact={compactToolbar} view={editorView} revision={revision} onCommand={command} onPanel={panel} />}
    {message && <div className="format-notice" role="status"><span>{message}</span><button type="button" aria-label="Dismiss formatting notice" onClick={() => setMessage("")}>×</button></div>}
    <div className="content-input markdown-editor" ref={hostRef} />
    {visible && resourcesOpen && <AssetPanel onResourcesChanged={onResourcesChanged} notes={resourceNotes} books={resourceBooks} beforeChange={beforeResourceChange} onInsert={asset => insertAssets([asset])} onClose={() => setResourcesOpen(false)} />}
    {visible&&citationsOpen&&bibliographyBook&&onBibliographyBookChange&&<BibliographyPanel book={bibliographyBook} notes={resourceNotes} beforeChange={beforeResourceChange} onBookChange={onBibliographyBookChange} onClose={()=>setCitationsOpen(false)} onInsert={text=>{const view=viewRef.current;if(!view)return;const range=view.state.selection.main;view.dispatch({changes:{from:range.from,to:range.to,insert:text},selection:{anchor:range.from+text.length}});view.focus();}}/>}
    {visible && imageSettings && <ImageSettingsDialog source={imageSettings.source} cursor={imageSettings.cursor} onClose={()=>setImageSettings(null)} onApply={(image,replacement)=>{
      const view=viewRef.current;if(!view||view.state.doc.toString()!==imageSettings.source)return "The source changed. Reopen Image settings.";
      const before=imageSettings.source.slice(0,image.from),after=imageSettings.source.slice(image.to);
      const insert=(before&&!before.endsWith("\n\n")?"\n\n":"")+replacement+(after&&!after.startsWith("\n\n")?"\n\n":"");
      view.dispatch({changes:{from:image.from,to:image.to,insert}});setImageSettings(null);view.focus();
    }}/>}
    {visible && draft && <MarkdownInsertDialog initial={draft} onClose={closePanel} onApply={(next, remove) => {
      if (!viewRef.current) return "The editor is closed.";
      const error = applyDraft(viewRef.current, next, remove);
      if (!error) closePanel();
      return error;
    }} />}
  </div>;
}
