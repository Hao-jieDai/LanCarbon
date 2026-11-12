const markupCompatibility = "http://schemas.openxmlformats.org/markup-compatibility/2006";
const drawing = "http://schemas.openxmlformats.org/drawingml/2006/main";

export function directChild(parent: Element | null, name: string) {
  return parent && Array.from(parent.children).find(child => child.localName === name);
}

// Static readers can render the DrawingML fallback PowerPoint stores for newer
// objects (including Office Math). Keep its position in the slide's paint order.
export function staticDrawing(doc: Document): Document {
  for (const alternate of Array.from(doc.getElementsByTagNameNS(markupCompatibility, "AlternateContent")).reverse()) {
    const fallback = directChild(alternate, "Fallback");
    if (fallback) alternate.replaceWith(...Array.from(fallback.children));
  }
  return doc;
}

const slideContext = new WeakMap<CanvasRenderingContext2D, { number: number; defaults?: Element }>();

export function prepareCanvas(ctx: CanvasRenderingContext2D, number: number, defaults?: Element) {
  slideContext.set(ctx, { number, defaults });
}

export function drawingText(ctx: CanvasRenderingContext2D, run: Element, cached: string) {
  return run.localName === "fld" && run.getAttribute("type")?.toLowerCase() === "slidenum"
    ? String(slideContext.get(ctx)?.number ?? cached) : cached;
}

export function paragraphProperties(ctx: CanvasRenderingContext2D, para: Element, list: Element | null) {
  const explicit = directChild(para, "pPr");
  const level = Number(explicit?.getAttribute("lvl") ?? 0) + 1;
  const defaults = slideContext.get(ctx)?.defaults;
  const inherited = [directChild(list, "lvl" + level + "pPr"), directChild(list, "defPPr"),
    directChild(defaults ?? null, "lvl" + level + "pPr"), directChild(defaults ?? null, "defPPr")];
  if (!inherited.some(Boolean)) return explicit;
  const merged = explicit?.cloneNode(true) as Element ?? para.ownerDocument.createElementNS(drawing, "pPr");
  for (const source of inherited) {
    if (!source) continue;
    for (const attr of source.attributes) {
      if (!merged.hasAttribute(attr.name)) merged.setAttribute(attr.name, attr.value);
    }
    for (const name of ["lnSpc", "spcBef", "spcAft", "defRPr"]) {
      const child = directChild(source, name);
      if (child && !directChild(merged, name)) merged.appendChild(child.cloneNode(true));
    }
  }
  return merged;
}

export function tableTextProperties(body: Element): Element | null | undefined {
  const props = directChild(body, "bodyPr");
  if (body.parentElement?.localName !== "tc") return props;
  const cell = directChild(body.parentElement, "tcPr");
  if (!cell) return props;
  const merged = props?.cloneNode(true) as Element ?? body.ownerDocument.createElementNS(drawing, "bodyPr");
  for (const [from, to] of [["marL", "lIns"], ["marR", "rIns"], ["marT", "tIns"], ["marB", "bIns"], ["anchor", "anchor"]]) {
    if (cell.hasAttribute(from)) merged.setAttribute(to, cell.getAttribute(from)!);
  }
  return merged;
}

interface TextRun {
  text: string;
  fontInfo: { fontStr: string; szPx: number };
}

// Each item is a legal break opportunity. Preserve actual spaces and keep
// closing punctuation with the preceding character in East Asian text.
const breakTokens = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}][、。，．！？：；）】》」』”’] *|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]|[ \t]+|[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul} \t]+/gu;

export function wrapDrawingLine<T extends TextRun>(ctx: CanvasRenderingContext2D, runs: T[], width: number) {
  const lines: { runs: T[]; maxSzPx: number }[] = [];
  let line: T[] = [];
  let used = 0;
  let size = 0;
  for (const run of runs) {
    ctx.font = run.fontInfo.fontStr;
    for (const text of run.text.match(breakTokens) ?? []) {
      const advance = ctx.measureText(text).width;
      if (line.length && used + advance > width && !/^[ \t]+$/.test(text)) {
        lines.push({ runs: line, maxSzPx: size });
        line = [];
        used = 0;
        size = 0;
      }
      line.push({ ...run, text });
      used += advance;
      size = Math.max(size, run.fontInfo.szPx);
    }
  }
  if (line.length) lines.push({ runs: line, maxSzPx: size });
  return lines;
}
