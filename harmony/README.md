# LanCarbon HarmonyOS validation

Target: Huawei MatePad Edge 14.2 with a physical keyboard. This is a separate prototype application (`cn.lancarbon.tabletvalidation`), not a replacement for the installed Windows app.

**Status (validation 0.1.4, 2026-11-07).** Windows 2.5.6 can pair directly with the MatePad from Devices. Import its private JSON invitation once on the tablet and select Sync now on either device. Both apps reconnected after restarting on the paired hotspot. Physical-device acceptance included Notes, nested Book pages, PDF annotations, images and retry of an interrupted 12 MiB attachment. The selected public workspace and offline Markdown exports remain available. Live translation with a personal provider is pending.

Run `npm run prepare:harmony` in the repository root, then `./scripts/build-harmony.ps1` in PowerShell. Hvigor rejects non-ASCII project paths: the script copies this source to `D:\Codex_Test\LanCarbon-Harmony-validation` and builds there with DevEco at `D:\Softwares\DevEco Studio`. Both paths can be overridden with script parameters; `-PrepareOnly` copies without building. Open that build copy in DevEco, configure the user's device signing, then Build / Run. The script preserves its existing root `build-profile.json5`, including local signing settings. Do not copy signing credentials back into the repository.

The frontend loads from a fixed HTTPS origin mapped only to packaged web assets, avoiding rawfile module/CSS CORS failures without disabling browser security. The authorized folder holds workspace metadata and Library files. IndexedDB holds the legacy workspace before migration and temporary incoming blobs until commit. AI Chat, RAG, OCR, Build and Publish are absent. Translation is an explicit native HTTPS request with an in-memory API key. Sync connects over authenticated TLS to the selected Windows address on port 45838, using a pinned invitation certificate and a device-local token. Windows and tablet peers use the same merge and file-transfer implementation.

完整中文安装、配对、验收步骤及限制：[鸿蒙验收说明](../docs/harmony-validation.md)。

The Books sidebar groups home/pages beneath each Book and preserves nested page indentation. Editing a home-page title renames both its Note and Book in one saved snapshot; ordinary page titles remain independent. Existing divergent titles are retained until an explicit home-title edit. Writing tabs locate the owning Book.

PDF uses the official PDF.js legacy build in both the page and Worker. Library separates Imports and assets, follows edited Markdown reference labels when naming attachments, and offers deletion with reference checks. Deleting a document also removes its annotations; shared immutable blobs are retained for now. Deletions propagate on the next successful sync.

Validation: seven isolated Edge scenarios (the new Library scenario passed after correcting an ambiguous test locator), 23 related regression checks, frontend/main-process type checks and signed native compilation passed. Native validation checked the previously failing PDF and the protected deletion dialog without modifying user files. The final HAP web resources match the current build exactly. See the linked acceptance guide for remaining device checks.
