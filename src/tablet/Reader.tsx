import { useEffect, useRef, useState } from "react";
// ArkWeb may lack recent JS built-ins. Both realms need PDF.js's compatibility build.
import { getDocument, GlobalWorkerOptions, TextLayer, type PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import "pdfjs-dist/web/pdf_viewer.css";
import { TabletEpub } from "./epub";
import type { AnnotationAnchor, ReadingAnnotation } from "../shared/annotations";
import { annotationColors } from "../shared/annotations";
GlobalWorkerOptions.workerSrc = workerUrl;
export interface ReaderSelection { text: string; anchor: AnnotationAnchor }
export function TabletReader({ bytes, format, annotations, onSelection, jump }: { bytes: Uint8Array; format: "pdf" | "epub"; annotations: ReadingAnnotation[]; onSelection(selection: ReaderSelection): void; jump?: ReadingAnnotation }) {
  const host = useRef<HTMLDivElement>(null), page = useRef<HTMLDivElement>(null), html = useRef<HTMLDivElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy>(), [epub, setEpub] = useState<TabletEpub>(), [index, setIndex] = useState(0), [count, setCount] = useState(0), [error, setError] = useState(""), [htmlText, setHtmlText] = useState(""), [width, setWidth] = useState(800), [ready, setReady] = useState(false);
  useEffect(() => { const observer = new ResizeObserver(([e]) => setWidth(Math.max(200, e.contentRect.width - 40))); observer.observe(host.current!); return () => observer.disconnect(); }, []);
  useEffect(() => {
    let live = true, task: ReturnType<typeof getDocument> | undefined, book: TabletEpub | undefined;
    setPdf(undefined); setEpub(undefined); setIndex(0); setCount(0); setError("");
    void (async () => {
      if (format === "pdf") { task = getDocument({ data: bytes.slice(), cMapUrl: "./pdfjs/cmaps/", cMapPacked: true, standardFontDataUrl: "./pdfjs/standard_fonts/", wasmUrl: "./pdfjs/wasm/" }); const doc = await task.promise; if (live) { setPdf(doc); setCount(doc.numPages); } }
      else { book = await new TabletEpub(bytes).open(); if (live) { setEpub(book); setCount(book.chapters.length); } }
    })().catch(e => { if (live) setError(String(e)); });
    return () => { live = false; void task?.destroy(); book?.revoke(); };
  }, [bytes, format]);
  useEffect(() => { if (!jump) return; setIndex(jump.anchor.kind === "pdf" ? jump.anchor.rects[0].page - 1 : jump.anchor.chapterIndex); }, [jump]);
  useEffect(() => {
    if (!pdf || !page.current) return;
    let live = true, render: ReturnType<Awaited<ReturnType<PDFDocumentProxy["getPage"]>>["render"]> | undefined, text: TextLayer | undefined;
    const container = page.current; setReady(false); container.replaceChildren();
    void (async () => {
      const p = await pdf.getPage(index + 1); if (!live) return;
      const scale = Math.min(2, width / p.getViewport({ scale: 1 }).width), viewport = p.getViewport({ scale }), ratio = Math.min(devicePixelRatio, 2);
      container.style.width = viewport.width + "px"; container.style.height = viewport.height + "px"; container.style.setProperty("--scale-factor", String(scale)); container.style.setProperty("--total-scale-factor", String(scale));
      const canvas = document.createElement("canvas"), layer = document.createElement("div"); layer.className = "textLayer";
      canvas.width = Math.ceil(viewport.width * ratio); canvas.height = Math.ceil(viewport.height * ratio); canvas.style.width = viewport.width + "px"; canvas.style.height = viewport.height + "px"; container.append(canvas, layer);
      render = p.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport, transform: [ratio, 0, 0, ratio, 0, 0] }); await render.promise; if (!live) return;
      text = new TextLayer({ textContentSource: await p.getTextContent(), container: layer, viewport }); await text.render(); if (live) setReady(true);
    })().catch(e => { if (live) setError(String(e)); });
    return () => { live = false; render?.cancel(); text?.cancel(); };
  }, [pdf, index, width]);
  useEffect(() => { if (!epub) return; let live = true; setReady(false); void epub.chapter(index).then(value => { if (live) { setHtmlText(value); setReady(true); } }).catch(e => { if (live) setError(String(e)); }); return () => { live = false; }; }, [epub, index]);
  // Draw PDF marks outside the selectable text layer; positions are normalized to the page.
  useEffect(() => {
    const container = page.current; if (!container || !ready || !pdf) return;
    container.querySelectorAll(".tablet-mark").forEach(n => n.remove());
    for (const a of annotations) if (a.anchor.kind === "pdf") for (const rect of a.anchor.rects.filter(r => r.page === index + 1)) {
      const mark = document.createElement("span"); mark.className = "tablet-mark"; mark.title = a.comment || a.quote;
      Object.assign(mark.style, { left: rect.x * 100 + "%", top: rect.y * 100 + "%", width: rect.width * 100 + "%", height: rect.height * 100 + "%", background: a.kind === "underline" ? "transparent" : annotationColors[a.color], borderBottom: a.kind === "underline" ? "2px solid " + annotationColors[a.color] : "none" }); container.append(mark);
    }
  }, [annotations, ready, index, pdf]);
  const select = () => {
    const selection = window.getSelection(); if (!ready || !selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0), text = selection.toString(); if (!text.trim() || text.length > 20000) return;
    if (pdf && page.current?.contains(range.commonAncestorContainer)) {
      const bounds = page.current.getBoundingClientRect();
      const rects = [...range.getClientRects()].filter(r => r.width > 0 && r.height > 0).map(r => ({ page: index + 1, x: Math.max(0, (r.left - bounds.left) / bounds.width), y: Math.max(0, (r.top - bounds.top) / bounds.height), width: Math.min(r.width / bounds.width, 1), height: Math.min(r.height / bounds.height, 1) })).filter(r => r.x + r.width <= 1.001 && r.y + r.height <= 1.001);
      if (rects.length) onSelection({ text, anchor: { kind: "pdf", rects } });
    } else if (epub && html.current?.contains(range.commonAncestorContainer)) {
      const before = document.createRange(); before.selectNodeContents(html.current); before.setEnd(range.startContainer, range.startOffset);
      const start = before.toString().length, full = html.current.textContent ?? "";
      onSelection({ text, anchor: { kind: "epub", chapter: epub.chapters[index].file, chapterIndex: index, chapterTitle: epub.chapters[index].title, start, end: start + text.length, prefix: full.slice(Math.max(0, start - 60), start), suffix: full.slice(start + text.length, start + text.length + 60) } });
    }
  };
  return <div className="tablet-reader" ref={host}><div className="reader-nav"><button disabled={index <= 0} onClick={() => setIndex(n => n - 1)}>上一页</button><span>{index + 1} / {count || "…"}</span><button disabled={index + 1 >= count} onClick={() => setIndex(n => n + 1)}>下一页</button>{epub && <span>{epub.chapters[index]?.title}</span>}</div>{error && <p role="alert">{error}</p>}<div className="reader-scroll" onMouseUp={select} onTouchEnd={select} onKeyUp={select}>{format === "pdf" ? <div className="tablet-pdf-page" ref={page}/> : <article className="tablet-epub" ref={html} dangerouslySetInnerHTML={{ __html: htmlText }}/>}</div></div>;
}
