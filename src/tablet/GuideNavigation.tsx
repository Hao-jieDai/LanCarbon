import { useEffect, useState } from "react";
import { guideByKey, guideHome, guideLanguages, guidePages, guideTitle } from "./guide";

export function GuideNavigation({ selected, onOpen }: { selected: string; onOpen(key: string): void }) {
  const page = guideByKey.get(selected);
  const [expanded, setExpanded] = useState(!!page);
  useEffect(() => { if (page) setExpanded(true); }, [page]);
  return <section className={"book-group" + (page ? " current-book" : "")} aria-label="Guide Book">
    <div className="book-heading">
      <button className="book-fold" aria-label={(expanded ? "Collapse" : "Expand") + " guide"} aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}>{expanded ? "▾" : "▸"}</button>
      <button className="book-name" title={guideTitle} onClick={() => { setExpanded(true); onOpen(guideHome); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h14a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2zm0 15a2 2 0 0 1 2-2h14M8 3v13"/></svg>
        <span>{guideTitle}</span>
      </button>
    </div>
    {expanded && <div className="book-contents guide-contents">
      {guideLanguages.map(({code, label}) => <details key={code} open={(page?.language ?? "en") === code} lang={code}>
        <summary>{label}</summary><ul className="book-pages">
          {guidePages.filter(chapter => chapter.key !== guideHome && chapter.language === code).map(chapter =>
            <li key={chapter.key}><button className={"book-page" + (selected === chapter.key ? " selected" : "")}
              aria-current={selected === chapter.key ? "page" : undefined} onClick={() => onOpen(chapter.key)}>{chapter.title}</button></li>)}
        </ul>
      </details>)}
    </div>}
  </section>;
}
