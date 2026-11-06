import { useEffect, useRef } from "react";
import { EditorView } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { basicSetup } from "codemirror";
import { markdown } from "@codemirror/lang-markdown";
export function TabletEditor({ id, value, onChange, onSelection }: { id: string; value: string; onChange(value: string): void; onSelection(text: string): void }) {
  const root = useRef<HTMLDivElement>(null), changed = useRef(onChange), selected = useRef(onSelection); changed.current = onChange; selected.current = onSelection;
  useEffect(() => {
    const view = new EditorView({ parent: root.current!, state: EditorState.create({ doc: value, extensions: [basicSetup, markdown(), EditorView.lineWrapping, EditorView.updateListener.of(u => { if (u.docChanged) changed.current(u.state.doc.toString()); if (u.selectionSet && !u.state.selection.main.empty) selected.current(u.state.sliceDoc(u.state.selection.main.from, u.state.selection.main.to)); }), EditorView.theme({ "&": { height: "100%", fontSize: "17px" }, ".cm-scroller": { overflow: "auto", fontFamily: "Georgia,serif" }, "&.cm-focused": { outline: "none" } })] }) });
    return () => view.destroy();
    // The document remounts after sync and when changing tabs. Ordinary edits retain IME/undo state.
  }, [id]);
  return <div className="tablet-editor" ref={root} />;
}
