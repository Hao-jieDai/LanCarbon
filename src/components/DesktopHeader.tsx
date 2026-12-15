import { useEffect, useRef, useState } from "react";
import type { WorkspaceMode } from "../shared/research";
import type { Theme } from "../shared/types";
import { WorkspaceIcon } from "./WorkspaceIcon";
import { ActivityMark } from "./ActivityMark";

const workspaces = [
  { mode: "notes", label: "Notes", icon: "note" },
  { mode: "book", label: "Books", icon: "book" },
  { mode: "research", label: "Workshop", icon: "workshop" },
  { mode: "library", label: "Library", icon: "library" },
] as const;

interface Props {
  mode: WorkspaceMode;
  theme: Theme;
  inert: boolean;
  onModeChange(mode: WorkspaceMode): void;
  onThemeChange(theme: Theme): void;
  onSync(): void;
  syncActivity?: "sync" | "done";
  onDevices(): void;
  onEnvironmentSetup(): void;
  onDataLocation(): void;
}

export function DesktopHeader(props: Props) {
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsGroup = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!toolsOpen) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !toolsGroup.current?.contains(event.target)) setToolsOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [toolsOpen]);
  return <header className="desktop-head" inert={props.inert} data-translation-exclude>
    <div className="brand"><img className="brand-mark" src={props.theme === "dark" ? "./icon-dark.png" : "./icon.png"} alt="" /><strong>LanCarbon</strong></div>
    <nav className="workspace-tabs" aria-label="Workspace mode">
      {workspaces.map(({mode, label, icon}) => <button key={mode} aria-pressed={props.mode === mode} aria-current={props.mode === mode ? "page" : undefined}
        aria-keyshortcuts={mode === "book" || mode === "notes" ? "Control+Q" : undefined}
        title={mode === "book" || mode === "notes" ? label + " (Ctrl+Q)" : label} onClick={() => props.onModeChange(mode)}>
        <WorkspaceIcon name={icon}/>{label}
      </button>)}
    </nav>
    <div className="header-utilities">
      <span id="translation-toggle-slot" />
      <span className="sync-control"><button title="Sync" onClick={props.onSync} aria-label="Sync"
          aria-busy={props.syncActivity === "sync"} data-activity={props.syncActivity}>
          {props.syncActivity ? <ActivityMark kind={props.syncActivity}/> : <WorkspaceIcon name="sync"/>}<span>Sync</span>
        </button>
        <button title="Devices" aria-label="Devices" onClick={props.onDevices}><WorkspaceIcon name="down"/></button></span>
      <div ref={toolsGroup} className="tools-group"
        onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setToolsOpen(false); }}
        onKeyDown={event => { if (event.key === "Escape" && toolsOpen) { event.preventDefault(); event.stopPropagation(); setToolsOpen(false); trigger.current?.focus(); } }}>
        <button ref={trigger} title="Workspace tools" aria-label="Workspace tools" aria-expanded={toolsOpen}
          onClick={() => setToolsOpen(!toolsOpen)}><WorkspaceIcon name="settings"/></button>
        {toolsOpen && <div className="workspace-tools-menu" role="group" aria-label="Workspace tools">
          <button onClick={() => { setToolsOpen(false); props.onEnvironmentSetup(); }}><WorkspaceIcon name="workshop"/>Environment Setup</button>
          <button onClick={() => { setToolsOpen(false); props.onDataLocation(); }}><WorkspaceIcon name="folder"/>Data Location</button>
        </div>}
      </div>
      <div className="header-themes" role="group" aria-label="Choose theme">
        {(["light", "dark"] as const).map(theme => <button key={theme} title={theme === "light" ? "Light" : "Dark"}
          aria-label={`Switch to ${theme} theme`} aria-pressed={props.theme === theme} onClick={() => props.onThemeChange(theme)}>
          <WorkspaceIcon name={theme === "light" ? "sun" : "moon"}/><span>{theme === "light" ? "Light" : "Dark"}</span>
        </button>)}
      </div>
    </div>
  </header>;
}
