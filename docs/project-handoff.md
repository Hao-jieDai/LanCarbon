# LanCarbon 项目接手说明

本文件是新对话接手项目的入口，更新于 2026-11-08。先阅读根目录 [AGENTS.md](../AGENTS.md)，再读本文；涉及资料问答时继续阅读 [RAG 更新指南](rag-update-guide.md)和 [当前状态](rag-handoff.md)。后续交付应更新本文的版本、发布状态、已完成范围与下一步事项，避免把历史快照当成当前事实。

本文面向阶段 4/5 接手。两阶段完成后可移除；先将仍有效的维护信息并入长期指南，并同步清理 AGENTS.md 及其他文档中的入口。过时状态由 Git 历史保存，不在本文继续堆叠。

## 2026-11-12 · Windows 2.5.8 / HarmonyOS 0.1.18

共用 PPTX 阅读器修复母版、版式和单元格填充误读边框属性，按当前幻灯片生成动态页码，绘制 Office Math 的 DrawingML 兼容图片或文本，使用原件的中西文字体顺序，继承段落对齐、行距和单元格边距。修复不依赖固定课件标题或母版名称。原始课件只读，用安装版和鸿蒙 Web 构建逐页渲染 25 页，与 PowerPoint 导出的原页对照。验收材料在忽略目录 acceptance/pnas-reader；未提交个人课件。已通过 752 项单元/集成测试、类型检查和两端既有课件端到端回归。Windows 原位置升级到 2.5.8，app.asar 与打包产物一致；MatePad 已覆盖安装 0.1.18（versionCode 19）。鸿蒙的 25 页对照为隔离浏览器检查，原件尚未在平板逐页验收。字体替换和高级排版仍可能与 PowerPoint 存在差异，缺少兼容内容的 Office Math 仍需扩展渲染支持。本轮只修 Bug，更新 ReadMe，教程流程沿用。

## 2026-11-10 · Windows 2.5.7 / HarmonyOS 0.1.17

Library 两端支持本地 PPTX 目录识别、导入、原件同步及标签内静态翻页。共用阅读器离线渲染文本、图片和页面布局，复杂排版依赖设备字体；PPTM、动画、PPTX 批注未纳入。两端应先更新再同步课件。桌面 Sync 右侧箭头打开配对，底部另保留环境和数据目录。鸿蒙笔记编辑与预览使用随包 Noto Serif SC。验收记录见 docs/harmony-validation.md。

## 2026-11-08 · 鸿蒙 0.1.16 恢复工作区

平板重启后可继续上次的写作与阅读。界面状态按工作目录存于本机 ArkWeb 存储，同步协议和工作目录格式独立于这些偏好。见[鸿蒙验证记录](harmony-validation.md)。

## 2026-11-08 · 鸿蒙 0.1.15 正文选区配色

笔记、书页及只读预览的选区沿用 LanCarbon 玫瑰色系，浅色与深色主题分别调色。见[鸿蒙验证记录](harmony-validation.md)。

## 2026-11-08 · 鸿蒙 0.1.14 书籍目录与选文

Books 在本机按稳定 ID 记住个人书籍、章节和内置教程的展开状态。Guide Book 和 ReadMe 已接入预览选文翻译。平板编辑器在选中文字时隐藏当前行底色，浅色与深色主题分别提供蓝色选区。见[鸿蒙验证记录](harmony-validation.md)。

## 2026-11-08 · 鸿蒙 0.1.13 笔记与书页格式工具栏

平板写作现在复用桌面 Markdown 编辑器、格式命令、表格和公式面板。打开 **Edit** 即可设置标题、列表与行内格式；缩窄主区后在 **More tools** 使用其余命令。物理键盘的 Ctrl+B、Ctrl+I、Ctrl+K、Ctrl+F、撤销和重做按当前正文处理。平板的选文翻译接在共用编辑器的选区事件上。鸿蒙输入法可能截走组合键的字母按下事件。ArkUI 按正文焦点记录左右修饰键，在输入法处理前将写作组合键交给当前编辑器；标题、弹窗输入框和正在组字的输入法沿用系统按键处理。平板教程的 Notes and Books 章及 ReadMe 均已更新。构建和检查见[鸿蒙验证记录](harmony-validation.md)。

## 2026-11-08 · 鸿蒙 0.1.12 教程按主题分章

平板 Guide Book 的目录按主题列出五章。每章对应一个内容标签，正文上半段为英文，下半段为同一主题的中文。教程首页也采用这一顺序。每章两种语言放在 `src/tablet/guide/` 下的同一份 Markdown 中，用分隔线分开。更新记录继续维护在 `src/tablet/ReadMe.md`。见[平板验证记录](harmony-validation.md)。

## 2026-11-07 · 鸿蒙 0.1.11 英文界面与双语教程

MatePad Edge 已覆盖安装 0.1.11 / 12。平板界面统一为英文，Notes 顶部的 ReadMe 先英文后中文。Books 内置独立的 `LanCarbon: From 0 to 1`，目录按 English、中文排列，涵盖写作、资料库、阅读批注、翻译、配对与同步。两份文档都直接取自安装包。后续更新平板版时维护 `src/tablet/ReadMe.md`；操作流程变化时同步维护 `src/tablet/guide/` 的两个语言版本。覆盖安装前后已核对个人资料及 38 份原件。详见[验证记录](harmony-validation.md)。

