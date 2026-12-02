<p align="center"><img src="build/icon.png" alt="LanCarbon" width="180"></p>
<h1 align="center">LanCarbon</h1>
<p align="center">Read, ask, write and publish — build a personal knowledge library.</p>
<p align="center"><a href="https://github.com/Hao-jieDai/LanCarbon/releases/latest"><strong>Download the latest release</strong></a> · <a href="#english">English</a> · <a href="#中文">中文</a></p>

![The LanCarbon workspace](resources/starter-content/assets/18add49e1fa8d2c97fc66a43e2c8d939c7b3b983fbea6fbfaf1f766031668c90.png)

<a id="english"></a>

> **HarmonyOS development preview:** a separate MatePad Edge validation project is in `harmony/`. Windows browser/protocol checks and native SDK compilation have passed. A device-signed HAP has been installed and basic startup has passed; full device acceptance is still pending. The tablet Books sidebar groups home/pages beneath each Book, and editing a home-page title also renames its Book. On HarmonyOS, **Light / Dark** in the sidebar saves the appearance on this device. On the English tablet interface, open **Notes → ReadMe** for release notes or **Books → LanCarbon: From 0 to 1** for the guide. Both are available offline. Choose a topic in the guide to read its English and Chinese text on the same page. In **Edit**, Notes and Book pages share the desktop formatting shortcuts, toolbar and offline table and math editors. Turning a PDF page or EPUB chapter starts at the top. On the tablet, open **Library** and choose **All files**, an **Imports** folder or **Source materials** in the sidebar. Search by name, filter by type or sort the file list. Tap a file to open its tab. Select **Library** in the sidebar to return to the same list. Tablet PDF reading uses the PDF.js compatibility build for ArkWeb. Library groups imported documents under Imports and writing attachments under assets; edited reference labels update attachment names without changing links. File deletion checks references. On HarmonyOS, choose a LanCarbon folder in Files. Save PDFs and EPUBs directly into Library/Imports, keep writing attachments in Library/assets, and export a Note, page or whole Book with its linked files into Exports, even offline. PDF and EPUB annotations support editing, location jumps and confirmed deletion. The Windows Devices dialog saves a private tablet invitation. Import it once on HarmonyOS to reconnect automatically on the paired network and sync from either device. On the tablet, create sections and nested child pages, move or fold branches, and confirm deletion of Notes, pages and Books. On the tablet, each Note and Book page autosaves and remembers its own Edit or Preview mode as you switch tabs. Use the paperclip to attach a file. Move a page or delete the open item beside the export icons. Open a Book home page to delete the whole Book. PDFs and EPUBs open in tabs and remember their page or chapter while open. The file delete icon is beside Comment. Sync and Translate share the sidebar footer. In HarmonyOS Library, select a folder under Imports and use the new-folder button to create a subfolder. Use **Move document** in the PDF or EPUB toolbar to select a destination. Sync now exchanges the folder tree, including empty folders, with Windows. Use **Ctrl+E** to switch the current page between Edit and Preview, and **Ctrl+Alt+T** to toggle translation. Save the endpoint, model and API key once in Translation settings. With translation open, selecting text translates it automatically; **Z** toggles continuous translation. This is a device-bound validation build, not a public HarmonyOS release. See [setup and acceptance](docs/harmony-validation.md).
>
> **鸿蒙开发验证：** `harmony/` 内新增 MatePad Edge 独立验证工程，保留写作、阅读、同步及翻译，省去其他 AI 功能。已通过 Windows 上的界面与协议检查及鸿蒙 SDK 编译，已完成设备签名、USB 安装和基础启动检查；完整真机验收仍在进行。平板 Books 侧栏按书名组织首页和页面，编辑首页标题会同时修改书名。鸿蒙平板可在侧栏底部切换 **Light / Dark**，下次打开沿用本机选择。平板使用英文界面，在 **Notes → ReadMe** 查阅更新，在 **Books → LanCarbon: From 0 to 1** 阅读使用教程。两者均可离线打开。教程按主题分章，每一章同页先英文后中文。在 **Edit** 中，笔记和书页均可使用电脑版的格式快捷键、工具栏及离线表格和公式编辑器。PDF 翻页、EPUB 换章从顶部开始。在平板点 **Library** 后，可从左侧选择 **All files**、**Imports** 下的目录或 **Source materials**（写作附件）。主区支持按名称查找、按类型筛选及排序。点文件名打开阅读标签，再点侧栏 **Library** 回到刚才的列表。平板 PDF 阅读改用适配 ArkWeb 的兼容构建。Library 分为 Imports 与 assets，修改引用文字同步附件显示名并保留链接；删除前会检查引用。鸿蒙端可授权文件管理中的 LanCarbon 目录。PDF 和 EPUB 可直接保存到 Library/Imports，写作附件存于 Library/assets，Note、单页或整本 Book 可离线导出到 Exports 并随附引用文件。PDF、EPUB 批注支持编辑、定位和确认删除，Book 首页移除了改名提示。电脑在 Devices 中保存平板邀请，鸿蒙端导入一次即可在配对网络上自动重连，并从任意一端发起同步。与 Windows 虚拟机的配对独立保留。平板支持创建 Section 与多级 Child Page、移动和折叠分支，以及确认删除 Note、页面和整本 Book。平板自动保存每篇 Note 和书页，切换标签时各页保留自己的编辑或预览模式。点回形针添加附件，在导出图标旁移动书页或删除当前条目。删除整本书请先打开首页。PDF、EPUB 在顶部标签中打开，切换后回到原页或原章节。阅读器的文件删除图标在 Comment 旁。Sync 和 Translate 并排位于侧栏底部。在鸿蒙 Library 的 Imports 中选好父目录，点 **New folder**。打开 PDF 或 EPUB，点工具栏的移动图标选择目标。点 **Sync now** 可与电脑双向同步目录，包括空文件夹。**Ctrl+E** 切换当前页编辑／预览，**Ctrl+Alt+T** 开关翻译。在翻译设置中填好接口、模型和密钥，点**Save translation settings**。打开翻译后，选完文字会自动翻译；**Z** 切换连续翻译。这是绑定验收设备的验证包，尚非鸿蒙正式版。详见[安装与验收说明](docs/harmony-validation.md)。

