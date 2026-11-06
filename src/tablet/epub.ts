import DOMPurify from "dompurify";
const MiB = 1024 * 1024;
function safePath(name: string) { if (!name || name.length > 1000 || /[\\\x00-\x1f:]/.test(name) || name.startsWith("/") || name.split("/").some(p => !p || p === ".." || p === ".")) throw Error("Invalid EPUB path"); return name; }
function resolve(base: string, href: string): string | undefined {
  try {
    if (/^[a-z][a-z\d+.-]*:|^\/\//i.test(href)) return;
    const url = new URL(href, "https://epub.local/" + base);
    if (url.origin !== "https://epub.local") return;
    return safePath(decodeURIComponent(url.pathname.slice(1)));
  } catch { return; }
}
function crc32(bytes: Uint8Array) { let crc = 0xffffffff; for (const byte of bytes) { crc ^= byte; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0); } return (crc ^ 0xffffffff) >>> 0; }
interface Item { offset: number; size: number; compressed: number; method: number; crc: number }
export class TabletEpub {
  private items = new Map<string, Item>();
  chapters: { file: string; title: string }[] = [];
  private urls: string[] = [];
  constructor(private bytes: Uint8Array) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); let end = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50 && i + 22 + v.getUint16(i + 20, true) === bytes.length) { end = i; break; }
    if (end < 0 || v.getUint16(end + 4, true) || v.getUint16(end + 6, true)) throw Error("Unsupported EPUB archive");
    const count = v.getUint16(end + 10, true); let cursor = v.getUint32(end + 16, true), expanded = 0;
    if (count > 10000 || cursor + v.getUint32(end + 12, true) !== end) throw Error("EPUB limit exceeded");
    for (let i = 0; i < count; i++) {
      if (cursor + 46 > end || v.getUint32(cursor, true) !== 0x02014b50) throw Error("Damaged EPUB directory");
      const flags = v.getUint16(cursor + 8, true), method = v.getUint16(cursor + 10, true), compressed = v.getUint32(cursor + 20, true), size = v.getUint32(cursor + 24, true), length = v.getUint16(cursor + 28, true), offset = v.getUint32(cursor + 42, true);
      const next = cursor + 46 + length + v.getUint16(cursor + 30, true) + v.getUint16(cursor + 32, true);
      if (next > end || flags & 1 || ![0, 8].includes(method) || size > 32 * MiB || compressed > bytes.length || offset + 30 > cursor) throw Error("Encrypted, damaged or oversized EPUB");
      const name = new TextDecoder().decode(bytes.subarray(cursor + 46, cursor + 46 + length)); safePath(name.replace(/\/$/, "")); expanded += size;
      if (expanded > 256 * MiB || this.items.has(name)) throw Error("EPUB contents exceed limits");
      if (!name.endsWith("/")) this.items.set(name, { offset, size, compressed, method, crc: v.getUint32(cursor + 16, true) });
      cursor = next;
    }
    if (cursor !== end) throw Error("Invalid EPUB directory length");
  }
  private async read(name: string): Promise<Uint8Array> {
    const item = this.items.get(name); if (!item) throw Error("Missing EPUB resource");
    const v = new DataView(this.bytes.buffer, this.bytes.byteOffset, this.bytes.byteLength), { offset, size, compressed, method } = item;
    if (v.getUint32(offset, true) !== 0x04034b50) throw Error("Invalid EPUB resource");
    const start = offset + 30 + v.getUint16(offset + 26, true) + v.getUint16(offset + 28, true);
    if (start + compressed > this.bytes.length) throw Error("Incomplete EPUB resource");
    let value: Uint8Array;
    const raw = this.bytes.slice(start, start + compressed);
    if (method === 0) value = raw;
    else {
      const stream = new Blob([raw.buffer]).stream().pipeThrough(new DecompressionStream("deflate-raw")), reader = stream.getReader(), chunks: Uint8Array[] = []; let total = 0;
      for (;;) { const chunk = await reader.read(); if (chunk.done) break; total += chunk.value.length; if (total > size || total > 32 * MiB) { await reader.cancel(); throw Error("EPUB decompression limit exceeded"); } chunks.push(chunk.value); }
      value = new Uint8Array(total); let pos = 0; for (const chunk of chunks) { value.set(chunk, pos); pos += chunk.length; }
    }
    if (value.length !== size || crc32(value) !== item.crc) throw Error("EPUB checksum mismatch"); return value;
  }
  private async xml(name: string) { const text = new TextDecoder().decode(await this.read(name)); if (/<!ENTITY/i.test(text)) throw Error("Unsupported XML entity"); const doc = new DOMParser().parseFromString(text, "application/xml"); if (doc.querySelector("parsererror")) throw Error("Invalid EPUB XML"); return doc; }
  async open() {
    const container = await this.xml("META-INF/container.xml"), root = container.querySelector("rootfile")?.getAttribute("full-path"); if (!root) throw Error("Missing EPUB package");
    const opf = await this.xml(safePath(root));
    const manifest = new Map([...opf.querySelectorAll("manifest > item")].map(item => [item.getAttribute("id"), item.getAttribute("href")]));
    this.chapters = [...opf.querySelectorAll("spine > itemref")].flatMap((item, i) => { const href = manifest.get(item.getAttribute("idref")), file = href && resolve(root, href); return file ? [{ file, title: `Chapter ${i + 1}` }] : []; });
    if (!this.chapters.length) throw Error("EPUB has no readable chapters"); return this;
  }
  async chapter(index: number) {
    this.revoke(); const entry = this.chapters[index]; if (!entry) throw Error("Invalid chapter");
    const source = await this.xml(entry.file), html = source.querySelector("body")?.innerHTML ?? "";
    const clean = DOMPurify.sanitize(html, { FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "form", "input", "svg", "math", "link", "video", "audio"], FORBID_ATTR: ["style", "srcset"] });
    const doc = new DOMParser().parseFromString(clean, "text/html");
    for (const image of doc.querySelectorAll("img")) {
      const file = resolve(entry.file, image.getAttribute("src") ?? ""); image.removeAttribute("src");
      if (file && /\.(png|jpe?g|gif|webp)$/i.test(file) && this.items.has(file)) { const ext = file.split(".").pop()!.toLowerCase(), mime = ext === "jpg" ? "jpeg" : ext; const bytes = await this.read(file); const url = URL.createObjectURL(new Blob([bytes.slice().buffer], { type: "image/" + mime })); this.urls.push(url); image.src = url; }
    }
    for (const link of doc.querySelectorAll("a")) { const href = link.getAttribute("href") ?? ""; if (!href.startsWith("#")) link.removeAttribute("href"); }
    entry.title = doc.querySelector("h1,h2,h3")?.textContent?.trim().slice(0, 100) || entry.title;
    return doc.body.innerHTML;
  }
  revoke() { this.urls.forEach(URL.revokeObjectURL); this.urls = []; }
}