## 2026-11-07 · 鸿蒙 0.1.10 翻页、外观与更新说明

MatePad Edge 已覆盖安装 0.1.10 / 11。PDF 翻页与 EPUB 换章从顶部开始，侧栏 Light / Dark 记住本机选择，Notes 顶部的 ReadMe 提供平板历次更新。以后变更平板版本时同步维护 `src/tablet/ReadMe.md`。更新后已比对原工作区及 38 份原件，详见[平板验证记录](harmony-validation.md)。

## 2026-11-07 · 鸿蒙 0.1.9 资料库工作区

平板 Library 采用电脑版的工作区布局。左侧选择 All files、Imports 下的各级目录或 Source materials，主区提供文件名查找、类型筛选、排序、导入、新建目录和文件行操作。已打开的笔记、书页和文件保留各自的内容标签。从阅读器点侧栏 Library 回到浏览位置。MatePad Edge 已覆盖安装 0.1.9 / 10，升级前后的资料及 38 份原件已核对。详见[验证记录](harmony-validation.md)。

## 2026-11-07 · 鸿蒙 0.1.8 资料库入口

鸿蒙侧栏 Library 直接打开主区的资料库标签。原先此入口仅刷新左侧文件列表，主区会停在当前笔记或书页。打开文件后可切回 Library 或先前的写作标签。MatePad Edge 已覆盖安装并验证 Note、Book、PDF、EPUB 之间的切换，安装前后 38 份原件内容校验一致。构建与回归记录见[鸿蒙验证说明](harmony-validation.md)。

## 2026-11-07 · 鸿蒙 0.1.7 资料目录与选文翻译

Windows 2.5.6 与 MatePad Edge 已在隔离工作区通过热点验证空目录双向同步和 PDF／EPUB 移动，平板公开工作目录与 Library 层级对应。系统文件管理中新建的子目录也会在刷新时识别。写作支持 Ctrl+E，Ctrl+Alt+T 开关选文自动翻译，Z 控制跨页追加。翻译设置使用设备本地资产保险箱。旧验证版的临时密钥需要重新输入一次。

已恢复日常配置并覆盖安装 0.1.7 / 8，核对升级前后的笔记、书籍、书目、附件及批注，以及原件的物理目录和内容摘要。用户接下来用自己的键盘和翻译服务验收，详见[安装包和验证记录](harmony-validation.md)。

## 2026-11-07 · 鸿蒙 0.1.6 标签与工具栏

MatePad Edge 已覆盖安装 0.1.6（versionCode 7），Windows 日常安装为 2.5.6。每篇 Note 和书页自动保存，编辑与预览状态按页面分别保留。Library 文档和普通附件可以打开、切换和关闭标签。书页移动、写作删除在导出旁，PDF／EPUB 的文档删除在 Comment 旁。详情见[平板验收记录](harmony-validation.md)。

当时的后续事项为 Library 子文件夹和文档移动，已在上方 0.1.7 完成。同步模型已有文件夹记录，平板仍需对齐 Imports 下的实际目录、文件与同步记录，并验收移动后在另一端重开、刷新及再次同步的结果。

## 2026-11-07 · 鸿蒙 0.1.5 写作目录

点击 **＋ Section** 新建顶层章节，选中任意页面后点击 **＋ Child Page** 创建子页。分支可以折叠，也可通过“移动到”连同子页移入另一页或移回本书顶层。点击笔记、页面或书名旁的垃圾桶，核对范围后确认删除。写作附件保留在 Library。 平板与 Windows 2.5.6 继续使用同一目录和同步协议。覆盖升级时沿用原签名、授权工作目录和配对。MatePad 已覆盖安装 0.1.5 / 6；真机热点双向验收覆盖移动多级分支、反向正文修改及删除后附件保留，回到日常工作区时已核对索引指纹与连接。详见[平板验证说明](harmony-validation.md)。

## 2026-11-07 · Windows 2.5.6 与鸿蒙 0.1.4 热点同步验收

该轮交付为本机 Windows 2.5.6 和 MatePad Edge 验证版 0.1.4。电脑端在 Devices 单独管理 HarmonyOS tablet，平板在 Devices / Sync 导入私有 JSON。Windows 用本机加密凭据，平板令牌存入系统资产保险箱。两端启动后自动重连，按任一端同步。电脑同时连接两个对端时选择目标；原 Windows 配对与平板的共同同步状态独立保存。

打包程序与原生 TLS/ArkWeb 已在真实热点上核对 Note、Book 目录及书页、PDF/批注、图片和附件，传输中断后重试、两端重启后免邀请同步通过。使用隔离测试工作区，个人资料首次合并和真实翻译服务待用户体验。程序位置为 `D:/LanCarbon/Application/LanCarbon.exe`，平板包名 `cn.lancarbon.tabletvalidation`。使用步骤、产物和验证边界见[鸿蒙验证说明](harmony-validation.md)。本轮未创建 GitHub Tag 或 Release。

## 2026-11-05 · 2.5.5 局域网同步（双机验收版）