## English

### What is LanCarbon?

LanCarbon is a Windows desktop application that combines local writing and document reading with AI assistance. Keep original material in **Library**, explore it in **Workshop**, write your own **Notes**, and organize longer work as **Books**. Books can also become local websites or be published to GitHub Pages.

### What's new in 2.5.18

In the Windows **Library**, choose **Import documents** or drop files into the file list to import up to **100 PDF, EPUB or PPTX files** at once. Each file can be up to 100 MB. If Windows briefly locks the Library index during import, LanCarbon retries the save automatically.

### What's new in 2.5.17

Opening an imported Markdown file with Windows line endings preserves its saved text and modification time.

In a Windows Book, select a page and open the menu beside **+ Child Page** to import Markdown files or add existing Notes under that page. Review the destination and the naturally sorted filenames before importing. Choose whether to append the pages or insert them by number among existing siblings. Build and Publish follow the resulting Book outline.

### What's new in 2.5.16

In Windows **Notes → Add Notes to Book**, choose a **Target Book**, then use **Target Section** to place the selected Notes under a chapter or leave **Top level** selected. The new pages follow the existing pages in that location, in the current Notes sort order. Changing the Book keeps your checked Notes and resets the destination to **Top level**.

Open a page in a personal Book and choose **Return to Notes**. The same Note opens in **Notes** with its text, images and attachments. If the page has children, they move up one level and keep their order at the page’s former position in the Book. This action is available on personal Book pages other than the home page.

### What's new in 2.5.15

In Windows **Notes**, the **Add Notes to Book** icon sits to the right of **Import Markdown…**. Select several personal Notes, choose one **Target Book**, then click **Add to Book**. Each Note moves from the Notes list to its own page in the selected Book, with its text and attachments. Open a page and choose **Remove from Book** to return it to Notes.

### What's new in 2.5.14

In Windows **Notes**, use the **Import Markdown…** icon beside **New Note**. **All**, **Pinned** and the sort menu share a row. Each card shows the title and modification time above a one-line preview.

