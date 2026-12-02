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
export const RELEASE_VERSION = "2.5.18";

export const RELEASE_README_CONTENT = `# LanCarbon ${RELEASE_VERSION}

## What's new

In the Windows **Library**, choose **Import documents** or drop files into the file list to import up to **100 PDF, EPUB or PPTX files** at once. Each file can be up to 100 MB. If Windows briefly locks the Library index during import, LanCarbon retries the save automatically.

Opening an imported Markdown file with Windows line endings preserves its saved text and modification time.

In a Windows Book, select a page and open the arrow beside **+ Child Page** to import Markdown files or add existing Notes beneath it. You can also choose the top level. Review the destination and file order before importing. Files are ordered naturally by name. Append them after existing pages or insert numbered pages among their siblings. Local images are stored with the Book's other resources.

In Windows **Notes → Add Notes to Book**, choose a **Target Book**, then use **Target Section** to place the selected Notes under a chapter or leave **Top level** selected. The new pages follow the existing pages in that location, in the current Notes sort order. Changing the Book keeps your checked Notes and resets the destination to **Top level**.

Open a page in a personal Book and choose **Return to Notes**. The same Note opens in **Notes** with its text, images and attachments. If the page has children, they move up one level and keep their order at the page’s former position in the Book. This action is available on personal Book pages other than the home page.

In Windows **Notes**, the **Add Notes to Book** icon sits to the right of **Import Markdown…**. Select several personal Notes, choose one **Target Book**, then click **Add to Book**. Each Note moves from the Notes list to its own page in the selected Book, with its text and attachments.

In Windows **Notes**, use the **Import Markdown…** icon beside **New Note**. **All**, **Pinned** and the sort menu share a row. Each card shows the title and modification time above a one-line preview.

The bottom toolbar groups **Translate**, the light/dark theme switch, **Sync**, **Environment Setup** and **Data Location**. Use the arrow beside **Sync** to open **Devices**. After a successful sync, **Synced at** shows the time on its own line.

In **Notes**, choose **Import Markdown…** to import one or more .md or .markdown files. Each file becomes a Note named after the file, and the first opens in Preview. LanCarbon copies supported local images from the file’s folder or its subfolders into the Library so they remain available if you move the original files. The import report lists any files or images that need attention.

The Windows sidebar now shows only **Synced at** and the most recent successful sync time across device pairings. Device names, connection messages and the never-synced placeholder are omitted. The Library sidebar description has been removed.

The sidebar now keeps the last successful sync time after other operations and after restarting. Computer and tablet pairings keep separate receipts. A failed or interrupted sync does not replace the previous successful time. PPTX reading uses packaged fallback fonts when the original font is unavailable and waits for fonts before measuring text.

Fixed PPTX line and clustered column/bar charts on Windows. The reader now respects explicit axis bounds and intervals, decimal and percentage formats, data labels, local font choices and manual plot placement. Hidden legends stay hidden, and gaps in line-chart data remain gaps. Grouped charts retain their specified font sizes. Complex chart families still use the existing renderer and can differ from PowerPoint.

Fixed cropped PPTX text in automatically growing and overflowing text boxes. Multi-line titles and body paragraphs retain their full glyphs. Explicit horizontal and vertical clipping in the source presentation is respected separately. Grouped text, pictures and charts now share the correct position and scale, including nested groups. Chart label sizes and theme-colored connectors are also corrected.

The PPTX reader now preserves master and layout color bands, slide-number fields and table cell fills. Equations with a PowerPoint compatibility image or text are displayed. Mixed Chinese and English text wraps within its text box.

Open PPTX course slides in a Library tab and turn pages offline. Update both devices to sync the original presentation and its folder. The sidebar combines one-click **Sync** and the **Devices** arrow, alongside **Environment Setup** and **Data Location**. Individual Notes can still be deleted from their editor.

Open **Sync ▾ → Devices → HarmonyOS tablet**, choose the computer's reachable network address, and save the private invitation. Import it once in **Sync** on the tablet. Reopening both apps reconnects them on the paired network. Use **Sync now** on either device. The tablet and a second Windows computer have separate pairings.

Use **Sync ▾ → Devices** on the computer to create a private invitation. Pair the second Windows device, keep both apps open on a reachable local network, and choose **Sync** on either computer. Personal Notes, Books, Library files, attachments and reading annotations are exchanged. Conflicting Note edits retain a copy. Other conflicting records are reported for review. Chats and service credentials stay on each device.

On HarmonyOS, **Light / Dark** in the sidebar saves the appearance on this device. On the English tablet interface, open **Notes → ReadMe** for release notes or **Books → LanCarbon: From 0 to 1** for the guide. Both are available offline. Choose a topic in the guide to read its English and Chinese text on the same page. In **Edit**, Notes and Book pages share the desktop formatting shortcuts, toolbar and offline table and math editors. Turning a PDF page or EPUB chapter starts at the top. On the tablet, open **Library** and choose **All files**, an **Imports** folder or **Source materials** in the sidebar. Search by name, filter by type or sort the file list. Tap a file to open its tab. Select **Library** in the sidebar to return to the same list.

A separate HarmonyOS validation project is under development for MatePad Edge, retaining writing, reading, sync and translation. Native SDK compilation, device signing, USB installation and basic startup have passed. The tablet Books sidebar now groups pages beneath their Book; editing a home-page title also updates the Book name, while ordinary page titles remain independent. Tablet PDF reading uses the ArkWeb-compatible PDF.js build. Library separates Imports and assets, follows edited reference labels when naming attachments, and provides file deletion with reference checks. On HarmonyOS, choose a LanCarbon folder in Files. Save PDFs and EPUBs directly into Library/Imports, keep writing attachments in Library/assets, and export a Note, page or whole Book with its linked files into Exports, even offline. PDF and EPUB annotations support editing, location jumps and confirmed deletion. Two-way hotspot sync, recovery after an interrupted attachment, and reconnection after restarting both apps were verified on a MatePad Edge. Tablet writing now supports sections, nested child pages, moving branches and confirmed deletion of Notes, pages and Books. On the tablet, each Note and Book page autosaves and remembers its own Edit or Preview mode as you switch tabs. Use the paperclip to attach a file. Move a page or delete the open item beside the export icons. Open a Book home page to delete the whole Book. PDFs and EPUBs open in tabs and remember their page or chapter while open. The file delete icon is beside Comment. Sync and Translate share the sidebar footer. In HarmonyOS Library, select a folder under Imports and use the new-folder button to create a subfolder. Use **Move document** in the PDF or EPUB toolbar to select a destination. Sync now exchanges the folder tree, including empty folders, with Windows. Use **Ctrl+E** to switch the current page between Edit and Preview, and **Ctrl+Alt+T** to toggle translation. Save the endpoint, model and API key once in Translation settings. With translation open, selecting text translates it automatically; **Z** toggles continuous translation. The signed HarmonyOS validation app is installed separately.

---

## 主要更新

在 Windows 的 **Library** 中，点击 **Import documents** 或将文件拖入列表，单次最多可导入 **100 个 PDF、EPUB 或 PPTX 文件**，每个文件最大 100 MB。导入期间若 Windows 短暂锁定资料库索引，LanCarbon 会自动重试保存。

打开使用 Windows 换行符的 Markdown 文件时，保留已保存的正文和修改时间。

在 Windows Book 中选中一个页面，打开 **+ Child Page** 旁的箭头，即可在该页下导入 Markdown 文件或加入已有 Notes，也可选择书籍顶层。确认前可核对目标位置和文件顺序。Markdown 文件按文件名自然排序，可追加到已有页面末尾，也可按编号插入同级页面。引用的本地图片会随笔记存入 LanCarbon。

在 Windows **Notes → Add Notes to Book** 中，选好 **Target Book** 后，可在 **Target Section** 中选择具体章节，也可保留默认的 **Top level** 放在书籍顶层。新页面按 Notes 列表的当前顺序追加到所选位置末尾。切换目标书会保留已勾选的笔记，并将位置重置为 **Top level**。

在个人 Book 中打开要移回的页面，点击 **Return to Notes**。原笔记会在 **Notes** 中打开，正文、图片和附件一并保留。如果该页有子页，子页会在书中原位置上移一级，次序保持不变。个人 Book 中除首页外的页面均可这样操作。

在 Windows **Notes** 中，点击 **Import Markdown…** 右侧的 **Add Notes to Book** 图标，勾选多篇个人笔记，在 **Target Book** 中选定一本书，再点 **Add to Book**。每篇笔记会从 Notes 列表移入所选 Book，分别成为独立页面，正文和附件一并保留。

在 Windows **Notes** 中，点击 **New Note** 旁的 **Import Markdown…** 图标即可导入笔记。**All**、**Pinned** 与排序菜单排在同一行。每张笔记卡片的首行显示标题和修改时间，第二行显示正文摘要。

侧栏底部从左到右排列 **Translate**、明暗主题切换、**Sync**、**Environment Setup** 和 **Data Location**。点击 **Sync** 旁的箭头打开 **Devices**。成功同步后，**Synced at** 单独一行显示最近一次同步时间。

在 **Notes** 中点击 **Import Markdown…**，可一次导入一个或多个 .md 或 .markdown 文件。每个文件生成一篇以文件名命名的笔记，第一篇自动打开预览。LanCarbon 将 Markdown 文件同目录或其子目录中引用的受支持图片复制到 Library，移动原文件后仍可查看。遇到无法导入的文件或图片时，结果窗口会列出具体原因。

电脑侧栏仅显示 **Synced at** 和各设备配对中最近一次成功同步的时间，移除设备名称、连接状态及未同步占位提示。移除 Library 侧栏的说明文字。

侧栏常驻显示上次成功同步时间，后续操作和重启不会清除；电脑与平板配对分别记录。同步失败或中断不会覆盖上次成功时间。PPTX 在缺少原字体时使用随包替代字体，并在字体加载后测量文字。

修复 Windows 端 PPTX 折线图及簇状柱形／条形图的显示。阅读器按原件还原明确指定的坐标轴范围与间隔、小数和百分比格式、数据标签、本机可用字体以及手动绘图区位置；不再增加原稿隐藏的图例，折线中的缺失值保留断点。组合中的图表沿用指定字号。复杂图表类型仍使用现有阅读器，与 PowerPoint 可能存在差异。

修复 PPTX 自动增高文本框及溢出文字被截断的问题，多行标题和正文可完整显示。原稿明确设置的水平、垂直裁切按各自方向处理。 同时修复组合及嵌套组合中文字、图片、图表的位置与缩放，并修正图表标签字号和连接线的主题颜色。

PPTX 阅读器修复了母版和版式色带、动态页码及表格底色的显示。带有 PowerPoint 兼容图片或文本的公式可以正常显示，中英文混排按文本框宽度换行。

在 Library 标签中打开 PPTX 课件即可离线翻页。两端更新后可同步原始演示文稿及其目录。侧栏底部并排显示 Sync（箭头打开设备管理）、环境配置和数据位置。单篇 Note 仍可在编辑器删除。

打开 **Sync ▾ → Devices → HarmonyOS tablet**，选择平板能访问的电脑网络地址，保存邀请文件。在平板 **Sync** 导入一次后，两端再次打开会在配对网络上重连。任意一端点击 **Sync now** 可交换资料。鸿蒙平板和另一台 Windows 设备分别配对。

在电脑侧栏点击 **Sync** 旁的箭头 创建配对邀请，在另一台 Windows 设备中输入。两端打开软件并连通后，任意一端点击 **Sync now** 即可双向同步个人笔记、书籍、资料库文件、附件与阅读批注。双方改动同一篇笔记时保留冲突副本；其他同一条记录的冲突会提示处理。聊天与服务账号凭据保存在各自设备。

鸿蒙平板可在侧栏底部切换 **Light / Dark**，下次打开沿用本机选择。平板使用英文界面，在 **Notes → ReadMe** 查阅更新，在 **Books → LanCarbon: From 0 to 1** 阅读使用教程。两者均可离线打开。教程按主题分章，每一章同页先英文后中文。在 **Edit** 中，笔记和书页均可使用电脑版的格式快捷键、工具栏及离线表格和公式编辑器。PDF 翻页、EPUB 换章从顶部开始。在平板点 **Library** 后，可从左侧选择 **All files**、**Imports** 下的目录或 **Source materials**（写作附件）。主区支持按名称查找、按类型筛选及排序。点文件名打开阅读标签，再点侧栏 **Library** 回到刚才的列表。

面向 MatePad Edge 的独立鸿蒙验证工程正在开发，保留写作、阅读、同步和翻译。已通过鸿蒙 SDK 编译、设备签名、USB 安装和基础启动检查，平板 Books 侧栏按书名分组显示首页与页面，修改首页标题同时更新书名，普通页面独立改名。平板 PDF 阅读改用 PDF.js 兼容构建；Library 分为 Imports 和 assets，附件显示名随引用文字修改，文件可在引用检查后删除。鸿蒙端可授权文件管理中的 LanCarbon 目录。PDF 和 EPUB 可直接保存到 Library/Imports，写作附件存于 Library/assets，Note、单页或整本 Book 可离线导出到 Exports 并随附引用文件。PDF、EPUB 批注支持编辑、定位和确认删除，Book 首页移除了改名提示。已在 MatePad Edge 验证热点双向同步、附件传输中断后重试及两端重启后重连。平板写作支持 Section、多级 Child Page、移动分支，以及确认删除 Note、页面和整本 Book。平板自动保存每篇 Note 和书页，切换标签时各页保留自己的编辑或预览模式。点回形针添加附件，在导出图标旁移动书页或删除当前条目。删除整本书请先打开首页。PDF、EPUB 在顶部标签中打开，切换后回到原页或原章节。阅读器的文件删除图标在 Comment 旁。Sync 和 Translate 并排位于侧栏底部。在鸿蒙 Library 的 Imports 中选好父目录，点 **New folder**。打开 PDF 或 EPUB，点工具栏的移动图标选择目标。点 **Sync now** 可与电脑双向同步目录，包括空文件夹。**Ctrl+E** 切换当前页编辑／预览，**Ctrl+Alt+T** 开关翻译。在翻译设置中填好接口、模型和密钥，点**Save translation settings**。打开翻译后，选完文字会自动翻译；**Z** 切换连续翻译。鸿蒙签名验证包单独安装。`;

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