### 2026-11-07 · 原生鸿蒙验证工程接手补充

**上一轮平板验收包为 0.1.3（versionCode 4）。** 授权真实文件夹后，工作区记录写入 Data/workspace.json，原件与附件在 Library/Imports 和 Library/assets。原私有资料校验回读后迁移。外部存入 Imports 的文件原位识别，最后一份无引用资料可从磁盘删除。Note、书页和整本 Book 支持离线导出到 Exports 并携带附件。EPUB 改用章节文字锚点绘制批注，PDF 和 EPUB 共用应用内编辑和删除确认框。Book 首页保留书名和层级。已在 MatePad Edge 选择桌面工作目录、重启验证授权和外部样本识别，导出实际 Note 和带图的 Book。两种格式的测试批注在真机确认删除、重启重开后计数均为零。详细安装包及验证记录见[鸿蒙验证说明](harmony-validation.md)。Windows 版本为 2.5.5。


用户授权为华为 MatePad Edge 14.2 制作独立真机验证版，保留 Notes/Books、Library/附件、PDF/EPUB、同步和翻译，去掉其他 AI 功能及 Build/Publish。当时 Windows 源码及实际安装为 2.5.5（下文“日常安装仍为 2.5.4”是旧快照）。用户已完成 USB 调试授权并连接真机；实测型号 QXS-W00，系统接口报告 OpenHarmony-7.0.0.111 / API 26，不推断设置页面的营销版本名称。

已添加 `harmony/` ArkTS/ArkWeb 工程、`src/tablet/` 独立前端、IndexedDB 原子元数据存储/附件指纹、翻译专用原生接口、Windows 现有同步协议的平板 guest，以及 `scripts/harmony-sync-bridge.cjs` 验证桥接。桥接以证书验证 TLS + 独立令牌接入，再转接现有 PSK TLS；不改变 Windows 同步或日常数据。前端构建、TypeScript 检查、2 项真实协议/数据检查、4 项 Windows Edge 隔离场景与 326 项离线 RAG 通过。翻译是模拟接口，真实调用 0。

**原生编译、签名、USB 安装和基础启动已通过，完整功能验收仍在进行。** DevEco Studio 位于 `D:\Softwares\DevEco Studio`，内置 SDK 26.0.0.105。Hvigor 不支持中文项目路径，`scripts/build-harmony.ps1` 使用 `D:\Codex_Test\LanCarbon-Harmony-validation` 编译副本并保留本机签名；源码仍在仓库。用户从开始菜单重开 IDE 后登录恢复，USB 调试授权后生成签名，再将默认 Product 关联到生成的签名配置。已修正启动资源、ArkTS 构造函数和原生版本格式。真机白屏由 `resource:` 页面模块/CSS 跨域拦截引起，现以固定 HTTPS 来源映射安装包内静态文件，拒绝其他来源和路径穿越，保留浏览器安全检查。Notes/Books/Library 显示、新建 Note、保存后强制停止/重开恢复记录通过；自动按键受输入法影响；2026-11-07 用户已确认实体键盘中文输入和保存正常。用户随后确认页面切换和图片显示正常。鸿蒙验证版 0.1.1 已修正 Book 名称/首页标题联动，并以书名父级、缩进首页/页面、原有子页面层级展示目录；切换或关闭标签定位所属 Book。此前独立的书名和首页标题不自动改写，用户再次编辑首页标题时才同步更新。中文正文重开恢复、调整后的 Book 目录及其他附件操作仍待验收。本轮 5 项 Windows Edge 端到端、21 项 Notes/教程/同步协议回归及类型检查通过；已签名覆盖安装鸿蒙 0.1.1（versionCode 2），真机目录显示及原有测试记录可见。可安装 HAP 已复制到 `acceptance/harmony/LanCarbon-Harmony-validation-0.1.1.hap`，不进入 Git。完整文件导入、阅读、翻译和双向同步仍须真机验收，步骤与边界见 [鸿蒙验证说明](harmony-validation.md)。不发布或覆盖 Windows 日常安装；首次同步用隔离测试工作区，不动电脑/虚拟机已有配对。桥接端口 45838 不自动新增防火墙规则。

**本轮后续修复交付：鸿蒙验证版 0.1.2（versionCode 3）已签名覆盖安装，取代上段 0.1.1 验收包。** 用户报告 EPUB 正常、PDF 出现 `getOrInsertComputed` 错误；页面及 Worker 改用 PDF.js 官方 legacy 构建后，同一失败 PDF 已在 MatePad Edge 正常显示。Library 现在按 Imports/assets 目录组织，提供删除图标及应用内引用保护确认框；编辑 Markdown 引用文字更新附件显示名，文件 ID/路径不变。无引用文档的批注随文件删除，删除同步已通过真实 Windows 协议的隔离测试。真机只检查引用阻止/取消，未删除用户测试资料；此前中文笔记仍存在。7 项 Edge 场景、23 项相关回归、前端/主进程类型检查、原生签名编译通过。HAP `acceptance/harmony/LanCarbon-Harmony-validation-0.1.2.hap` 的 265 个 Web 文件与当前构建一致；包摘要及详细验收见鸿蒙验证说明。更多真机阅读/改名/实际删除、翻译与真实设备双向同步继续验收。Windows 仍为 2.5.5，未生成新 Windows 安装包或发布 Release；保留回滚安装包 2.5.5/2.5.4/2.5.3。

