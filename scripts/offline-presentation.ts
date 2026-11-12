import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

// These integration points are for the pinned version in package-lock.json.
// Fail the build if an upstream update changes any of the targeted code.
function replace(source: string, from: string | RegExp, to: string) {
  if (!(typeof from === "string" ? source.includes(from) : from.test(source))) {
    throw Error("Review the PPTX renderer integration: " + String(from).slice(0, 90));
  }
  return source.replace(from, () => to);
}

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
      if (source === "lancarbon:presentation-layout") {
        return fileURLToPath(new URL("../src/shared/presentationLayout.ts", import.meta.url));
      }
      if (source === "./zip.js" && importer?.replaceAll("\\", "/").endsWith("/pptx-browser/src/index.js")) {
        return fileURLToPath(new URL("../src/shared/presentationArchive.ts", import.meta.url));
      }
    },
    transform(code, id) {
      const file = id.replaceAll("\\", "/");
      if (file.endsWith("/pptx-browser/src/utils.js")) {
        return 'import { staticDrawing } from "lancarbon:presentation-layout";\n' +
          replace(code, "return new DOMParser().parseFromString(str, 'application/xml');",
            "return staticDrawing(new DOMParser().parseFromString(str, 'application/xml'));");
      }
      if (file.endsWith("/pptx-browser/src/fonts.js")) {
        // Canvas chooses glyphs from the original Latin and East Asian fonts before system fallbacks.
        return replace(code, 'const fontStr = `${style}${weight} ${szPx}px "${family}", ${generic}`;',
          `const ea = [rPr, paraDefRPr, lstDefRPr].map(el => g1(el, 'ea')?.getAttribute('typeface')).find(Boolean);
           const stack = [rawFamily, ea, family].filter(name => name && !name.startsWith('+')).map(name => JSON.stringify(name));
           const fontStr = style + weight + ' ' + szPx + 'px ' + [...new Set(stack), generic].join(', ');`);
      }
      if (file.endsWith("/pptx-browser/src/render.js")) {
        let result = replace(code, "ctx.fillStyle = c ? colorToCss(c) : '#000000';", "ctx.fillStyle = c || '#000000';");
        result = replace(result, "parseBullet(pPr, defRPr, themeColors, themeData) : null",
          "parseBullet(pPr, g1(pPr, 'defRPr'), themeColors, themeData) : null");
        result = replace(result, "const el = g1(spPr, fn);", "const el = directChild(spPr, fn);");
        result = replace(result, ".map(n=>g1(tcPr,n))", ".map(n=>directChild(tcPr,n))");
        result = replace(result, "const bodyPr = g1(txBody, 'bodyPr');", "const bodyPr = tableTextProperties(txBody);");
        result = replace(result, "const pPr = g1(para, 'pPr');\n    const algn",
          "const pPr = paragraphProperties(ctx, para, lstStyle);\n    const algn");
        result = replace(result, "let text = tEl ? tEl.textContent : '';",
          "const text = drawingText(ctx, runEl, tEl?.textContent ?? '');");
        result = replace(result, /      if \(doWrap\) \{\s*\/\/ Need to wrap this run[\s\S]*?\n    const lnSpcPx/,
          `      currentLine.push({ text, rPr, fontInfo, color, underline, strikethrough, baseline });
    }
    if (currentLine.length) paraLines.push({ runs: currentLine, maxSzPx });
    if (doWrap) paraLines = paraLines.flatMap(line => line.runs.length ?
      wrapDrawingLine(ctx, line.runs, tw - marL - attrInt(pPr, 'marR', 0) * scale) : [line]);
    const lnSpcPx`);
        result = replace(result, "const fontMatch = ctx.font.match(/(d+(?:.d+)?)px/);",
          "const fontMatch = ctx.font.match(/(\\d+(?:\\.\\d+)?)px/);");
        // Percentage spacing is relative to the single-spaced glyph line, including leading.
        result = replace(result, "const lnSpcPx = lnSpc ? computeLineHeight(lnSpc, paraDefSz * 127 * scale * fontScaleAttr, scale) : null;",
          "for (const line of paraLines) line.height = computeLineHeight(lnSpc, line.maxSzPx, scale) * (g1(lnSpc, 'spcPct') ? 1.2 : 1);\n    const lnSpcPx = null;");
        result = replace(result, "for (const line of paraLines) {\n      totalHeight += spaceBefore + (lnSpcPx || line.maxSzPx * 1.2) + spaceAfter;\n    }",
          "totalHeight += spaceBefore + paraLines.reduce((sum, line) => sum + line.height, 0) + spaceAfter;");
        result = replace(result, "const lineH = lnSpcPx || maxSzPx * 1.2;", "const lineH = lineObj.height;");
        result = replace(result, "const baseline = curY + maxSzPx * 0.85;",
          "const baseline = curY + maxSzPx * 0.95 + Math.max(0, lineH - maxSzPx * 1.2);");
        result = replace(result, "drawBullet(ctx, bullet, bulletX, baseline, autoNumCounters);",
          "if (runs.length) { ctx.fillStyle = runs[0].color || '#000'; ctx.font = runs[0].fontInfo.fontStr; }\n        drawBullet(ctx, bullet, bulletX, baseline, autoNumCounters);");
        return 'import { directChild, drawingText, paragraphProperties, tableTextProperties, wrapDrawingLine } from "lancarbon:presentation-layout";\n' + result;
      }
      if (!file.endsWith("/pptx-browser/src/index.js")) return;
      const onlineFonts = "await loadGoogleFontsFor(usedFonts, this.themeData);";
      if (!code.includes(onlineFonts)) this.error("Review the updated PPTX renderer's font loading before building.");
      let result = replace(code, "const usedFonts = collectUsedFonts([slideDoc, layoutDoc, this.masterDoc]);", "");
      result = replace(result, onlineFonts, "");
      result = replace(result, "const sldSz = g1(presDoc, 'sldSz');",
        "this.firstSlideNum = attrInt(presDoc.documentElement, 'firstSlideNum', 1);\n    this.textDefaults = g1(presDoc, 'defaultTextStyle');\n    const sldSz = g1(presDoc, 'sldSz');");
      result = replace(result, "const ctx = canvas.getContext('2d');",
        "const ctx = canvas.getContext('2d');\n    prepareCanvas(ctx, this.firstSlideNum + slideIndex, this.textDefaults);");
      return 'import { prepareCanvas } from "lancarbon:presentation-layout";\n' + result;
    }
  };
}
