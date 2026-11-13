# LanCarbon · HarmonyOS release notes

## 0.1.20

Notes can join an existing Book with **Add to Book** beside Export. Drop local files into a Note or Book page; images appear inline and other files become links. PDF, EPUB and PPTX attachments open from Preview or Library using the same original, including attachments whose labels were renamed. Readers combine the title, navigation and actions in one row; EPUB chapters can be selected from that row. The bottom bar keeps the last successful sync time through other operations and restarts. PPTX chart axes and labels, Latin font substitution and font-loading order are corrected.

## 0.1.19

Fixed cropped PPTX text in automatically growing and overflowing text boxes. Multi-line titles and body paragraphs retain their full glyphs. Explicit horizontal and vertical clipping in the source presentation is respected separately. Grouped text, pictures and charts now share the correct position and scale, including nested groups. Chart label sizes and theme-colored connectors are also corrected.

## 0.1.18

The PPTX reader now preserves master and layout color bands, slide-number fields and table cell fills. Equations with a PowerPoint compatibility image or text are displayed. Mixed Chinese and English text wraps within its text box.

## 0.1.17

Read PPTX slides in a Library tab on the tablet, including presentations saved in Library/Imports. Use Previous or Next to turn slides. Both devices must have PPTX support to sync these files. Note and Book titles, editing and preview use an offline serif font for Chinese, English and numbers.

## 0.1.16

Reopen LanCarbon to resume your tabs in order on the last active page. Each Note and Book page remembers its editing mode, cursor and scroll position. PDFs and EPUBs reopen on the last page or chapter at the saved reading position. Choose Next or Previous to start at the top. These preferences are saved on this tablet.

## 0.1.15

Text selections in the editor and preview now use dusty rose in Light and muted plum in Dark. Selected text stays highlighted in preview when the translation panel updates.

## 0.1.14

Books remembers which books and chapters you expand on this tablet, including the Guide Book. You can translate selected text in the guide and ReadMe. Selected text in Notes and Book pages has a blue highlight in Light and Dark; the current-line tint returns when the selection ends.

## 0.1.13

Notes and Book pages now share the desktop formatting toolbar in **Edit**. Use **Ctrl+B** for bold, **Ctrl+I** for italic, **Ctrl+K** for links, **Ctrl+F** to find text, and **Ctrl+Z / Ctrl+Shift+Z** to undo or redo. **Table** and **Math** open offline editors. On a narrow page, open **More tools** for additional commands.

## 0.1.12

The Guide Book now lists each topic once in the Books sidebar. Open a chapter to read it in English, then scroll down to the Chinese text on the same page.

## 0.1.11

- Open **Books → LanCarbon: From 0 to 1** for the offline tablet guide. Chapters cover writing, files, reading, translation and sync.
- Menus, dialogs, reader controls and status messages now use English. The ReadMe and guide provide English first, followed by Chinese.

## 0.1.10

- **Reading** Changing PDF pages or EPUB chapters starts at the top. Selecting an annotation location still jumps to its passage.
- **Appearance** Choose **Light** or **Dark** in the sidebar. Notes, Book pages, EPUB and Library follow the theme, and the tablet remembers the choice. PDF colors are preserved.
- **ReadMe** Open **Notes → ReadMe** for offline tablet release notes, updated with the app.

## 0.1.9

Library shows folders on the left and files on the right. Search by name, filter by type, sort, move or delete files from the list. Tap a file to read it, then tap **Library** to return to the list.

## 0.1.8

Fixed an issue where opening Library left a Note or Book page on screen.

## 0.1.7

Create nested folders under Imports, move PDFs and EPUBs, and sync empty folders with your computer in either direction. **Ctrl+E** switches between editing and preview. **Ctrl+Alt+T** opens or closes translation. After saving your settings, select text with the panel open to translate it automatically. **Z** toggles continuous translation.

## 0.1.6

Notes and Book pages remember their own editing mode. PDFs, EPUBs and attachments open in tabs. The document delete button is beside Comment. **Translate** and **Sync** sit together at the bottom of the sidebar.

## 0.1.5

Books support sections and nested child pages. Collapse or move a whole branch. Confirm deletion of a Note, page or Book and sync the change to the paired computer.

## 0.1.4

Pair directly with Windows over a hotspot. With both apps open, tap **Sync now** on either device to sync personal writing, Library files and annotations in both directions. Paired devices reconnect after restarting.

## 0.1.3

Choose a LanCarbon workspace in Files, save papers directly to Library/Imports and export Notes, pages or entire Books to Exports offline. Improved annotation navigation and deletion.

## 0.1.2

Fixed PDFs that failed to open on the tablet. Library distinguishes reading documents from writing attachments, updates attachment display names from reference text and supports deleting unreferenced files.

## 0.1.1

The Books sidebar groups Home and other pages under their Book. Renaming Home also renames its Book. Other pages can be renamed individually.

## 0.1.0

The first device build provided offline Notes, Books and attachments, PDF and EPUB reading, and passage translation.

---

# LanCarbon · 鸿蒙平板更新记录

## 0.1.20