桌面包新增 **Devices** 配对和 **Sync now** 双向同步。电脑监听 TCP 45837，另一台 Windows 主动连接。使用 TLS 预共享密钥；邀请含配对凭据，保存在 Windows 加密配置中。作用域限个人 Notes、Books、Library、受管理附件及批注。先刷新双方编辑器，再按记录比较上次共同状态，按内容指纹校验文件，仅传缺少的附件。冲突的 Note 内容保留副本，其他记录有冲突时需处理后重试。提交中断可用本地事务日志恢复。双方提交成功后才记录新的共同状态；连接中断时需重试。

入口为 electron/device-sync-peer.ts、electron/device-sync-data.ts、src/components/DeviceSync.tsx 和两端编辑器保存/刷新 IPC。运行 npm test 和打包程序的 tests/e2e/device-sync.spec.ts。tests/device-sync.test.ts 覆盖真实 TCP 中断与重传、只改批注时的传输量、冲突和删除。电脑与华为平板 Windows 虚拟机之间的实际网络、首次配对与大资料库表现需用户验收，详见 [双机步骤](device-sync-acceptance.md)。本轮是 2.5.5 Windows x64 安装包交付，原生平板版、云端中转及对外发布未启动。

验证结果：728 项测试通过，326 项离线 RAG 回归通过（包含在完整测试集合内）。从最终安装包提取程序并核对 app.asar，与打包目录一致；两份隔离实例的配对、任一端发起同步、关闭并重新启动平板侧实例后恢复配对通过。本机日常安装仍为 2.5.4。待验收的安装包是 release/LanCarbon-2.5.5-x64-Setup.exe，234408748 字节，SHA-256 为 885F321E61FA223512EE7ABD6A0AB614B923A90FD56E044ED07C014E2F6EE21D。

## 2.5.4 历史交接快照

| 项目 | 本次交接快照 |
| --- | --- |
| 产品版本 | **2.5.4**，多标签写作、随页 AI Chat、统一右侧栏及紧凑聊天 UI／独立会话分类；2.5.2–2.5.4 均已获用户验收 |
| 已安装程序 | 本机 `D:/LanCarbon/Application/LanCarbon.exe`，实际安装及启动核对为 2.5.4 |
| 安装包对应代码 | 应用代码冻结于 `bd452e1`；之后仅更新发布交接文档。安装包前端和主进程与最终生产构建逐文件一致 |
| 开发分支 | `codex/ai-usage-2.2.2`；分支名是历史名称，不是产品版本 |
| 仓库 | `https://github.com/Hao-jieDai/LanCarbon` |
| 当前安装包 | `release/LanCarbon-2.5.4-x64-Setup.exe`，234404651 字节 |
| 发布状态 | 2.5.1 已正式发布（`v2.5.1` / `088ae58`）。2.5.4 已进入冻结及 Draft Release 流程；本记录在推送与创建草稿前提交，实际进度须核对远端 `main`、`v2.5.4` 与 GitHub Release。尚未获正式发布授权 |
| 最近授权 | 用户验收 2.5.4 后，于 2026-10-29 明确开始创建 Release 草稿；允许最终核验、推送 main、创建 Tag 与草稿。正式发布仍须验收草稿后另行确认；阶段 4/5 未授权实施 |

当前安装包 SHA-256：

```text
8574B33246BCB01E23E58E6AE4AD9BDE27192AF8ADD23E21035ED300A8AA59A4  LanCarbon-2.5.4-x64-Setup.exe
```

现已获得创建草稿授权，应用代码和版本冻结。按 AGENTS.md 完成最终测试、构建安装、清理、摘要、远端同步与 Tag/草稿核对；创建草稿后只可按用户要求调整正文，不得改动代码、版本、Tag 指向或安装包。不能移动已发布的 v2.5.1 Tag。当前版本序列为 2.5.x，不按历史 1.x 条款重新编号。

### 2.5.4 完成范围与验证

