import { useEffect, useRef } from "react";
import { EditorView } from "@codemirror/view";
import type { Theme } from "../shared/types";
import { markdownHighlighting } from "../editor/markdownHighlighting";
import { Compartment, EditorState } from "@codemirror/state";
import { basicSetup } from "codemirror";
import { markdown } from "@codemirror/lang-markdown";
function editorColors(theme: Theme) {
  return [EditorView.theme({}, { dark: theme === "dark" }), markdownHighlighting(theme)];
}

export function TabletEditor({ id, value, theme, onChange, onSelection }: { id: string; value: string; theme: Theme; onChange(value: string): void; onSelection(text: string): void }) {
  const root = useRef<HTMLDivElement>(null), changed = useRef(onChange), selected = useRef(onSelection); changed.current = onChange; selected.current = onSelection;
  const editor = useRef<EditorView>(undefined), colors = useRef(new Compartment());
  useEffect(() => {
    let frame = 0, lastRange = "";
    const report = (view: EditorView) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const range = view.state.selection.main;
        const text = view.state.sliceDoc(range.from, range.to);
        const identity = range.empty ? "" : JSON.stringify([range.from, range.to, text]);
        if (identity && identity !== lastRange) selected.current(text);
        lastRange = identity;
      });
    };
    const view = new EditorView({ parent: root.current!, state: EditorState.create({ doc: value, extensions: [basicSetup, markdown(), colors.current.of(editorColors(theme)), EditorView.lineWrapping,
      EditorView.updateListener.of(u => { if (u.docChanged) changed.current(u.state.doc.toString()); }),
      EditorView.domEventHandlers({ mouseup: (_,v) => report(v), keyup: (_,v) => report(v), touchend: (_,v) => report(v) }), EditorView.theme({ "&": { height: "100%", fontSize: "17px" }, ".cm-scroller": { overflow: "auto", lineHeight: "1.65", fontFamily: "Georgia,serif" }, "&.cm-focused": { outline: "none" } })] }) });
    editor.current = view;
    return () => { cancelAnimationFrame(frame); editor.current = undefined; view.destroy(); };
    // The document remounts after sync and when changing tabs. Ordinary edits retain IME/undo state.
  }, [id]);
  useEffect(() => { editor.current?.dispatch({effects: colors.current.reconfigure(editorColors(theme))}); }, [theme]);
  return <div className="tablet-editor" ref={root} />;
}
