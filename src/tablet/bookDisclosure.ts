import { useState } from "react";

// Stable IDs keep a renamed book or page in the same state on this tablet.
export function useBookDisclosure(id: string) {
  const key = "lancarbon.tablet.disclosure/" + id;
  const [states, setStates] = useState<Record<string, boolean>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
      return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    } catch { return {}; }
  });
  const isOpen = (node: string, fallback = true) => typeof states[node] === "boolean" ? states[node] : fallback;
  function setOpen(node: string, open: boolean) {
    if (states[node] === open) return;
    const next = { ...states, [node]: open };
    setStates(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* Keep the current session usable. */ }
  }
  return { isOpen, setOpen };
}
