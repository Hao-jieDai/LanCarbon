import { useLayoutEffect, useState } from "react";
import type { Theme } from "../shared/types";

const storageKey = "lancarbon-theme-v1";
export function useColorTheme(fallback: Theme) {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved === "dark" || saved === "light" ? saved : fallback;
    } catch { return fallback; }
  });
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem(storageKey, theme); } catch { /* The current session still uses the selected theme. */ }
  }, [theme]);
  return [theme, setTheme] as const;
}

export function ThemeSwitch({theme, onChange}: {theme: Theme; onChange(theme: Theme): void}) {
  return <div className="theme-switch" role="group" aria-label="Choose theme">
    <button className="theme-option" aria-pressed={theme === "light"} onClick={() => onChange("light")}><span>☀</span> Light</button>
    <button className="theme-option" aria-pressed={theme === "dark"} onClick={() => onChange("dark")}><span>☾</span> Dark</button>
  </div>;
}
