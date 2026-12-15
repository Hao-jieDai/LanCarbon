import { validReaderId } from "./readerTabs";
import type { Note, WorkspaceSortOrder } from "./types";
import { compareWorkspaceItems } from "./workspaceSorting";

export const MAX_NOTES = 10_000;
export const MAX_TITLE_LENGTH = 120;
export const MAX_CONTENT_LENGTH = 2_000_000;
export const MAX_TAGS = 12;
export const MAX_TAG_LENGTH = 40;
export const GUIDE_NOTE_ID = "lancarbon-usage-guide";
export const RELEASE_README_ID = "lancarbon-release-readme";
export const RELEASE_VERSION = "2.6.6";

export const RELEASE_README_CONTENT = `# LanCarbon ${RELEASE_VERSION}

## What's new

- The new Logo includes the handwritten LanCarbon name on desktop and installer icons at 48 pixels and larger. Smaller icons, the window, the top bar and the default Book website tab keep the artwork alone.

## 2.6.5

- The new Logo appears in the workspace, Windows app icon, installer and built-in guide. The top bar follows your light or dark theme.
- Rebuild a Book to use the new default tab icon on its website. Publish again to update a live site. Custom logos and favicons stay unchanged.

## 2.6.4

- In **Library**, hold **Ctrl** and click files to toggle them individually. Use **Shift** to select a range, **Ctrl+A** to select all eligible files in the current view and **Esc** to clear the selection. The floating toolbar lets you export or delete selected files and move imported documents.
- Before deleting one or more **Library** files or attachments, review the affected references and any stored versions. The confirmation opens with **Cancel** focused. Press **Esc** to back out. These dialogs follow your light or dark theme, as do confirmations for **Return to Notes**, chat deletion and Library folder deletion. File and folder pickers still use Windows dialogs.
- **Translate**, **AI Chat**, **Sync** and **Build** show when work is in progress and when it finishes. Buttons respond to hover and press, and the translation panel and some menus have a frosted background. Dark mode uses a muted, deep rose for primary buttons.

---

## 主要更新

- 桌面和安装程序的新版 Logo 在 48 像素及以上尺寸带有手写的 LanCarbon 字样。更小的图标、运行窗口、顶栏和 Book 网站默认标签页图标保留纯图案。

## 2.6.5

- 工作区、Windows 应用图标、安装程序和内置教程已换用新版 Logo。顶栏图标随浅色和深色主题切换。
- 重新 Build 后，书籍网站会使用新版默认标签页图标。已上线的网站需要再次 Publish 才能更新。自定义 Logo 和 favicon 保持不变。

## 2.6.4

- 在 **Library** 中，按住 **Ctrl** 点击文件可逐个选中或取消，按住 **Shift** 点击可连续选择。按 **Ctrl+A** 全选当前列表中可操作的文件，按 **Esc** 取消选择。使用浮动工具栏批量导出、删除文件或移动导入的文档。
- 删除单个或多个 **Library** 文件及附件前，可先核对受影响的引用位置和相关版本。确认窗口默认选中 **Cancel**，按 **Esc** 即可取消。删除文件、附件、聊天和 Library 文件夹，以及将书页退回 Notes 时，确认窗口都会跟随浅色或深色主题。选择文件和目录仍使用 Windows 系统窗口。
- **Translate、AI Chat、Sync、Build** 显示任务进行中和完成时的状态。按钮在悬停和按下时有轻微反馈，翻译浮窗和部分菜单采用磨砂背景。深色模式的主按钮统一为低饱和度的暗红粉色。`;

export function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createNote(overrides: Partial<Note> = {}): Note {
  const now = new Date().toISOString();
  return {
    id: makeId(),
    title: "Untitled Note",
    content: "",
    tags: [],
    pinned: false,
    createdAt: now,
    updatedAt: now,
    ...overrides
  };
}

function validDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

export function normalizeNote(value: unknown): Note | null {
  if (!value || typeof value !== "object") return null;
  const note = value as Partial<Note>;
  const fallback = new Date().toISOString();
  return createNote({
    id: typeof note.id === "string" && note.id ? note.id.slice(0, 200) : makeId(),
    title: typeof note.title === "string"
      ? (note.title === "无标题笔记" ? "Untitled Note" : note.title.slice(0, MAX_TITLE_LENGTH))
      : "Untitled Note",
    content: typeof note.content === "string" ? note.content.slice(0, MAX_CONTENT_LENGTH) : "",
    tags: Array.isArray(note.tags)
      ? [...new Set(note.tags.filter((tag): tag is string => typeof tag === "string").map(tag => tag.slice(0, MAX_TAG_LENGTH)))].slice(0, MAX_TAGS)
      : [],
    pinned: Boolean(note.pinned),
    ...(validReaderId(note.annotationSourceId) ? { annotationSourceId: note.annotationSourceId } : {}),
    createdAt: validDate(note.createdAt) ? note.createdAt : fallback,
    updatedAt: validDate(note.updatedAt) ? note.updatedAt : fallback
  });
}

export function normalizeNotes(value: unknown): Note[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_NOTES).map(normalizeNote).filter((note): note is Note => note !== null);
}

export function sortNotes(notes: Note[], order: WorkspaceSortOrder = "updated"): Note[] {
  return [...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || compareWorkspaceItems(a, b, order));
}

export function filterNotes(notes: Note[], query = "", filter: "all" | "pinned" = "all", order: WorkspaceSortOrder = "updated"): Note[] {
  const needle = query.trim().toLocaleLowerCase("zh-CN");
  return sortNotes(notes, order).filter(note => {
    if (filter === "pinned" && !note.pinned) return false;
    if (!needle) return true;
    return [note.title, note.content, ...note.tags].join(" ").toLocaleLowerCase("zh-CN").includes(needle);
  });
}

export function getStats(content: string): { chars: number; lines: number } {
  return {
    chars: content.replace(/\s/g, "").length,
    lines: content ? content.split(/\r?\n/).length : 0
  };
}

export function parseTags(value: string): string[] {
  return [...new Set(value.split(/[,，]/).map(tag => tag.trim().replace(/^#/, "").slice(0, MAX_TAG_LENGTH)).filter(Boolean))].slice(0, MAX_TAGS);
}

export function createInitialNotes(): Note[] {
  return [createReleaseReadme()];
}

export function createReleaseReadme(): Note {
  return createNote({
    id: RELEASE_README_ID,
    title: "ReadMe",
    content: RELEASE_README_CONTENT,
    tags: ["Release Notes", `v${RELEASE_VERSION}`, "Welcome"],
    pinned: true
  });
}

export function ensureReleaseReadme(notes: Note[]): { notes: Note[]; changed: boolean } {
  const existingIndex = notes.findIndex(note => note.id === RELEASE_README_ID);
  if (existingIndex < 0) return { notes: [...notes, createReleaseReadme()], changed: true };
  const existing = notes[existingIndex];
  const expectedTags = ["Release Notes", `v${RELEASE_VERSION}`, "Welcome"];
  const current = existing.title === "ReadMe"
    && existing.content === RELEASE_README_CONTENT
    && existing.pinned
    && existing.tags.length === expectedTags.length
    && existing.tags.every((tag, index) => tag === expectedTags[index]);
  if (current) return { notes, changed: false };
  const updated = { ...existing, title: "ReadMe", content: RELEASE_README_CONTENT, tags: expectedTags, pinned: true, updatedAt: new Date().toISOString() };
  return { notes: notes.map((note, index) => index === existingIndex ? updated : note), changed: true };
}
