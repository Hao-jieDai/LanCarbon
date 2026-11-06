# LanCarbon HarmonyOS validation

Target: Huawei MatePad Edge 14.2 with a physical keyboard. This is a separate prototype application (`cn.lancarbon.tabletvalidation`), not a replacement for the installed Windows app.

**Status: frontend and protocol tests passed on Windows; ArkTS compilation, HAP signing, ArkWeb and device installation are not yet verified. No installable HAP is currently provided.**

Run `npm run prepare:harmony` in the repository root, then open this directory in DevEco Studio. Configure the installed HarmonyOS SDK and the user's device signing, build and resolve native toolchain findings before installing through Run. Do not commit signing credentials written by the IDE.

The frontend keeps Notes, Books, attachments and reading metadata in local IndexedDB. AI Chat, RAG, OCR, Build and Publish are absent. Translation is an explicit native HTTPS request with an in-memory API key. Sync uses a temporary authenticated TLS adapter to the existing Windows sync protocol; it never directly opens the desktop workspace.

完整中文安装、配对、验收步骤及限制：[鸿蒙验收说明](../docs/harmony-validation.md)。
