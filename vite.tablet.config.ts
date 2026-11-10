import { offlinePresentation } from "./scripts/offline-presentation";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
export default defineConfig({
  base: "./", plugins: [react(), offlinePresentation()], publicDir: false,
  resolve: { alias: { "markdown-it/lib/common/utils.js": fileURLToPath(new URL("./src/vendor/markdownItUtils.ts", import.meta.url)) } },
  build: { outDir: "dist-tablet", rollupOptions: { input: "tablet.html" } }
});