The bottom toolbar groups **Translate**, the light/dark theme switch, **Sync**, **Environment Setup** and **Data Location**. Use the arrow beside **Sync** to open **Devices**. After a successful sync, **Synced at** shows the time on its own line.

### What's new in 2.5.13

In **Notes**, choose **Import Markdown…** to import one or more .md or .markdown files. Each file becomes a Note named after the file, and the first opens in Preview. LanCarbon copies supported local images from the file’s folder or its subfolders into the Library so they remain available if you move the original files. The import report lists any files or images that need attention.

### What's new in 2.5.12

The Windows sidebar now shows only **Synced at** and the most recent successful sync time across device pairings. Device names, connection messages and the never-synced placeholder are omitted. The Library sidebar description has been removed.

### What's new in 2.5.11

The sidebar now keeps the last successful sync time after other operations and after restarting. Computer and tablet pairings keep separate receipts. A failed or interrupted sync does not replace the previous successful time. PPTX reading uses packaged fallback fonts when the original font is unavailable and waits for fonts before measuring text.

### What's new in 2.5.10

Fixed PPTX line and clustered column/bar charts on Windows. The reader now respects explicit axis bounds and intervals, decimal and percentage formats, data labels, local font choices and manual plot placement. Hidden legends stay hidden, and gaps in line-chart data remain gaps. Grouped charts retain their specified font sizes. Complex chart families still use the existing renderer and can differ from PowerPoint.

### What's new in 2.5.9

Fixed cropped PPTX text in automatically growing and overflowing text boxes. Multi-line titles and body paragraphs retain their full glyphs. Explicit horizontal and vertical clipping in the source presentation is respected separately. Grouped text, pictures and charts now share the correct position and scale, including nested groups. Chart label sizes and theme-colored connectors are also corrected.

### What's new in 2.5.8

The PPTX reader now preserves master and layout color bands, slide-number fields and table cell fills. Equations with a PowerPoint compatibility image or text are displayed. Mixed Chinese and English text wraps within its text box.

### What's new in 2.5.7

Read PPTX course slides offline in a Library tab on Windows or HarmonyOS. Both updated devices sync the original file and folder. The desktop footer groups Sync and device pairing alongside Environment Setup and Data Location.

### Earlier updates in 2.5.6

Pair a HarmonyOS tablet in **Devices → HarmonyOS tablet**. Select the computer’s hotspot address and import the private JSON invitation once on the tablet. Click **Sync now** on either device to exchange Notes, Books, Library files, attachments and annotations. Both apps remember the pairing after restarting. When a Windows peer is also online, select **Sync tablet** for the MatePad.

### Earlier updates in 2.5.5

**Device sync** connects two running Windows installations on a reachable local network. Open **Devices**, create a private invitation on the computer, pair the other device, then select **Sync now** on either device to exchange personal Notes, Books, Library files, attachments and annotations.

### Earlier updates in 2.5.4

This update adds writing tabs and a shared right sidebar for page chat and reading annotations.

- **Writing tabs:** keep multiple Notes and pages from different Books open, displaying one at a time. Switching retains the current session's cursor, undo history, scroll position and Edit / Preview choice. Closing a tab does not delete its page; open tabs return after restart.
- **AI Chat beside your writing:** open **AI Chat** in a Note or Book page. The default source is the current Note/page; Book pages also offer **Current section** and **Whole Book**. A section includes its top-level page and descendants. Each page has its own conversations and session drafts. Sending saves the latest text first and uses the existing model connections and source-citation workflow; opening or switching tabs does not call a model.
- **One right sidebar:** Notes and Books show AI Chat, while PDF and EPUB show **Annotations**. Opening the right sidebar closes the left workspace list; opening the left list closes the right. Reader Pages / Contents and Annotations also close one another. Annotation controls, local storage and Note exports remain available.

