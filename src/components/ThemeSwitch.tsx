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

export function ThemeToggle({theme, onChange}: {theme: Theme; onChange(theme: Theme): void}) {
  const next = theme === "dark" ? "light" : "dark";
  const label = `Switch to ${next} theme`;
  return <button type="button" aria-label={label} title={label} onClick={() => onChange(next)}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {next === "light"
        ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></>
        : <path d="M20.5 14.6A9 9 0 0 1 9.4 3.5a9 9 0 1 0 11.1 11.1Z"/>}
    </svg>
  </button>;
}