- Notes 与不同 Books 的页面共用顶部标签栏，一次显示一个页面；原 PDF／EPUB 标签继续使用。按 Note 稳定 ID 去重，改名／移动后读取最新位置，删除后清理标签。关闭标签不删除内容；重启恢复打开标签。当前会话保留光标、撤销历史、滚动与逐页 Edit / Preview 状态，这些编辑状态不跨重启恢复。
- 写作工具栏 AI Chat 默认绑定当前 Note／页面；Book 可选所属顶层章节及子页面或整本 Book。发送前保存最新正文并重新计算范围，不自动纳入关联附件；自选文件仍使用 Workshop Chat。复用已有连接、模型和 RAG，不更换提示词、解析、计算协议或调用次数。打开侧栏／切换标签不调用模型。
- 会话新增可选 contextNoteId，随原 JSON 保存在 Data/Research/Chats/conversations。每页可有多段聊天，未发送草稿在当前会话随页保留；切页不停止生成。无 contextNoteId 的旧聊天归属 Workshop 独立列表；随页聊天通过 Workshop 顶部的 Page chats 按钮切换到独立分类集中管理，可继续聊天、改来源、重命名、导出和删除，并非只读。删除页面不删除聊天，继续问答需处理不可用来源。Workshop 发送沿用已保存来源，页面侧栏发送仍按该页所选范围刷新。两个分类的未发送草稿在当前会话分别保留，最后选择独立保存。
- 统一右侧栏在 Notes／Books 显示 AI Chat，在 PDF／EPUB 显示 Annotations。左右侧栏互斥，阅读器 Pages / Contents 也与批注互斥。批注重排后重算标记，保留固定工具栏、紧凑 Edit 列表、独立 JSON、版本锚点、导出 Note 和返回原文。原文件不改写。
- 两处 Chat 共享紧凑布局：新建／历史／导出／设置／更多图标放在输入框上方，范围或来源在输入卡片顶部，模型选择在底部左侧，发送／停止在右侧。Enter 提示独占整行，移除旧 170px 限宽。分类切换固定在顶部 Workshop / Chat 旁，历史菜单只列出当前分类会话。移除输入框的 focus-visible 轮廓和卡片 focus-within 变色，其他控件键盘焦点保留。历史与操作菜单复用应用内下拉控件的键盘／关闭行为。
- README、内置 ReadMe 与教程界面／Chat／阅读章节同步，教程仍为 48 个官方页面且无版本历史。2.5.2–2.5.4 均已获用户验收。
- 冻结后的最终验证：724 项单元、326 项 RAG 回归、类型检查、生产构建和安装包生成通过。23 项打包场景首轮 22 项通过，PDF 多倍率鼠标选取在 Fit width 有一次偶发失败；原测试单独连续复测 3 次通过，等待搜索高亮清除后再拖选的诊断连续 3 次通过。搜索更新存在异步延迟，现有证据尚不能将首次失败断言为产品缺陷或已确定的测试根因；保留失败轨迹和复测日志，后续维护测试时补充对搜索更新的同步。应用代码与已验收版本一致，未为取得通过而改动断言或产品。所有模型响应均为本地模拟，不构成真实模型学术验收。
- 桌面测试使用可访问 Windows safeStorage 的正常用户权限。打包版使用 PaperQA 实际来源路径，不能用旧检索断言冒充全文验证。安装与桌面测试串行执行，避免安装器关闭隔离测试进程。本次最终记录见 acceptance/release-2.5.4/；此前界面验收记录保留在 acceptance/2.5.4-controls/。
- 最终安装保留 30 个个人 Notes、原 To do、1 个个人 Book、4 个已配置连接、20 个聊天、10 条用量记录和 834 个受保护文件（含批注）。安装前备份 988 个文件，安装后首次启动前逐文件比对仍一致；核对 478 项程序文件、9536 项运行资源及两个快捷方式。系统 ReadMe／48 页教程按稳定 ID 更新。真实 API 调用为 0，费用 0 元。清理后保留 2.5.4、2.5.3、2.5.2 安装包及配套 blockmap。
- 入口：src/shared/writingWorkspace.ts、WritingChat.tsx、App.tsx、Editor／MarkdownEditor 会话缓存、AIChat 写作模式、ReaderAnnotations 侧栏 portal。新回归：tests/chat-layout.test.tsx、tests/e2e/chat-layout.spec.ts；原有写作／聊天／导出测试同步新的图标入口。
- 范围：无分屏；Mac／平板适配暂缓；未发送聊天草稿和撤销记录只在当前会话保留。原有批注限制继续适用：不导出内嵌批注 PDF／EPUB，不自动迁移旧锚点，不恢复已删批注。

## 产品定位和阶段划分

LanCarbon 从笔记写作与网站发布工具扩展为**个人知识库**：Library 管理原始材料，Workshop 支持阅读与问答，Notes/Books 保存用户自己的理解和成果，Books 继续支持发布。文献自动发现和知识库自拓展是后续目标，不是当前已有能力。

| 阶段 | 目标与当前状态 |
| --- | --- |
| 阶段 0 | 四个工作区入口、Library 资源迁移及基础布局；已完成 |
| 阶段 1 | AI 连接与 Chat、翻译、用量和费用管理；已完成，DeepSeek 官方入口已补入 |
| 阶段 2 | 文件导入管理、PDF/EPUB 阅读、最多十个阅读标签页、批量操作；已完成 |
| 阶段 3 | Library、Notes、Books 资料问答及 OCR，完善引用和聊天导出；按辅助阅读用途收尾 |
| 阶段 4 | 文献推送：按主题和来源发现文献，取得材料，按模板阅读、生成并归档；尚未实现 |
| 阶段 5 | 文献库自拓展：从已有材料回溯参考文献、跟踪施引和相关候选，受控补充知识库；尚未实现 |

阶段是开发沟通用语，不写入面向用户的教程或 Release 功能介绍。阶段 4/5 可以再拆分实现，但验收应围绕用户能完成的工作流，而不是要求用户评估内部索引或技术模块。

## 现有能力与不能误判的占位内容

### Notes、Books 和教程

