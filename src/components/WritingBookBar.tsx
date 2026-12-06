import { useRef, useState } from "react";
import { ChatIcon } from "./ChatIcon";
import { DeleteIcon } from "./Icons";
import { WorkspaceIcon } from "./WorkspaceIcon";

export interface WritingBookActions {
  build(): void;
  publish(): void;
  settings(): void;
  exportSource(): void;
  deleteBook(): void;
}

export function WritingBookBar({ title, actions }: { title: string; actions: WritingBookActions }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  function choose(action: () => void) {
    setOpen(false);
    trigger.current?.focus();
    action();
  }
  return <header className="writing-book-bar">
    <div className="writing-book-name"><WorkspaceIcon name="book"/><strong title={title}>{title}</strong></div>
    <div className="writing-book-actions">
      <button type="button" className="writing-build" onClick={actions.build}><WorkspaceIcon name="build"/>Build</button>
      <button type="button" className="writing-publish" onClick={actions.publish}><WorkspaceIcon name="publish"/>Publish</button>
      <div className="writing-more" onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }} onKeyDown={event => {
        if (event.key === "Escape" && open) { event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
      }}>
        <button type="button" ref={trigger} className="writing-more-trigger" aria-label="Book actions" title="Book actions" aria-expanded={open} onClick={() => setOpen(!open)}><ChatIcon name="more"/></button>
        {open && <div className="writing-book-menu" role="group" aria-label="Book actions" onKeyDown={event => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
          const i = buttons.indexOf(event.target as HTMLButtonElement);
          event.preventDefault();
          buttons[(i + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
        }}>
          <button type="button" onClick={() => choose(actions.settings)}><WorkspaceIcon name="properties"/>Book settings</button>
          <button type="button" onClick={() => choose(actions.exportSource)}><ChatIcon name="export"/>Export Book source</button>
          <button type="button" className="danger" onClick={() => choose(actions.deleteBook)}><DeleteIcon/>Delete Book</button>
        </div>}
      </div>
    </div>
  </header>;
}
