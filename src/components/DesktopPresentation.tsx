import { useEffect, useState } from "react";
import PresentationReader from "./PresentationReader";

export default function DesktopPresentation({ id, name }: { id: string; name: string }) {
  const [bytes, setBytes] = useState<Uint8Array>();
  const [error, setError] = useState("");
  const key = "lancarbon.pptx.slide/" + id;
  useEffect(() => {
    let live = true;
    void window.notesDesktop.library!.readPresentation(id).then(result => {
      if (live) { if (result.ok) setBytes(result.bytes); else setError(result.error); }
    }).catch(e => { if (live) setError(String(e)); });
    return () => { live = false; };
  }, [id]);
  return <section className="editor-panel document-reader">{bytes ?
    <PresentationReader bytes={bytes} name={name} initialSlide={Math.max(0, parseInt(localStorage.getItem(key) ?? "0", 10) || 0)}
      onTurn={index => localStorage.setItem(key, String(index))}/> :
    <p role={error ? "alert" : "status"}>{error || "Opening presentation…"}</p>}</section>;
}