- 原有写作、预览、附件、Book 组织、本地网页构建及 GitHub Pages 发布继续保留。
- 内置教程 `LanCarbon: From 0 to 1` 共 48 个官方页面，按稳定 ID 自动同步；用户自行创建的内容不得被覆盖。
- 教程前五章以写作与发布为主，第六章 Library 分导入管理、阅读两节，第七章 Workshop 依次介绍页面、AI 配置、Chat、翻译、Usage 和资料问答。
- 延续前五章的直接说明风格：使用真正的标题层级，不用编号段落代替标题；不加重复目录表和“接下来……”式导航结尾。可保留有用的操作表格和真实界面截图。
- README 汇总用户可见的新功能，教程只写长期操作。不要将开发阶段、修复历史、小版本日志塞进教程。

### Library 和阅读

- 导入 PDF/EPUB，管理 Imports 及子文件夹；写作附件与图片归入 `Library/assets`，界面称 Source materials。
- 支持内容去重、重名处理、文件版本、重命名、文件夹管理、打开所在文件夹及外部打开。已有材料被 Notes/Books 引用时，应沿用稳定资源身份，不另造无关联副本。
- 批量选择默认关闭，进入选择模式才显示复选框；可批量删除、移动、导出，具体适用范围以界面和资源类型校验为准。
- PDF/EPUB 内置阅读、目录/搜索、位置保存、最多十个标签页；本地中英文 OCR 用于扫描 PDF。
- 已有外部变更同步与缺失报告，但不能泛化成监视所有电脑文件。先读 [外部文件同步审计](external-file-sync-audit.md)，再核对 `library-sync.ts` 的扫描范围。
- **`Library/AI-Paper` 目录虽已创建，但自动文献下载、入库和完整管理尚未实现。**不能只把下载文件写进去便宣称已进入 Library 或可供 Chat 使用。

### Workshop

- **Run、Templates、Outputs 仍是 Coming soon 占位页。**相关目录及 `ResearchOutput` 类型不代表有可用任务引擎、模板编辑器或归档流程。
- Chat、AI Settings、Translation Settings、Usage 可用。内部代码仍使用 `ResearchWorkspace`、`research`、`Data/Research` 等名称，界面已更名为 Workshop；不要为统一名称贸然迁移磁盘目录或保存字段。
- AI 来源为 SiliconFlow、OpenRouter、DeepSeek 官方和 Others。Others 支持兼容 Chat Completions 的自定义连接。网络沿用电脑环境，不另建代理设置。
- DeepSeek 官方地址为 `https://api.deepseek.com`；用户保存密钥、刷新模型、添加并保存模型后使用。官方账户与 SiliconFlow 账户独立。模型目录不是可用性、余额或免费额度保证。
- Chat 支持模型切换、共用回答规范、模型返回的 Thinking，以及导出 PDF/Note。没有为日常 Chat 添加联网搜索。
- 翻译可复用已保存连接或单独配置，启用后选取短文本翻译；使用独立提示词和有界缓存。用户已报告 GLM 翻译比此前配置更快，后续不得擅自替换其选择。
- Usage 根据本地请求用量及平台返回费用或用户价格估算；支持热力图、筛选、参考汇率及余额账户。余额是手动校准后扣除估算费用，不是实时查询服务商余额。多个连接可共享同一账户，免费账户可关闭余额跟踪；分时计费暂缓。

### 当前 RAG 边界

安装版采用 **PaperQA 全文优先 + 用户选定 Chat 模型**。来源可选 Library 文件、Notes 和 Book 页面，支持多轮问答和回到原文的引用。不是旧文档中“必须先配置 Embedding/Rerank”的流程。

已有 Embedding/Rerank 设置及旧检索代码仍在，但不能由此判断安装版在走向量召回。`npm run dev` 与安装版可能采用不同路径；修改安装版全文功能应使用 `npm run dev:paperqa` 或打包程序复现。

阶段收尾表示已交付辅助阅读工具，**不表示所有学术回答通过准确性验收**。历史单位、情景、主体层级及公式变量错误不能改写成已全部解决。关键内容仍需核对原文；已提供正确原文而模型解释错误时，不默认追加提示词、重搭框架或增加模型调用。

出现重大问题从 [RAG 更新指南](rag-update-guide.md) 开始，对照原文、解析、实际请求、模型原始输出、显示/保存五层证据。不得针对固定论文、问题或答案打补丁，不重启已停止的试验账本。无需在本文复制大量历史试验，当前边界与收尾结论见 [RAG 当前状态](rag-handoff.md)，历史试验结论见维护指南。

## 阶段 4：文献推送

### 目标及已确定的产品关系

用户希望最终形成“发现文献 → 获取原文 → AI 阅读 → 保存生成稿 → 归档 Notes/Books”的流程。原始文献属于 Library，AI 生成稿属于 Workshop/Outputs；二者分别管理并保留关联。

最初设计来自外部文件 `D:/Codex_Test/文献推送/LanCarbon_Research_Library_框架设计.md`（2026-10-12/13）。本文已提炼下一阶段所需关系，不依赖该文件在别的电脑存在。该文档是历史设计资料，不是当前实现或新的执行授权；其中 Research 名称、旧 RAG 路线及“三阶段”划分已被当前决定取代。冲突时以用户最新要求和实际代码为准。