在导出旁使用 **Add to Book** 将独立 Note 加入已有 Book。可将本地文件拖入 Note 或书页，图片内嵌，其他文件插为链接。PDF、EPUB 和 PPTX 附件可从 Preview 或 Library 打开同一份原件，已修改显示名的附件也能正确识别。阅读器将标题、翻页和操作合并为一行，EPUB 可在同一行选择章节。底栏保留上次成功同步时间，后续操作与重启不清除。修正 PPTX 图表坐标及标签、西文字体替代与字体加载顺序。

## 0.1.19

修复 PPTX 自动增高文本框及溢出文字被截断的问题，多行标题和正文可完整显示。原稿明确设置的水平、垂直裁切按各自方向处理。 同时修复组合及嵌套组合中文字、图片、图表的位置与缩放，并修正图表标签字号和连接线的主题颜色。

## 0.1.18

PPTX 阅读器修复了母版和版式色带、动态页码及表格底色的显示。带有 PowerPoint 兼容图片或文本的公式可以正常显示，中英文混排按文本框宽度换行。

## 0.1.17

在平板 Library 标签页里可以直接翻阅 PPTX，包括从微信保存到 Library/Imports 的课件。点 Previous 或 Next 翻页。同步课件需要两端都更新到支持 PPTX 的版本。Note 和 Book 的标题、编辑正文和预览统一使用离线宋体显示中英文与数字。

## 0.1.16

重新打开软件会恢复标签顺序与当前页。每篇笔记和书页分别记住编辑或预览模式、光标和滚动位置；PDF 和 EPUB 会回到上次读到的页或章内位置。主动点 Next 或 Previous 仍从目标页顶部开始。上述记录保存在本平板。

## 0.1.15

编辑和预览时，选区在浅色主题下使用灰玫瑰粉，在深色主题下使用暗莓色。翻译面板更新时，预览正文中的选区会继续显示。

## 0.1.14

Books 会在平板上记住每本书和章节的展开状态，包括 Guide Book。教程和 ReadMe 中选中的文字也可以翻译。笔记和书页的选区在浅色、深色主题下均使用蓝色，结束选择后恢复当前行底色。

## 0.1.13

笔记和书页的 **Edit** 模式已加入电脑版格式工具栏。**Ctrl+B** 加粗，**Ctrl+I** 斜体，**Ctrl+K** 插入或编辑链接，**Ctrl+F** 查找当前正文，**Ctrl+Z / Ctrl+Shift+Z** 撤销或重做。**Table** 和 **Math** 可离线编辑表格和公式；可用宽度较小时，更多命令收在 **More tools** 中。

## 0.1.12

平板教程的目录按主题列出，每章只有一个入口。打开后先读英文，向下滚动即可阅读本章对应的中文。

## 0.1.11

- 打开 **Books → LanCarbon: From 0 to 1** 查看离线平板教程，按章节学习写作、文件管理、阅读、翻译和同步。
- 菜单、弹窗、阅读工具和状态提示统一为英文。ReadMe 和教程均先提供英文，再提供中文。

## 0.1.10

- **阅读**　PDF 翻页、EPUB 切换章节时从新页或新章节顶部开始。点击批注位置仍会直接回到标记处。
- **外观**　在左侧栏底部点 **Light** 或 **Dark** 切换主题。笔记、书页、EPUB 和资料库会一起切换，重启后记住本机选择。PDF 保留原文和图表配色。
- **ReadMe**　在 **Notes → ReadMe** 查看平板版更新记录。内容随应用升级，在离线时也能打开。

## 0.1.9

Library 采用左侧分类和文件夹、右侧文件表的布局。支持查找文件名、按类型筛选和排序，以及在文件行移动或删除。点文件开始阅读，再点侧栏 **Library** 回到原列表。

## 0.1.8

修复点击 Library 后主区仍停在笔记或书页的问题。

## 0.1.7

支持在 Imports 下创建多级目录，移动 PDF、EPUB，与电脑双向同步空文件夹。**Ctrl+E** 切换编辑与预览，**Ctrl+Alt+T** 开关翻译。保存翻译设置后，打开翻译面板即可选文自动翻译，**Z** 切换连续翻译。

## 0.1.6

每篇 Note 和书页分别记住编辑或预览模式。打开的 PDF、EPUB 和附件显示在顶部标签栏；文档删除按钮移到 Comment 旁。**Translate** 和 **Sync** 并排显示在侧栏底部。

## 0.1.5

Book 支持 Section 和多级 Child Page，可折叠或移动整个分支。Note、书页和整本 Book 都可确认删除，并将变更同步至已配对的电脑。

## 0.1.4

支持与 Windows 电脑在热点上直接配对。两端打开应用后，可在任一端点击 **Sync now** 双向同步个人写作、资料和批注，重启后可自动重连。

## 0.1.3

可以在系统文件管理中选择 LanCarbon 工作目录，将论文直接保存到 Library/Imports，并将笔记、单页和整本 Book 离线导出到 Exports。改进了阅读批注的定位和删除。

## 0.1.2

修复部分 PDF 在平板上无法打开的问题。Library 区分阅读文档和写作附件，支持跟随引用文字更新附件显示名，以及删除无引用的文件。

## 0.1.1

Books 侧栏按书名展示首页和页面。修改首页标题时书名随之更新，普通页面可以单独改名。

## 0.1.0

首个真机验证版提供离线 Notes、Books 和写作附件，以及 PDF、EPUB 阅读与选文翻译入口。
