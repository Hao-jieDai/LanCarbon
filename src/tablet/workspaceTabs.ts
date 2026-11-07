import { useEffect, useMemo, useState } from "react";
import type { TabletData } from "./model";

export const noteTab = (id: string) => "note/" + id;
export const fileTab = (id: string) => "file/" + id;
export const libraryTab = "library";

export function useWorkspaceTabs(data: TabletData) {
  const titles = useMemo(() => new Map<string, string>([
    [libraryTab, "Library"],
    ...data.notes.map(n => [noteTab(n.id), n.title || "Untitled Note"] as const),
    ...data.documents.map(d => [fileTab(d.id), d.title] as const),
    ...data.assets.filter(a => !a.documentId).map(a => [fileTab(a.id), a.name] as const),
  ]), [data.notes, data.documents, data.assets]);
  const [keys, setKeys] = useState<string[]>([]), [selected, setSelected] = useState("");
  const visible = keys.filter(key => titles.has(key));
  const activeKey = visible.includes(selected) ? selected : visible.at(-1) ?? "";
  useEffect(() => {
    setKeys(old => old.some(key => !titles.has(key)) ? old.filter(key => titles.has(key)) : old);
  }, [titles]);
  function open(key: string) {
    setKeys(old => old.includes(key) ? old : [...old, key]);
    setSelected(key);
  }
  function close(key: string) {
    const remaining = visible.filter(k => k !== key);
    setKeys(remaining);
    return key === activeKey ? remaining[visible.indexOf(key)] ?? remaining.at(-1) ?? "" : activeKey;
  }
  return { visible, titles, activeKey, open, close };
}
