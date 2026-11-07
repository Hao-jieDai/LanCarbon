# MatePad Edge 鸿蒙验证工程与真机验收

更新：2026-11-07。目标设备：华为 MatePad Edge 14.2，键盘操作。USB 调试已授权，HDC 已识别设备。实测型号 QXS-W00、设备系统接口报告 OpenHarmony-7.0.0.111 / API 26；该接口字符串不等同于设置页面的 HarmonyOS 营销版本名称。

## 当前交付状态

**Windows 2.5.6 与鸿蒙验证版 0.1.5（versionCode 6）支持在电脑热点上直接配对、双向同步及重启后自动重连。** MatePad Edge 与 Windows 打包程序已使用隔离工作区完成真机验收。平板继续使用上次授权的公开工作目录，既有桌面 Windows 配对独立保存。

本机 DevEco Studio 位于 `D:\Softwares\DevEco Studio`，版本 26.0，内置 SDK 26.0.0.105 / API 26，工程兼容目标为 API 12。编译副本位于 `D:\Codex_Test\LanCarbon-Harmony-validation`，本机签名验证包另存为 `acceptance/harmony/LanCarbon-Harmony-validation-0.1.5.hap`。设备调试签名绑定获授权的设备。

签名登录最初报网络/HTTP 代理错误；日志显示本地回调 socket 创建失败，从开始菜单重开 IDE 后登录恢复，未修改网络设置，根因未确定。打开平板 USB 调试并允许授权后成功生成签名；另将默认 Product 关联到生成的 `default` signingConfig。初次启动白屏的根因是 ArkWeb 对 `resource:` 页面 ES module/CSS 的跨域限制。现按官方方式将固定 HTTPS 来源 `https://lancarbon.invalid/` 的资源请求映射到安装包内 `web/` 静态文件，并拒绝其他网络来源及路径穿越；没有关闭跨域或证书校验。

- 独立入口：`tablet.html`、`src/tablet/`；鸿蒙外壳：`harmony/`。应用包名 `cn.lancarbon.tabletvalidation`，显示名“LanCarbon 验证版”，与虚拟机里的 Windows 程序独立。
- Notes、Book 根级页面、写作标签、CodeMirror 中文输入、MyST 预览、图片/附件、PDF/EPUB 导入阅读、批注列表/导出 Note、选文与连续翻译的验证界面已实现。
- 授权前保留原 IndexedDB 资料。授权后笔记、书籍、批注等记录写入 Data/workspace.json，文件按 SHA-256 校验后保存；已迁移的私有副本随校验清理。浏览器隔离场景继续使用 IndexedDB。
- 不提供 AI Chat、RAG、OCR、Build、Publish。翻译使用独立 HTTPS OpenAI-compatible 接口，只有点击“翻译”才调用；API Key 仅在本次进程内保留，不保存、不同步。
- 电脑的 Devices 在所选地址监听 TCP 45838，鸿蒙端验证邀请中的 TLS 证书并使用独立随机令牌认证。Windows 加密保存身份，平板将令牌保存到本机资产保险箱。两端共用已有的资料合并和附件校验协议。Windows 与 Windows 之间继续使用 TCP 45837。

## 可见工作目录与离线导出