- **Cleaner Chat controls:** both Chat views put New chat, history, export, settings and more actions in an icon row above the input. Choose a model inside the input card. Workshop conversations and page conversations have separate histories; **Page chats** beside **Workshop / Chat** opens a separate list for continuing, exporting and deleting page chats, including records from deleted pages. The send/line-break hint uses the full available width. Focusing the message box keeps its border unchanged and adds no highlight outline.

Your personal Notes, Books, annotations, model settings and chat history are retained. The system ReadMe and tutorial synchronize with the app. Mac/tablet adaptation and automated paper discovery/collection expansion remain deferred.

### Download and get started

Download **LanCarbon-2.5.5-x64-Setup.exe** from its Release when available. Until this update is published, the latest-release link points to the currently published version. GitHub's Source code archives are for developers, not the Windows installer.

The installer is not digitally signed; Windows may show an Unknown publisher or SmartScreen notice. Close LanCarbon before upgrading; the installer reuses the existing installation location. Keep a data backup and a working installer for recovery.

Open **Books → LanCarbon: From 0 to 1** for the bilingual tutorial. For reading, start with Library and then Workshop. For writing and publication, follow the installation, authoring, Build and Publish chapters. The tutorial is system-managed: updates replace its contents. Create your own Notes and Books for personal work.

### Local work, AI and publishing

Writing, document management, reading and OCR work locally. AI requests require your own configured service and network access; normal service fees apply. Chat sends conversation text and selected source material; translation sends selected text. Ordinary writing does not automatically upload your library. API keys are encrypted for the current Windows account.

Usage and balances are local records and estimates, not a synchronized provider bill. Check the service's account page for actual credit and charges. Back up the complete LanCarbon home, including Config, Library and encryption state in Cache, plus any separate Data Location. Changing Windows accounts may require re-entering API keys.

Building and publishing a Book are optional. **Environment Setup** guides you through Python, Node.js and Jupyter Book for Build, and Git and GitHub CLI for Publish. You do not need these website tools simply to write notes, read PDFs or use configured AI services.

### Development and feedback

```bash
npm ci
npm run dev
npm run typecheck
npm test
```

The app uses Electron, React and TypeScript. For the installed full-text question workflow, read [the RAG maintenance guide](docs/rag-update-guide.md) before making changes. `npm run setup:paperqa` prepares its development runtime; `npm run dev:paperqa` uses that workflow. `npm run dist` builds a Windows installer with the required reading and PaperQA resources.

