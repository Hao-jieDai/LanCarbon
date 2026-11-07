import { useEffect, useMemo, useState } from "react";
import type { TabletData } from "./model";

import { guidePages } from "./guide";

export const noteTab = (id: string) => "note/" + id;
export const fileTab = (id: string) => "file/" + id;
export const readmeTab = "system/tablet-readme";
export const libraryWorkspace = "library";

export function workspaceTitles(data: TabletData) {
  return new Map<string, string>([
    [readmeTab, "ReadMe · HarmonyOS"],
    ...guidePages.map(page => [page.key, page.title] as const),
    ...data.notes.map(n => [noteTab(n.id), n.title || "Untitled Note"] as const),
    ...data.documents.map(d => [fileTab(d.id), d.title] as const),
    ...data.assets.filter(a => !a.documentId).map(a => [fileTab(a.id), a.name] as const),
  ]);
}

export function useWorkspaceTabs(data: TabletData) {
  const titles = useMemo(() => workspaceTitles(data), [data.notes, data.documents, data.assets]);
  const [keys, setKeys] = useState<string[]>([]), [selected, setSelected] = useState("");
  const visible = keys.every(key => titles.has(key)) ? keys : keys.filter(key => titles.has(key));
  const activeKey = !selected || selected === libraryWorkspace || visible.includes(selected) ? selected
    : selected.startsWith("file/") ? libraryWorkspace : visible.at(-1) ?? "";
  useEffect(() => {
    setKeys(old => old.some(key => !titles.has(key)) ? old.filter(key => titles.has(key)) : old);
  }, [titles]);
  function open(key: string) {
    if (key && key !== libraryWorkspace) setKeys(old => old.includes(key) ? old : [...old, key]);
    setSelected(key);
  }
  function close(key: string) {
    const remaining = visible.filter(k => k !== key);
    setKeys(remaining);
    if (key !== activeKey) return activeKey;
    const neighbor = remaining[visible.indexOf(key)] ?? remaining.at(-1) ?? "";
    return key.startsWith("file/") && !neighbor.startsWith("file/") ? libraryWorkspace : neighbor;
  }
  function restore(keys: string[], active: string) { setKeys(keys); setSelected(active); }
  return { visible, titles, activeKey, open, close, restore };
}
