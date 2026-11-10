import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

// Adapt the pinned browser renderer to use LanCarbon's bounded ZIP reader and local fonts.
export function offlinePresentation(): Plugin {
  return {
    name: "lancarbon-offline-presentations",
    enforce: "pre",
    config: () => ({ optimizeDeps: { exclude: ["pptx-browser"] } }),
    generateBundle() {
      for (const pkg of ["pptx-browser", "@fontsource-variable/noto-serif-sc"]) {
        this.emitFile({ type: "asset", fileName: "licenses/" + pkg.split("/").pop() + ".txt",
          source: readFileSync(new URL("../node_modules/" + pkg + "/LICENSE", import.meta.url), "utf8") });
      }
    },
    resolveId(source, importer) {
      if (source === "./zip.js" && importer?.replaceAll("\\", "/").endsWith("/pptx-browser/src/index.js")) {
        return fileURLToPath(new URL("../src/shared/presentationArchive.ts", import.meta.url));
      }
    },
    transform(code, id) {
      const file = id.replaceAll("\\\\", "/");
      if (file.endsWith("/pptx-browser/src/render.js")) {
        // Upstream passes an already formatted CSS color through RGB conversion and
        // reads a paragraph default in its temporal dead zone when bullets are present.
        const color = "ctx.fillStyle = c ? colorToCss(c) : '#000000';";
        const bullet = "parseBullet(pPr, defRPr, themeColors, themeData) : null";
        if (!code.includes(color) || !code.includes(bullet)) this.error("Review the PPTX text renderer integration.");
        return code.replace(color, "ctx.fillStyle = c || '#000000';")
          .replace(bullet, "parseBullet(pPr, g1(pPr, 'defRPr'), themeColors, themeData) : null");
      }
      if (!file.endsWith("/pptx-browser/src/index.js")) return;
      const onlineFonts = "await loadGoogleFontsFor(usedFonts, this.themeData);";
      if (!code.includes(onlineFonts)) this.error("Review the updated PPTX renderer's font loading before building.");
      return code.replace("const usedFonts = collectUsedFonts([slideDoc, layoutDoc, this.masterDoc]);", "").replace(onlineFonts, "");
    }
  };
}
