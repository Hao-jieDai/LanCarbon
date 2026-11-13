/** Keep source fonts first; substitute compatible local faces before a generic font. */
export function presentationFontStack(latin: string, eastAsian: string | undefined, resolved: string, generic: string): string {
  const fonts: string[] = [];
  const add = (name?: string) => { if (name && !name.startsWith("+") && !fonts.includes(name)) fonts.push(name); };
  add(latin);
  if (/^(times new roman|times|liberation serif|tinos)$/i.test(latin)) add("Tinos");
  add(eastAsian);
  if (/simsun|宋|sung|song|serif|ming/i.test(eastAsian ?? "")) add("Noto Serif SC Variable");
  add(resolved);
  return [...fonts.map(name => JSON.stringify(name)), generic].join(", ");
}

/** Canvas must not measure a paragraph against fallback fonts that change after painting. */
export async function preparePresentationFonts(documents: Array<Document | null>) {
  const text = documents.map(doc => Array.from(doc?.getElementsByTagNameNS("*", "t") ?? []).map(node => node.textContent ?? "").join("")).join("");
  const glyphs = [...new Set(text)].join("");
  if (!glyphs) return;
  await Promise.all(["normal 400", "normal 700", "italic 400", "italic 700"].flatMap(style => [
    document.fonts.load(`${style} 24px "Tinos"`, glyphs),
    document.fonts.load(`${style} 24px "Noto Serif SC Variable"`, glyphs)
  ]));
}