1. 在平板点 **选择工作目录** 并授权一个 LanCarbon 文件夹；若选中父目录，软件会在其中建立 LanCarbon。授予权限后点顶部 **工作目录** 可看实际位置。旧资料迁移会回读索引和文件并比对 SHA-256，再清理原私有副本。
2. 在微信选择“保存到”时直接选 **LanCarbon/Library/Imports**，支持 PDF、EPUB 及其子目录。返回软件或点击 **刷新 Library** 后可阅读同一份文件。微信自身的缓存由微信管理。在其他位置下载后再由软件导入，会留下原下载文件。
3. **Library/assets** 存写作附件，正文使用稳定的内容指纹。**Data/workspace.json** 保存平板工作区记录，包括笔记、书籍目录和阅读批注。备份时一起复制 Data 和 Library；与电脑交换可读文件时用导出功能。
4. 在 Note 或书页点击 **导出 Note / 导出 页面**，在书页点击 **导出 Book**。到 **Exports/标题-时间** 查看 Markdown、全书目录和引用的附件。整目录复制可保留相对链接。工作目录是平板的数据格式，跨端合并使用应用的同步功能。
5. 删除无引用的 Library 文件会移除其最后一份受管理的工作目录原件。仍被引用的文件会列出引用位置。批注可在阅读器展开 **Annotations** 后定位、编辑，点击 **Delete → 确认删除** 后立即保存；取消则保留。

## PDF 与 Library 既有修复

- PDF 页面和 Worker 同时使用 PDF.js `legacy` 构建，补齐 ArkWeb 缺少的 `Map/WeakMap.getOrInsertComputed` 等方法。没有修改原 PDF。已在同一 MatePad Edge 上打开用户此前失败的文档，页面可见且未再出现该错误；更多文档的选字/翻页仍由用户验收。
- Library 以 **Imports** 和可展开的 **assets** 分开显示阅读文档与写作附件；原有附件直接归组，无需重新导入。授权工作目录后，文件可在系统文件管理中看到。
- 修改 Markdown 图片/附件链接的方括号文字，会同步对应资源显示名，保留 ID、内容指纹和链接目标。代码示例不改名；其他已有引用保留原文字；同一附件同时出现多个不同的新名称时不猜测。对于与 Imports 文档关联的资源，同时更新该文档显示标题。已有名称不在升级时批量改写，后续编辑引用名称才触发联动。
- 文件行提供垃圾桶。删除前检查 Notes、Books 设置/书目及批注返回链接，有引用时列出位置并阻止删除。无引用文档删除时连同批注元数据一起原子保存；当前阅读页退出。删除将在下次成功同步时传到对端。从其他位置通过导入复制进来的文件，其原下载文件由原应用管理。
- 使用应用内确认框，避免依赖 ArkWeb 默认 JavaScript 对话框。真机已验证有引用附件显示其 Book 页面且“确认删除”禁用；随后取消，未删除用户资料。实际删除/重启/重新导入和删除同步在隔离数据上验证。

历史 0.1.2 包体 8,829,766 字节；SHA-256：`2AF77A6F9CAFF186BDF11DC5189D7344BBD8A58432107FA80D5D87500ED39079`。HAP 中 265 个 Web 文件与当时生产构建逐文件一致；编译脚本仅清理自有副本的生成 Web 目录，避免旧哈希资源累积，签名保持本机私有。

## Book 名称和目录操作

鸿蒙验证版 0.1.1 的 Books 侧栏按书分组：书名为父级，首页和页面缩进显示；已有子页面按原目录继续缩进。点击书名打开首页，三角按钮收起/展开整本书，在对应书下操作。点击 **＋ Section** 新建顶层章节，选中任意页面后点击 **＋ Child Page** 创建子页。分支可以折叠，也可通过“移动到”连同子页移入另一页或移回本书顶层。点击笔记、页面或书名旁的垃圾桶，核对范围后确认删除。写作附件保留在 Library。顶部当前位置显示页面所属 Book，切换或关闭写作标签时同时定位目录。

首页编辑区的标题就是书名入口，修改后首页 Note 标题和 Book 名称在同一次保存中更新。普通页面改名不影响书名。升级不自动改写此前不同的书名和首页标题；需要统一时，打开首页并再次编辑标题即可。ID、正文、附件、目录结构及导出路径保持不变。

用户已确认上一轮实体键盘中文输入、保存、页面切换和图片显示正常。新版已保留数据覆盖安装，真机确认原有测试 Note 和 Book 页面仍可显示，目录父子层级正确。Book 改名与目录操作仍需用户体验验收。

