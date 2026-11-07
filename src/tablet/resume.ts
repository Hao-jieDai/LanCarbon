export interface WorkspaceLayout {
  tabs: string[];
  active: string;
  section: string;
  previews: string[];
}
interface ViewPosition {
  cursor: number;
  editTop: number;
  index: number;
  fraction: number;
}

const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every(key => typeof key === "string");
const positive = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;

// View preferences live in ArkWeb on this device, separate from the synced workspace.
export class TabletResume {
  private prefix: string;
  private positions = new Map<string, ViewPosition>();
  private dirty = new Set<string>();
  private timer?: ReturnType<typeof setTimeout>;
  constructor(readonly root: string) {
    this.prefix = "lancarbon.tablet.resume.1/" + encodeURIComponent(root) + "/";
  }
  private read(key: string) {
    try { return JSON.parse(localStorage.getItem(this.prefix + key) ?? "null"); } catch { return null; }
  }
  private write(key: string, value: unknown) {
    try { localStorage.setItem(this.prefix + key, JSON.stringify(value)); } catch { /* Browsing still works if storage is unavailable. */ }
  }
  layout(): WorkspaceLayout | undefined {
    const saved = this.read("layout");
    if (!saved || !strings(saved.tabs) || !strings(saved.previews) || typeof saved.active !== "string" ||
        !["notes", "books", "library"].includes(saved.section)) return;
    return saved;
  }
  saveLayout(layout: WorkspaceLayout) { this.write("layout", layout); }
  position(key: string): ViewPosition {
    let position = this.positions.get(key);
    if (!position) {
      const saved = this.read(key);
      position = { cursor: Math.floor(positive(saved?.cursor)), editTop: positive(saved?.editTop),
        index: Math.floor(positive(saved?.index)), fraction: Math.min(1, positive(saved?.fraction)) };
      this.positions.set(key, position);
    }
    return position;
  }
  update(key: string, change: Partial<ViewPosition>) {
    Object.assign(this.position(key), change);
    this.dirty.add(key);
    this.timer ??= setTimeout(() => this.flush(), 100);
  }
  flush() {
    clearTimeout(this.timer); this.timer = undefined;
    for (const key of this.dirty) this.write(key, this.positions.get(key));
    this.dirty.clear();
  }
}

// A fraction of scrollable height survives a width change or a late-loading image.
export function rememberScroll(element: HTMLElement, initial: number, save: (fraction: number) => void) {
  const restore = () => { element.scrollTop = initial * Math.max(0, element.scrollHeight - element.clientHeight); };
  restore();
  let restoredTop = element.scrollTop;
  const imageLoaded = () => {
    // An annotation jump or manual scroll takes precedence over pending image layout.
    if (Math.abs(element.scrollTop - restoredTop) > 1) return;
    restore(); restoredTop = element.scrollTop;
  };
  const record = () => {
    const height = element.scrollHeight - element.clientHeight;
    if (element.clientHeight && height > 0) {
      if (Math.abs(element.scrollTop - restoredTop) > 1) element.removeEventListener("load", imageLoaded, true);
      save(Math.max(0, Math.min(1, element.scrollTop / height)));
    }
  };
  if (initial > 0) element.addEventListener("load", imageLoaded, true);
  element.addEventListener("scroll", record, { passive: true });
  return () => {
    element.removeEventListener("scroll", record);
    element.removeEventListener("load", imageLoaded, true);
  };
}
