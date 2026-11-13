import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
// ArkWeb may lack recent JS built-ins. Both realms need PDF.js's compatibility build.
import { getDocument, GlobalWorkerOptions, TextLayer, type PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import "pdfjs-dist/web/pdf_viewer.css";
import { annotationGeometry, captureAnnotation } from "../annotation-geometry";
import { rememberScroll, type TabletResume } from "./resume";
import { TabletEpub } from "./epub";
import type { AnnotationAnchor, ReadingAnnotation } from "../shared/annotations";
import { annotationColors } from "../shared/annotations";
GlobalWorkerOptions.workerSrc = workerUrl;
export interface ReaderSelection { text: string; anchor: AnnotationAnchor }
export function TabletReader({ bytes, format, annotations, onSelection, resume, positionKey, onPageChange, jump, toolbar }: { bytes: Uint8Array; format: "pdf" | "epub"; annotations: ReadingAnnotation[]; onSelection(selection: ReaderSelection): void; resume: TabletResume; positionKey: string; onPageChange(): void; jump?: ReadingAnnotation; toolbar?: HTMLElement | null }) {
  const host = useRef<HTMLDivElement>(null), page = useRef<HTMLDivElement>(null), html = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy>(), [epub, setEpub] = useState<TabletEpub>(), [requestedIndex, setIndex] = useState(() => resume.position(positionKey).index), [count, setCount] = useState(0), [error, setError] = useState(""), [chapterPath, setChapterPath] = useState(""), [width, setWidth] = useState(800), [renderedIndex, setRenderedIndex] = useState<number>();
  const index = count ? Math.min(requestedIndex, count - 1) : requestedIndex;
  const ready = renderedIndex === index;
  useEffect(() => { const observer = new ResizeObserver(([e]) => setWidth(Math.max(200, e.contentRect.width - 40))); observer.observe(host.current!); return () => observer.disconnect(); }, []);
  useEffect(() => {
    let live = true, task: ReturnType<typeof getDocument> | undefined, book: TabletEpub | undefined;
    setPdf(undefined); setEpub(undefined); setCount(0); setError("");
    void (async () => {
      if (format === "pdf") { task = getDocument({ data: bytes.slice(), cMapUrl: "./pdfjs/cmaps/", cMapPacked: true, standardFontDataUrl: "./pdfjs/standard_fonts/", wasmUrl: "./pdfjs/wasm/" }); const doc = await task.promise; if (live) { setPdf(doc); setCount(doc.numPages); } }
      else { book = await new TabletEpub(bytes).open(); if (live) { setEpub(book); setCount(book.chapters.length); } }
    })().catch(e => { if (live) setError(String(e)); });
    return () => { live = false; void task?.destroy(); book?.revoke(); };
  }, [bytes, format]);
  function turn(target: number) {
    resume.update(positionKey, { index: target, fraction: 0 });
    setIndex(target);
  }
  useEffect(() => {
    if (!jump) return;
    const target = jump.anchor.kind === "pdf" ? jump.anchor.rects[0].page - 1 : jump.anchor.chapterIndex;
    if (target !== index) turn(target);
  }, [jump]);
  useLayoutEffect(() => {
    if (!ready || !scroller.current) return;
    const saved = resume.position(positionKey);
    if (saved.index !== index) resume.update(positionKey, { index, fraction: 0 });
    return rememberScroll(scroller.current, saved.fraction, fraction => resume.update(positionKey, { index, fraction }));
  }, [ready, index, resume, positionKey]);
  useEffect(() => {
    if (!pdf || !page.current) return;
    let live = true, render: ReturnType<Awaited<ReturnType<PDFDocumentProxy["getPage"]>>["render"]> | undefined, text: TextLayer | undefined;
    const container = page.current; setRenderedIndex(undefined); container.replaceChildren();
    void (async () => {
      const p = await pdf.getPage(index + 1); if (!live) return;
      const scale = Math.min(2, width / p.getViewport({ scale: 1 }).width), viewport = p.getViewport({ scale }), ratio = Math.min(devicePixelRatio, 2);
      container.style.width = viewport.width + "px"; container.style.height = viewport.height + "px"; container.style.setProperty("--scale-factor", String(scale)); container.style.setProperty("--total-scale-factor", String(scale));
      const canvas = document.createElement("canvas"), layer = document.createElement("div"); layer.className = "textLayer";
      canvas.width = Math.ceil(viewport.width * ratio); canvas.height = Math.ceil(viewport.height * ratio); canvas.style.width = viewport.width + "px"; canvas.style.height = viewport.height + "px"; container.append(canvas, layer);
      render = p.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport, transform: [ratio, 0, 0, ratio, 0, 0] }); await render.promise; if (!live) return;
      const textContentSource = await p.getTextContent(); if (!live) return;
      text = new TextLayer({ textContentSource, container: layer, viewport }); await text.render(); if (live) setRenderedIndex(index);
    })().catch(e => { if (live) setError(String(e)); });
    return () => { live = false; render?.cancel(); text?.cancel(); };
  }, [pdf, index, width]);
  const lastSelection = useRef(""), lastJump = useRef<ReadingAnnotation>(undefined);
  const reset = useRef(onPageChange); reset.current = onPageChange;
  useEffect(() => { lastSelection.current = ""; reset.current(); }, [bytes, index]);
  useEffect(() => {
    if (!epub) return;
    let live = true;
    setRenderedIndex(undefined); setChapterPath("");
    void epub.chapter(index).then(value => {
      if (live && html.current) {
        html.current.innerHTML = value;
        setChapterPath(epub.chapters[index].file); setRenderedIndex(index);
      }
    }).catch(e => { if (live) setError(String(e)); });
    return () => { live = false; };
  }, [epub, index]);
  useEffect(() => {
    const container = pdf ? page.current : html.current;
    if (!container || !host.current || !ready) return;
    const chapter = epub?.chapters[index];
    if (epub && chapter?.file !== chapterPath) return;
    const draw = () => {
      container.querySelectorAll(".tablet-mark").forEach(node => node.remove());
      for (const a of annotations) {
        const rects = a.anchor.kind === "pdf" && pdf
          ? a.anchor.rects.filter(r => r.page === index + 1).map(r => ({ x: r.x * container.clientWidth, y: r.y * container.clientHeight, width: r.width * container.clientWidth, height: r.height * container.clientHeight }))
          : chapter && a.anchor.kind === "epub" ? annotationGeometry(host.current!, a, { path: chapter.file, title: chapter.title, index }) : [];
        for (const rect of rects) {
          const mark = document.createElement("span");
          mark.className = "tablet-mark"; mark.dataset.annotation = a.id; mark.setAttribute("aria-hidden", "true");
          Object.assign(mark.style, { left: rect.x + "px", top: rect.y + "px", width: rect.width + "px", height: rect.height + "px",
            background: a.kind === "underline" ? "transparent" : annotationColors[a.color],
            borderBottom: a.kind === "underline" ? "2px solid " + annotationColors[a.color] : "" });
          container.append(mark);
        }
      }
    };
    draw();
    if (jump && jump !== lastJump.current) {
      const target = Array.from(container.querySelectorAll<HTMLElement>(".tablet-mark")).find(el => el.dataset.annotation === jump.id);
      if (target) { target.scrollIntoView({ block: "center" }); lastJump.current = jump; }
    }
    const observer = new ResizeObserver(draw); observer.observe(container); container.addEventListener("load", draw, true);
    return () => { observer.disconnect(); container.removeEventListener("load", draw, true); };
  }, [annotations, ready, index, pdf, epub, chapterPath, jump]);
  const emit = (value: ReaderSelection) => {
    const key = JSON.stringify(value.anchor);
    if (key !== lastSelection.current) { lastSelection.current = key; onSelection(value); }
  };
  const select = () => {
    const selection = window.getSelection(); if (!ready || !selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0), text = selection.toString(); if (!text.trim() || text.length > 20000) return;
    if (pdf && page.current?.contains(range.commonAncestorContainer)) {
      const bounds = page.current.getBoundingClientRect();
      const rects = [...range.getClientRects()].filter(r => r.width > 0 && r.height > 0).map(r => ({ page: index + 1, x: Math.max(0, (r.left - bounds.left) / bounds.width), y: Math.max(0, (r.top - bounds.top) / bounds.height), width: Math.min(r.width / bounds.width, 1), height: Math.min(r.height / bounds.height, 1) })).filter(r => r.x + r.width <= 1.001 && r.y + r.height <= 1.001);
      if (rects.length) emit({ text, anchor: { kind: "pdf", rects } });
    } else if (epub && html.current?.contains(range.commonAncestorContainer)) {
      const chapter = epub.chapters[index];
      const captured = captureAnnotation(host.current!, { path: chapter.file, index, title: chapter.title });
      if (captured) emit({ text: captured.quote, anchor: captured.anchor });
    }
  };
  const handleSelect = useRef(select); handleSelect.current = select;
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    let touch = false;
    const touchStarted = () => { touch = true; };
    const pointerStarted = (event: PointerEvent) => { touch = event.pointerType === "touch"; };
    const afterTouch = () => {
      if (!touch) return;
      clearTimeout(timeout); timeout = setTimeout(() => handleSelect.current(), 160);
    };
    const root = host.current!;
    root.addEventListener("pointerdown", pointerStarted);
    root.addEventListener("touchstart", touchStarted);
    root.addEventListener("touchend", afterTouch);
    // ArkWeb can change the selection from its native handles after touchend, or cancel the gesture entirely.
    document.addEventListener("selectionchange", afterTouch);
    return () => {
      clearTimeout(timeout);
      root.removeEventListener("pointerdown", pointerStarted);
      root.removeEventListener("touchstart", touchStarted);
      root.removeEventListener("touchend", afterTouch);
      document.removeEventListener("selectionchange", afterTouch);
    };
  }, []);
  const navigation = <div className="reader-nav"><button aria-label="Previous" title="Previous" disabled={index <= 0} onClick={() => turn(index - 1)}>‹</button><span>{index + 1} / {count || "…"}</span><button aria-label="Next" title="Next" disabled={index + 1 >= count} onClick={() => turn(index + 1)}>›</button>{epub && <select aria-label="Chapter" value={index} title={epub.chapters[index]?.title} onChange={e => turn(Number(e.target.value))}>{epub.chapters.map((chapter, i) => <option key={i} value={i}>{chapter.title || `Chapter ${i + 1}`}</option>)}</select>}</div>;
  return <div className="tablet-reader" ref={host}>{toolbar ? createPortal(navigation, toolbar) : toolbar === undefined ? navigation : null}{error && <p role="alert">{error}</p>}<div key={index} ref={scroller} className="reader-scroll" onMouseUp={select} onTouchEnd={select} onKeyUp={select}>{format === "pdf" ? <div className="tablet-pdf-page" ref={page}/> : <article className="tablet-epub epub-prose" ref={html}/>}</div></div>;
}
