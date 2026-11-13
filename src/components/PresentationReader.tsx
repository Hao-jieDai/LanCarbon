import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import PptxRenderer from "pptx-browser";
import "./presentation.css";
import "@fontsource/tinos/latin-400.css";
import "@fontsource/tinos/latin-700.css";
import "@fontsource/tinos/latin-400-italic.css";
import "@fontsource/tinos/latin-700-italic.css";
import "@fontsource-variable/noto-serif-sc";

interface Props {
  toolbar?: HTMLElement | null;
  bytes: Uint8Array;
  name: string;
  initialSlide?: number;
  onTurn?(index: number): void;
}

export default function PresentationReader({ bytes, name, initialSlide = 0, onTurn, toolbar }: Props) {
  const [deck, setDeck] = useState<PptxRenderer>();
  const [requested, setRequested] = useState(initialSlide);
  const [error, setError] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const index = deck ? Math.min(requested, deck.slideCount - 1) : 0;

  useEffect(() => {
    let current = true;
    const viewer = new PptxRenderer();
    setDeck(undefined);
    setError("");
    void viewer.load(bytes).then(() => {
      if (!current) { viewer.destroy(); return; }
      const { cx, cy } = viewer.slideSize;
      if (!viewer.slideCount || !(cx > 0 && cy > 0 && cy / cx <= 10 && cx / cy <= 10)) throw Error("The presentation has no readable slides or has invalid dimensions.");
      setDeck(viewer);
    }).catch(e => { if (current) setError(String(e)); });
    return () => { current = false; viewer.destroy(); };
  }, [bytes]);

  useEffect(() => {
    const host = stage.current;
    if (!deck || !host) return;
    let current = true;
    setError("");
    host.replaceChildren();
    host.scrollTop = 0;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", name + " · Slide " + (index + 1));
    const width = Math.min(1920, Math.floor(2400 * deck.slideSize.cx / deck.slideSize.cy));
    void deck.renderSlide(index, canvas, width).then(() => {
      if (current) host.replaceChildren(canvas);
    }).catch(e => { if (current) setError(String(e)); });
    return () => { current = false; };
  }, [deck, index, name]);

  function turn(next: number) {
    if (!deck || next < 0 || next >= deck.slideCount) return;
    setRequested(next);
    onTurn?.(next);
  }
  const navigation = <div className="presentation-nav">{toolbar === undefined && <strong title={name}>{name}</strong>}
      <button aria-label="Previous slide" disabled={!deck || !index} onClick={() => turn(index - 1)}>{toolbar === undefined ? "Previous" : "‹"}</button>
      <span aria-live="polite">{deck ? `${index + 1} / ${deck.slideCount}` : "…"}</span>
      <button aria-label="Next slide" disabled={!deck || index + 1 >= deck.slideCount} onClick={() => turn(index + 1)}>{toolbar === undefined ? "Next" : "›"}</button></div>;
  return <section className="presentation-reader" aria-label="Presentation reader" tabIndex={0}
    onKeyDown={event => {
      if (event.altKey || event.ctrlKey || event.metaKey || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      turn(index + (event.key === "ArrowLeft" ? -1 : 1));
    }}>
    {toolbar ? createPortal(navigation, toolbar) : toolbar === undefined ? navigation : null}
    {error && <p role="alert">{error}</p>}
    <div className="presentation-stage" ref={stage}/>
  </section>;
}
