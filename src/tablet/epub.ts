import DOMPurify from "dompurify";
import { DocumentArchive, safePath } from "../shared/documentArchive";
function resolve(base: string, href: string): string | undefined {
  try {
    if (/^[a-z][a-z\d+.-]*:|^\/\//i.test(href)) return;
    const url = new URL(href, "https://epub.local/" + base);
    if (url.origin !== "https://epub.local") return;
    return safePath(decodeURIComponent(url.pathname.slice(1)));
  } catch { return; }
}
export class TabletEpub extends DocumentArchive {
  chapters: { file: string; title: string }[] = [];
  private urls: string[] = [];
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
