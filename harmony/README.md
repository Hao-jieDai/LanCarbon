# LanCarbon HarmonyOS validation

Target: Huawei MatePad Edge 14.2 with a physical keyboard. This is a separate prototype application (`cn.lancarbon.tabletvalidation`), not a replacement for the installed Windows app.

**Status (2026-11-07, validation 0.1.1): frontend and protocol tests passed on Windows; native ArkTS compilation passed with DevEco Studio 26.0 / SDK 26.0.0.105. A device-signed HAP was installed over USB and basic ArkWeb startup / saved-record restoration passed. On 2026-11-07 the user confirmed that Chinese input and saving work with the physical keyboard. The user also confirmed page switching and image display. Full-text restoration, the revised Book navigation, other attachment operations, reading, translation and sync still require device acceptance.**

Run `npm run prepare:harmony` in the repository root, then `./scripts/build-harmony.ps1` in PowerShell. Hvigor rejects non-ASCII project paths: the script copies this source to `D:\Codex_Test\LanCarbon-Harmony-validation` and builds there with DevEco at `D:\Softwares\DevEco Studio`. Both paths can be overridden with script parameters; `-PrepareOnly` copies without building. Open that build copy in DevEco, configure the user's device signing, then Build / Run. The script preserves its existing root `build-profile.json5`, including local signing settings. Do not copy signing credentials back into the repository.

The frontend loads from a fixed HTTPS origin mapped only to packaged web assets, avoiding rawfile module/CSS CORS failures without disabling browser security. It keeps Notes, Books, attachments and reading metadata in local IndexedDB. AI Chat, RAG, OCR, Build and Publish are absent. Translation is an explicit native HTTPS request with an in-memory API key. Sync uses a temporary authenticated TLS adapter to the existing Windows sync protocol; it never directly opens the desktop workspace.

完整中文安装、配对、验收步骤及限制：[鸿蒙验收说明](../docs/harmony-validation.md)。

The Books sidebar groups home/pages beneath each Book and preserves nested page indentation. Editing a home-page title renames both its Note and Book in one saved snapshot; ordinary page titles remain independent. Existing divergent titles are retained until an explicit home-title edit. Writing tabs locate the owning Book.

Validation: five isolated Edge end-to-end scenarios, 21 related regression checks, frontend/main-process type checks and signed native compilation passed. The update was installed over USB with application data retained; the existing test Note and Book pages remain visible and the hierarchy renders on MatePad Edge.