### 建议实施顺序，需在开始开发时确认

1. **先确定最小来源范围。**明确主题的中英文描述、关键词/排除词、日期、文献来源、候选上限、阅读上限，以及手动运行/启动补查的行为。不要一次接入大量来源。
2. **建立任务与文献记录。**区分检索候选、去重后新记录、取得全文和生成结果；记录来源标识、DOI、文件身份与版本、处理步骤、失败原因及配置快照。
3. **接通 Library 入库。**复用当前资源 ID、哈希去重、版本、路径校验及变更通知机制，明确 AI-Paper 如何被目录、阅读器和 Chat 识别。原文获取失败留候选记录，不创建空 PDF 冒充成功。
4. **实现 Templates 和 Outputs。**先跑通一个小而完整的阅读模板，再扩展单篇速览/精读、多篇比较等。模板保存输入要求、输出结构和版本；生成稿记录实际读取的资料、阅读范围、所用模型及模板版本。
5. **实现归档和恢复。**保存到 Note 或指定 Book 位置，保留输出版本与目标映射。用户编辑后的正文不能被重新生成静默覆盖。重复操作不生成重复页面，归档失败只重试归档，不重新调用模型。

这些是建议拆分，不是已经确认的版本承诺。模型优先复用现有配置与用量记录；如新任务需要筛选、阅读等多次调用，必须在设计时说明用途、次数和预算，不能藏在自动流程里。

“推送”首先指软件内获得新文献和阅读结果，不自动意味着邮件、微信或系统外通知；外部发送渠道另行确认。初期按应用打开时运行与保存进度恢复设计，不默认要求常驻服务、Docker 或 WSL。

### 开始前应解决的具体选择

- 首批检索来源及各自实际能力：题录、摘要、参考文献、施引、全文链接、所需账户和限流。中文覆盖是否首批必需？
- 第一版仅手动 Run，还是同时包含启动补查；补查日期如何计算，停止后是否自动继续？
- 全文缺失时允许摘要速览还是等待用户补文件？精读模板不能拿摘要当全文。
- 首批模板、输出语言与格式；自动归档是默认关闭还是用户配置后启用？
- 下载、AI 阅读及归档的数量/费用上限；遇到单篇失败是否继续其余任务？
- 是否把 Outputs 直接加入 Chat 来源。本版只支持现有 Notes/Books/Library，不能假定 Outputs 已可检索；若加入，须标识生成稿版本，并保留原文入口。

### 用户验收应看到什么

- 给定主题、来源和时间范围，得到可核实的文献及清楚的处理结果。
- 有全文的材料可在 Library 打开，生成稿能说明实际使用哪些材料；缺全文不会被描述为已精读。
- 相同任务重复运行不会重复下载、重复收费生成或重复归档；用户主动重新生成另存版本。
- 停止、关闭、重启或网络失败后，可保留已完成结果，并只恢复未完成步骤。
- 生成稿进入 Notes/Books 后可正常编辑；再次运行不会丢失用户修改。
- 日常 Notes/Books 写作、阅读和 Chat 不被后台任务阻塞或破坏。

## 阶段 5：文献库自拓展

建立在阶段 4 的任务、候选、下载、输出及归档能力上，不再另起一套资源库。

| 扩展方式 | 预期作用 |
| --- | --- |
| 参考文献回溯 | 从已有论文找到其依赖的研究 |
| 施引跟踪 | 查找后来引用种子论文的工作 |
| 相关主题检索 | 从用户认可的主题或种子发现相关候选 |
| 缺失材料补齐 | 补全文、必要元数据或明确的新版本 |

每个候选保留种子来源、关系类型、检索依据和可验证标识。模型生成的题名或 DOI 不能未经来源核实便视为真实论文。同一文献从多个种子出现时合并关系，不复制原文；生成稿不是另一篇独立研究。

建议先限制为一跳扩展，设置主题边界、候选数、下载数、AI 阅读数及费用上限，再考虑更深层扩展。最新追踪和历史补库应有独立日期规则，不能用“最近七天”挡掉经典文献。候选是否自动入库、是否自动精读和归档，须由用户明确配置。

验收重点是：关系可核实、重复候选合并、经典材料不被误筛、数量和费用限制生效、缺文件可后续补齐，以及中断恢复不重复执行。阶段 5 不能退化为再加一次普通关键词搜索，也不追求无人约束的无限扩展。

## 复用与代码入口

用户偏好优先复用成熟项目的适合部分，再做 LanCarbon 适配；自行编写完整 RAG 流程的优先级最低。历史设计列出的 `X-PG13/paper-digest`、`TodFrog/obsidian-paper-summary`、`TheR4iner/obsidian-citation-graph`、`grotyx/rag-obsidian` 仅是文献发现、阅读输出、引用关系等方向的候选参考，不是本项目依赖或已经验证通过的方案。实际采用前重新核对源码能力、许可证、维护状况、安装成本和网络条件，不凭 README 认定支持全文或中文。

当前 PaperQA 已接入；不要因旧设计推荐其他项目便替换它。任何新框架比较应有明确小范围、成功标准和停止条件，避免无期限付费测试。