## 电脑安装开发工具

1. 在 Windows 电脑访问 [DevEco Studio 官网](https://developer.huawei.com/consumer/cn/deveco-studio/) 或 [资源下载页](https://developer.huawei.com/consumer/cn/deveco-studio/resources/)，下载 Windows 稳定版。旧的 `/consumer/cn/download/` 链接在用户处失效，不再使用。
2. 安装并完成首次启动，确认包含 HarmonyOS SDK、Node.js、Hvigor、ohpm。使用用户本人的华为开发者账号登录；账号验证和设备授权由用户本人完成。
3. 将实际安装路径告诉开发者。可运行 `scripts/check-harmony-tools.ps1 "实际 DevEco 安装目录"` 检查工具及连接设备。脚本只读，不更改全局环境变量。
4. 在项目根目录运行 `npm run prepare:harmony`。这会重新生成 `harmony/entry/src/main/resources/rawfile/web/`，不会生成 HAP，也不会读日常笔记。
5. 在 PowerShell 运行 `./scripts/build-harmony.ps1`，生成英文路径的编译副本并执行原生构建。Hvigor 不支持当前仓库的中文路径，因此在 DevEco Studio 选择 **Open**，打开 `D:\Codex_Test\LanCarbon-Harmony-validation`。可用 `-DevEcoPath`、`-BuildRoot` 指定其他工具/英文路径，或用 `-PrepareOnly` 只复制。脚本用来源标记检查已有目标，不删除文件，并保留编译副本根目录的本机签名配置；源码仍在仓库 `harmony/` 中维护。

## 平板连接、签名和安装

本机已完成以下流程，可供后续重装或升级参考：

1. 平板“设置”搜索“软件版本”，连续点击软件版本七次，按提示开启开发者模式并重启；随后在“设置 → 系统 → 开发者选项”开启 USB 调试。界面以实际系统为准。
2. 用支持数据传输的 USB 线连接电脑，保持平板解锁，确认由本机发起的调试连接授权。`hdc list targets` 应显示该平板。
3. DevEco Studio 的 **Project Structure → Project → Signing Configs** 中启用 **Automatically generate signature**，登录本人账号，将调试签名关联到这台平板。确认默认 Product 的 Signing Config 选用了生成的配置；只生成证书但不关联 Product，命令行仍会输出未签名包。
4. 选择 `entry` 和连接的真实设备，先 Build，再 Run。成功后平板出现 **LanCarbon 验证版**。首次应由开发者核对日志和界面，而不是把未经编译的工程交给用户自行排错。
5. 签名配置、证书、profile、私钥及账号资料只保留在本机。特别注意 DevEco 可能改写 `build-profile.json5` 中的 signingConfigs，不得提交这些本机配置。
6. 以后升级验证版要保留相同包名和签名，使用覆盖安装。不要先卸载，不要清除应用数据，授权工作目录前，卸载或清数据会丢失私有资料；已授权的公开目录应单独备份，重装后重新选择原目录。调试签名到期时需重新签名；验证包不是可任意分发的正式商店安装包。

## 首次配对与日常同步

1. 电脑连校园网，开启 Windows 移动热点，平板连接该热点。保持两端 LanCarbon 打开。真机验证所用的电脑热点地址为 `192.168.137.1`。
2. 在电脑的 **Devices → HarmonyOS tablet** 选平板能访问的电脑地址，点击 **Pair HarmonyOS tablet** 保存 JSON 邀请。将这个文件私下发给自己的平板。
3. 在平板 **Devices / Sync → 导入电脑邀请文件** 选择该 JSON。电脑显示 **Tablet connected** 后，在平板或电脑点一次 **Sync now**。电脑若同时连接另一台 Windows 设备，可在设备窗口点 **Sync tablet** 指定平板。
4. 两端各自离线编辑、保存；下次连回同一电脑热点并打开两端软件后会自动重连，按一次同步即可交换改动。附件中途断开可在连接恢复后重试。重启两端软件无需再次导入邀请。
5. 更换电脑或长期更改监听地址时，分别在电脑和平板忘记旧的平板配对，再用新地址生成并导入邀请。忘记平板不会解除原有 Windows 配对。

## 验收顺序

| 项目 | 操作 | 通过标准 |
| --- | --- | --- |
| 离线写作 | 新建中文 Note、Book 和页面，输入、撤销、切标签、保存，退出后重开 | 标题、正文、结构完整；中文输入法没有丢字 |
| 附件 | 插入图片和普通附件，修改引用文字，展开 Library/assets，Preview，再重开 | 显示名跟随修改；图片/链接内容完整，附件在 assets 下 |
| 删除文件 | 点文件行垃圾桶；有引用时跳转移除引用，无引用时确认删除，再重开 | 使用中的文件受保护；已删除文件/批注不再列出；正文与其他文件保留 |
| PDF | 导入有文字层的 PDF，调整窗口宽度，选字、高亮、批注、导出 Note | 选区对齐；页码和摘录正确；原 PDF 不被修改 |
| EPUB | 导入章节、图片及中文内容，切章、选字、批注 | 排版可读、选字正确；批注列表与章节跳转可用 |
| 连续翻译 | 选 PDF 上一页末句，勾选 Continuous translation (Z)，选下一页首句，点击翻译 | 源文框包含两句，只有主动点击时发送一次请求 |
| 双向同步 | 电脑新增含图 Note/文档，平板接收，再在平板改正文和批注 | 电脑收到修改，图片/文档能打开，批注对应正确原文 |
| 冲突与断线 | 两边离线分别改同一篇 Note，再连接同步；传附件时断网并重试 | 两种正文都有保留；未完成附件不会使已保存内容丢失 |
| 生命周期 | 保存后切后台、锁屏、重启应用、断开网络 | 本地资料仍能打开；连接失败有提示，恢复后可重试 |

实际翻译验收由用户配置自己的服务后主动触发。本轮测试只使用模拟翻译，没有读取现有模型密钥、调用真实 API 或产生模型费用。

## 已知限制和后续门槛

- **已签名安装并完成基础启动检查**；用户已确认实体键盘中文输入与保存正常；用户已确认 EPUB 正常；同一报错 PDF 的渲染、目录分组和删除引用保护已真机检查。长按选词、标记、删除、重开及工作目录原件清理已在合成样本上做过真机检查。用户自己的 EPUB 排版、微信保存入口、翻译服务及个人资料库规模下的首次同步仍需分别体验。SDK 对部分兼容 API 的弃用提示及模块版本警告不影响此次编译，后续仍需结合实际设备检查。
- PDF 目前逐页阅读；图片扫描件不带 OCR。EPUB 采用简化样式，不加载出版物脚本、外网资源、内嵌音视频或自定义字体；支持段内高亮、下划线、评论与章节跳转。
- 编辑器只提供基本 Markdown 输入与预览；桌面完整工具栏、拖动排序、阅读位置恢复等未全部移植。当前是验证闭环，不是正式桌面功能对等版本。
- 预览中的资源/章节链接暂不执行；批注导出的返回链接格式保留，但平板端点击跳回原文尚待接入，电脑可按现有格式识别。
- 翻译仅验证兼容 chat/completions 的文字接口，不含所有服务商专有参数、持久密钥存储、缓存和取消。密钥退出后重新输入。
- 同步不包含聊天、模型设置、发布配置文件或阅读位置；Book/批注等非 Note 同记录双改仍使用现有“报告冲突后停止”策略。跨端同步并非跨设备原子事务，中断后需要重试。
- 单个附件上限 100 MB。发送到原生接口前分块；真机断点重试已覆盖 12 MiB 的附件。文件历史和废弃 blob 暂不自动清理。大资料库性能及原生存储配额尚未实测。

## 验证记录

### 0.1.5 目录与写作删除

交付包 `acceptance/harmony/LanCarbon-Harmony-validation-0.1.5.hap`，8,938,622 字节，SHA-256 为 `DCB54330D00315C550DE5D20118EE4F0651EB9101D0926425835B7E82B28003C`。签名包内 Web 文件与生产构建逐个核对；全量离线测试 739 项、Edge 平板界面测试 10 项通过。界面验收包含层级新建、折叠、移动分支、移回顶层、自身和子页不能选作移动目标、取消与确认删除、重开及附件保留。

MatePad 使用隔离工作目录和 Windows 同步模块在真实热点上验收。平板创建两个 Section 和两层 Child Page，将整个分支移至另一章；电脑核对父子关系后修改该页正文并传回平板。平板删除分支、整书及独立 Note 后，电脑确认所删记录消失、附件字节完整。重启平板验收实例后复核删除结果和附件。随后覆盖安装正式验收包，设备报告 0.1.5 / 6，原公开工作区索引的 SHA-256 与测试前一致，已配对的电脑重新连通。Windows 日常安装版本为 2.5.6。

### 0.1.4 热点同步记录

0.1.4 在实际电脑热点上使用独立的平板与 Windows 测试工作区，两端保持原有个人资料。平板发送带图 Note、含三级页面的 Book、PDF 及其批注，电脑修改书页后平板收到改动。Windows 打包程序通过 Devices 保存邀请，平板导入并发起同步。在 12 MiB 附件收到部分分块时停止电脑测试进程，确认未提交的笔记未写入；重新开启程序并点击 Sync tablet，文件 SHA-256 匹配且未新增重复笔记。通过两端正常同步按钮回传正文，再重启两端应用，重新连接并交换新的修改。USB 用于安装、重启与观察，资料走 Wi-Fi。

0.1.4 的签名 HAP 为 8,930,433 字节，SHA-256 为 `0EA6836DC7405E454E3D4896E62E355C3120464EBC619723EFC128B65B38F86A`。包内 265 个 Web 文件与生产构建逐个比对一致。USB 覆盖安装后，包管理器报告 0.1.4 / 5，原授权工作目录可用。Windows 安装包为 `release/LanCarbon-2.5.6-x64-Setup.exe`，234,416,546 字节，SHA-256 为 `F254789058E5EF00962F92817192BC406A2732E3879114DBFFA3305F7C07071E`。两端构建、739 项离线回归及 9 项平板界面测试通过。在原目录从 Windows 2.5.5 升级到 2.5.6 后，已安装的 app.asar 与打包目录相同，原虚拟机配对文件指纹相同。用已安装程序启动两个独立的 Windows 工作区，桌面界面的双向同步及重启恢复测试通过。本地回滚包保留 2.5.6、2.5.5、2.5.4。个人资料首次配对和实际翻译由用户验收。

### 0.1.3 验证记录

0.1.3 签名验收包为 8,913,154 字节，SHA-256 为 `22B13222808F70872FE42E288501EF0FA1632EF70BE17D469E58EECC63883219`。包中 265 个 Web 资源与本轮生产构建逐文件一致。类型检查通过，Vitest 全部 737 项通过，平板界面 9 项 Edge 端到端测试通过。

真机检查了长按 EPUB 文字添加高亮、跨章返回批注、取消/确认删除，以及在 PDF 里创建下划线、确认删除；两次重启重开均为零条批注。直接放入 Imports 的合成 PDF、EPUB 自动出现，测试结束通过 Library 垃圾桶删除。

0.1.3 完成目录迁移断点、外部文件原位索引、删除失败后重试、外部改写保护及离线导出的隔离回归。浏览器场景还覆盖两种格式的评论编辑、跨页面定位、删除取消与确认、重开后标记清除。

### 先前版本验证

- `npm run prepare:harmony`：TypeScript 前端检查、生产打包和 PDF 本地资源准备通过。生成物是 Web 资源，不是 HAP。
- `./scripts/build-harmony.ps1`：使用实际 DevEco SDK 完成 `assembleHap`，原生编译通过；重复运行脚本通过。已检查 HAP 包含 `ets/modules.abc` 与 `resources/rawfile/web/tablet.html`，包名正确，原生验证版版本为 `0.1.2`；Windows 版本仍为 `2.5.5`。使用用户生成并关联的 signingConfig 后，已输出签名 HAP，并由 HDC 安装成功。
- 真机基础检查：USB 安装、启动、Notes/Books/Library 首页显示、新建 Note、保存后强制停止并重开恢复记录通过；自动按键注入受当前输入法影响，不能将自动按键输出视为通过。2026-11-07 用户随后确认用实体键盘输入中文并保存正常；该结论来自用户真机验收。用户随后确认页面切换和图片显示正常；中文正文重开后的完整性、撤销、调整后的 Book 目录及其他附件操作仍待验收。
- 本轮 ReadMe、系统教程、Notes、附件管理与真实 TLS 同步协议回归：23 项通过；前端/主进程类型检查通过，原生编译和签名通过。真机覆盖安装后核对 versionName 为 `0.1.2`、versionCode 为 `3`。
- `npm run typecheck`：前端与 Electron 类型检查通过。
- `npx vitest run tests/tablet-sync.test.ts`：2 项通过。真实 TLS 证书验证、错误令牌拒绝、Windows 协议互通、Book/Note/文件/批注、冲突副本、模拟磁盘写入失败后重试及附件指纹一致性。本轮补充附件显示名传到 Windows、文件/批注删除传到 Windows 和再次同步不恢复已删除记录。
- `npx playwright test --config playwright.tablet.config.ts`：7 项 Windows Edge 隔离场景通过（目录场景首轮因测试选择器同时命中编辑器文字而失败，收窄至 Library 后重跑通过）；本轮新增页面和 Worker 缺失近期 Map API 时的 PDF 渲染/翻页/选字，以及附件分组、引用改名、引用保护、取消/确认删除、批注联删与重启/重新导入检查。此前新增既有不同书名/首页标题保留、首页改名联动、普通页面独立改名、多级缩进、跨 Book 标签定位/关闭及冷启动后正确归属检查。原有场景包含关闭重开浏览器后的存储、图片/MyST 预览、PDF 实际鼠标选区及缩放、批注保存、压缩 EPUB 安全读取、跨页选文和一次模拟翻译。不是鸿蒙 ArkWeb 测试。
- `npm run test:rag`：326 项离线回归通过；未改 Windows RAG 实现。
- `npm test` 全量首轮 729/730 通过，唯一失败是新教程段落未同时补齐英文；补齐中英文对应内容后，教程、ReadMe 和同步相关 17 项回归全部通过。

本机验收产物保存在 Git 已忽略的 `acceptance/harmony/`。0.1.3 当时未生成 Windows 安装包；仍按项目规范执行旧安装包清理，核对保留 2.5.5、2.5.4、2.5.3。

## 官方参考

- [设备参数](https://consumer.huawei.com/cn/tablets/matepad-edge/specs/)
- [DevEco Studio](https://developer.huawei.com/consumer/cn/deveco-studio/)
- [自动签名](https://developer.huawei.com/consumer/cn/doc/HarmonyOS-Guides/ide-signing-auto/)
- [HarmonyOS 5 及以上开发者选项与 USB 调试](https://consumer.huawei.com/cn/support/content/zh-cn16030363/)
- [ArkWeb 本地资源加载与跨域](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/web-page-loading/)
- [ArkWeb 文件选择](https://developer.huawei.com/consumer/en/doc/harmonyos-guides/web-file-upload/)
- [TLS Socket](https://developer.huawei.com/consumer/en/doc/harmonyos-references/js-apis-socket/)