Report reproducible problems through [GitHub Issues](https://github.com/Hao-jieDai/LanCarbon/issues), with the application version and steps to reproduce. Remove API keys, personal documents and private conversations from reports.

---

<a id="中文"></a>

## 中文

### LanCarbon 是什么？

LanCarbon 是一款将本地写作、文档阅读与 AI 辅助结合起来的 Windows 桌面软件。用 **Library** 保存原始资料，在 **Workshop** 中理解和处理内容，用 **Notes** 记录自己的想法，再通过 **Books** 组织长期写作。Book 也可以构建成本地网站或发布到 GitHub Pages。

### 2.5.18 的主要更新

在 Windows 的 **Library** 中，点击 **Import documents** 或将文件拖入列表，单次最多可导入 **100 个 PDF、EPUB 或 PPTX 文件**，每个文件最大 100 MB。导入期间若 Windows 短暂锁定资料库索引，LanCarbon 会自动重试保存。

### 2.5.17 的主要更新

打开使用 Windows 换行符的 Markdown 文件时，保留已保存的正文和修改时间。

在 Windows Book 选中页面后，打开 **+ Child Page** 旁的菜单，即可在该页下直接导入 Markdown 文件或加入已有 Notes。确认前可核对目标位置和按文件名自然排序的文件列表。新页面可以追加在同级末尾，也可按编号插入。Build 与 Publish 沿用排好的书籍目录。

### 2.5.16 的主要更新

在 Windows **Notes → Add Notes to Book** 中，选好 **Target Book** 后，可在 **Target Section** 中选择具体章节，也可保留默认的 **Top level** 放在书籍顶层。新页面按 Notes 列表的当前顺序追加到所选位置末尾。切换目标书会保留已勾选的笔记，并将位置重置为 **Top level**。

在个人 Book 中打开要移回的页面，点击 **Return to Notes**。原笔记会在 **Notes** 中打开，正文、图片和附件一并保留。如果该页有子页，子页会在书中原位置上移一级，次序保持不变。个人 Book 中除首页外的页面均可这样操作。

### 2.5.15 的主要更新

在 Windows **Notes** 中，点击 **Import Markdown…** 右侧的 **Add Notes to Book** 图标，勾选多篇个人笔记，在 **Target Book** 中选定一本书，再点 **Add to Book**。每篇笔记会从 Notes 列表移入所选 Book，分别成为独立页面，正文和附件一并保留。在书中打开页面，点击 **Remove from Book** 即可将该页移回 Notes。

### 2.5.14 的主要更新

在 Windows **Notes** 中，点击 **New Note** 旁的 **Import Markdown…** 图标即可导入笔记。**All**、**Pinned** 与排序菜单排在同一行。每张笔记卡片的首行显示标题和修改时间，第二行显示正文摘要。

侧栏底部从左到右排列 **Translate**、明暗主题切换、**Sync**、**Environment Setup** 和 **Data Location**。点击 **Sync** 旁的箭头打开 **Devices**。成功同步后，**Synced at** 单独一行显示最近一次同步时间。

### 2.5.13 的主要更新

在 **Notes** 中点击 **Import Markdown…**，可一次导入一个或多个 .md 或 .markdown 文件。每个文件生成一篇以文件名命名的笔记，第一篇自动打开预览。LanCarbon 将 Markdown 文件同目录或其子目录中引用的受支持图片复制到 Library，移动原文件后仍可查看。遇到无法导入的文件或图片时，结果窗口会列出具体原因。

### 2.5.12 的主要更新

电脑侧栏仅显示 **Synced at** 和各设备配对中最近一次成功同步的时间，移除设备名称、连接状态及未同步占位提示。移除 Library 侧栏的说明文字。

### 2.5.11 的主要更新

侧栏常驻显示上次成功同步时间，后续操作和重启不会清除；电脑与平板配对分别记录。同步失败或中断不会覆盖上次成功时间。PPTX 在缺少原字体时使用随包替代字体，并在字体加载后测量文字。

### 2.5.10 的主要更新

修复 Windows 端 PPTX 折线图及簇状柱形／条形图的显示。阅读器按原件还原明确指定的坐标轴范围与间隔、小数和百分比格式、数据标签、本机可用字体以及手动绘图区位置；不再增加原稿隐藏的图例，折线中的缺失值保留断点。组合中的图表沿用指定字号。复杂图表类型仍使用现有阅读器，与 PowerPoint 可能存在差异。

### 2.5.9 的主要更新

修复 PPTX 自动增高文本框及溢出文字被截断的问题，多行标题和正文可完整显示。原稿明确设置的水平、垂直裁切按各自方向处理。 同时修复组合及嵌套组合中文字、图片、图表的位置与缩放，并修正图表标签字号和连接线的主题颜色。

### 2.5.8 的主要更新

PPTX 阅读器修复了母版和版式色带、动态页码及表格底色的显示。带有 PowerPoint 兼容图片或文本的公式可以正常显示，中英文混排按文本框宽度换行。

### 2.5.7 的主要更新

Windows 和鸿蒙可在 Library 标签页离线翻阅 PPTX。两端更新后可同步课件原件与文件夹。电脑侧栏底部将同步和设备配对合并，与环境配置、数据位置排在同一行。

### 2.5.6 的更新

在电脑 **Devices → HarmonyOS tablet** 选择电脑热点地址，保存私有 JSON 邀请，在平板导入一次。任意一端点 **Sync now** 即可双向交换 Notes、Books、Library、附件与批注。两端重启后自动重连。若同时连着另一台 Windows 设备，可选择 **Sync tablet** 同步到平板。

### 2.5.5 的更新

**局域网设备同步**：在电脑的 **Devices** 创建邀请并在另一端配对。两端打开并连通后，任一端点击 **Sync now** 即可双向同步 Notes、Books、Library、附件与阅读批注。

### 2.5.4 的主要更新

本次更新增加多标签写作，以及用于随页聊天和阅读批注的统一右侧栏。

- **多标签切换**：可同时保留多个 Notes、不同 Books 的页面，每次显示一个。切换时保留本次使用中的光标、撤销记录、滚动位置及 Edit / Preview 状态。关闭标签不删除内容；重启后恢复已打开的标签。
- **边写边问**：在 Note 或 Book 页面点击 **AI Chat**，默认以当前 Note／页面为资料；Book 页面还可选择 **Current section**（所属顶层章节及其子页面）或 **Whole Book**。每页分别保留聊天记录和本次使用中的输入草稿。发送前保存最新正文，复用已有模型连接及来源引用流程；打开或切换标签不会调用模型。
- **统一右侧栏**：Notes／Books 显示 AI Chat，PDF／EPUB 显示 **Annotations**。打开右侧栏自动收起左侧工作区列表，打开左侧列表自动收起右侧栏；阅读器的 Pages / Contents 与 Annotations 也互斥。批注工具、本地保存和导出 Note 继续可用。

- **简洁聊天界面**：两处 Chat 将新建、历史、导出、设置和更多操作集中为输入框上方的小图标，模型选择嵌入输入框底部。Workshop 独立聊天与随页聊天分别管理；顶部 **Workshop / Chat** 旁的 **Page chats** 按钮 集中查看、继续提问、导出和删除随页聊天，包括已删除页面的记录。发送／换行提示使用整行可用宽度，点击输入框不再出现高亮轮廓或变色边框。

升级保留个人 Notes、Books、批注、模型配置和聊天记录，系统 ReadMe 与教程随软件同步。Mac／平板适配、自动文献发现和文献库自拓展继续暂缓。

### 下载与开始使用

本版本发布后，请从对应 Release 下载 **LanCarbon-2.5.5-x64-Setup.exe**。发布前，最新版本链接仍指向当前已公开版本。GitHub 的 Source code 压缩包面向开发者，不是 Windows 安装程序。

安装包尚未进行数字签名，Windows 可能显示“未知发布者”或 SmartScreen 提醒。升级前关闭 LanCarbon；安装程序沿用原有安装位置。请保留数据备份和可用安装包以便恢复。

打开 **Books → LanCarbon: From 0 to 1** 阅读双语教程。资料阅读从 Library 和 Workshop 开始；写作与发布按照安装、写作、Build、Publish 相关章节学习。教程由系统管理，升级会覆盖其内容；个人内容请放在自己创建的 Notes 和 Books 中。

### 本地使用、AI 与在线发布

写作、文件管理、阅读和 OCR 在本地完成。AI 请求需要你自行配置服务并能够通过网络访问它，费用按服务商规则计算。Chat 发送对话和选定来源，翻译发送选中文字；普通写作不会自动上传整个资料库。API Key 按当前 Windows 账户加密。

用量和余额是本地记录及估算，不是平台账单的同步副本；真实额度和费用请查看服务商账户页面。备份应包含整个 LanCarbon 主目录，包括 Config、Library、Cache 中的加密状态，以及另行设置的 Data Location。更换 Windows 账户后可能需要重新输入 API Key。

Book 构建与发布是可选功能。**Environment Setup** 引导安装配套工具：Build 使用 Python、Node.js 和 Jupyter Book，Publish 使用 Git 与 GitHub CLI。单纯写笔记、阅读 PDF 或使用已配置的 AI 服务，无需先安装网站构建工具。

### 开发与反馈

```bash
npm ci
npm run dev
npm run typecheck
npm test
```

软件使用 Electron、React 和 TypeScript。修改安装版全文问答流程前，请先阅读 [RAG 维护指南](docs/rag-update-guide.md)。`npm run setup:paperqa` 准备相应开发运行环境，`npm run dev:paperqa` 使用该流程。`npm run dist` 构建包含阅读及 PaperQA 资源的 Windows 安装包。

请通过 [GitHub Issues](https://github.com/Hao-jieDai/LanCarbon/issues)反馈可复现的问题，说明软件版本和复现步骤。请勿提交 API Key、个人文档或私人聊天。

## License

MIT — see [LICENSE](LICENSE).