| 修改目标 | 当前入口 |
| --- | --- |
| 工作区切换、编辑状态合并、引用跳转 | `src/App.tsx`、`src/components/Sidebar.tsx` |
| Workshop 页面及占位、实体类型 | `src/components/ResearchWorkspace.tsx`、`src/shared/research.ts` |
| 原生操作、IPC 和主进程装配 | `electron/main.ts`、`electron/preload.ts` |
| 基础路径 | `electron/research-directories.ts` |
| Library 界面、资源和外部变更 | `src/components/LibraryWorkspace.tsx`、`electron/library.ts`、`electron/library-sync.ts`、`electron/assets.ts` |
| PDF/EPUB 与标签页 | `src/components/PdfReader.tsx`、`src/components/EpubReader.tsx`、`src/shared/readerTabs.ts`、`electron/pdf-reader.ts`、`electron/epub-reader.ts` |
| Chat、来源选择、模型连接 | `src/components/AIChat.tsx`、`src/components/ChatSources.tsx`、`src/components/AISettings.tsx`、`src/shared/ai.ts`、`electron/ai-storage.ts`、`electron/ai-service.ts`、`electron/ai-client.ts` |
| 翻译、用量与余额 | `electron/translation.ts`、`src/shared/aiUsage.ts`、`electron/ai-balances.ts`；由对应界面追踪调用 |
| 当前全文问答与 OCR | 从 [RAG 更新指南的代码表](rag-update-guide.md) 查实际生效路径 |
| Notes/Books 及官方教程 | `electron/storage.ts`、`src/shared/books.ts`、`src/shared/managedTutorial.ts`、`resources/starter-content/notes.json` 与 `assets.json` |
| ReadMe 和安装 | `README.md`、`src/shared/notes.ts`、`package.json`、`scripts/build-installer.cjs`、`scripts/clean-installers.cjs` |

## 数据、验证和发布约束

### 数据边界

开发仓库为本机 `D:/Codex_Test/笔记软件`；日常安装根目录为 `D:/LanCarbon`。这些是本机快照，不能硬编码到产品。`Application` 是程序，`Data`、`Library`、`Config` 等为用户数据；清理开发文件不等于允许删除日常数据。

当前路径由配置和路径函数解析：`Library/Imports` 放导入材料，`Library/assets` 放写作资源；`Data/Library` 保存管理数据，`Data/Research` 下有 Chats、Templates、Outputs、Records 等。生成稿、资源和任务的实际读写都应通过相应管理层；任务进程不得直接覆盖 `notes.json`，应与当前编辑状态合并保存。

`acceptance/`、`backups/`、`.dev-workspace/`、`release/` 等已忽略。不能提交密钥、完整个人聊天、原始论文、配置或备份。当前最终验证记录在 `acceptance/release-2.5.4/`；此前 DeepSeek 更新记录在 `acceptance/deepseek-2.5.1/`；这是本机辅助证据，不是新克隆必须具备的文件。仓库测试使用公开可复现的小样例。

升级前确认程序已关闭并备份当前数据，安装后验证个人内容、配置、资源与快捷方式。回滚需匹配程序和数据备份；新聊天格式不能保证由旧程序读取。安装包清理按 AGENTS.md 和脚本执行，不自行扩大到备份或用户文件。

### 验证与费用

- `npm run typecheck`、`npm test`；RAG 相关修改另执行 `npm run test:rag`。
- 桌面、IPC 或打包变更运行相应 `tests/e2e`；模拟接口与真实学术验收分开报告。
- `npm run build` 生成生产程序；`npm run dist` 生成带运行资源的安装包。`npm run setup:paperqa` / `npm run dev:paperqa` 用于匹配全文方案的开发环境。
- 需要验证打包程序时，设置 `E2E_EXECUTABLE` 指向 `release/win-unpacked/LanCarbon.exe`；临时数据与日常目录隔离。涉及 Windows 密钥加密时使用正常用户权限，但不打印密钥或复制到日志。
- DeepSeek 更新的历史记录为 85 项相关单元测试、325 项 RAG 回归、7 项开发及 3 项打包桌面检查；2.5.4 冻结后已重新执行上文所列最终检查，不混用历史与本轮计数。
- 默认不调用真实 API。用户曾明确允许必要验证在单轮 5 元以内自主进行并在结束时报费；这不授权无限循环、新增后台调用或扩大测试对象。后续任务先判断是否属于已有授权范围；用户指定的更严格限制优先，需超额时先沟通。历史临时提高到 7/10/12 元的预算均不能继承为新轮额度。

### 发布与下一步

每次完成代码修改须提交 Git。内部维护文档本身不需要新增教程章节或重装程序。产品新功能/操作变化须同步 README 与内置教程；截图使用临时演示数据，不展示个人信息。

当前 **2.5.4 已获用户体验验收并获准创建 Release 草稿**。应用代码冻结于 bd452e1，最终发布提交仅增加交接记录。接手时先核对远端 main、v2.5.4、Draft Release 与安装包摘要；草稿交用户验收，获得明确确认后才可正式发布。

2.5.4 已完成上述标签和侧栏范围并通过用户验收。Mac／平板适配暂缓；阶段 4 文献推送、阶段 5 文献库自拓展仍未开始，需另行确认范围。
