# LanCarbon HarmonyOS validation

Target: Huawei MatePad Edge 14.2 with a physical keyboard. This is a separate prototype application (`cn.lancarbon.tabletvalidation`), not a replacement for the installed Windows app.

**Status (2026-11-07): frontend and protocol tests passed on Windows; native ArkTS compilation passed with DevEco Studio 26.0 / SDK 26.0.0.105. An unsigned HAP was generated. Signing, ArkWeb and device installation are not yet verified.**

Run `npm run prepare:harmony` in the repository root, then `./scripts/build-harmony.ps1` in PowerShell. Hvigor rejects non-ASCII project paths: the script copies this source to `D:\Codex_Test\LanCarbon-Harmony-validation` and builds there with DevEco at `D:\Softwares\DevEco Studio`. Both paths can be overridden with script parameters; `-PrepareOnly` copies without building. Open that build copy in DevEco, configure the user's device signing, then Build / Run. The script preserves its existing root `build-profile.json5`, including local signing settings. Do not copy signing credentials back into the repository.

The frontend keeps Notes, Books, attachments and reading metadata in local IndexedDB. AI Chat, RAG, OCR, Build and Publish are absent. Translation is an explicit native HTTPS request with an in-memory API key. Sync uses a temporary authenticated TLS adapter to the existing Windows sync protocol; it never directly opens the desktop workspace.

完整中文安装、配对、验收步骤及限制：[鸿蒙验收说明](../docs/harmony-validation.md)。
