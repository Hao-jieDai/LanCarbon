import { useBookDisclosure } from "./bookDisclosure";
import { guideByKey, guideChapters, guideHome, guideTitle } from "./guide";

export function GuideNavigation({ selected, onOpen }: { selected: string; onOpen(key: string): void }) {
  const page = guideByKey.get(selected);
  const { isOpen, setOpen } = useBookDisclosure("system/guide");
  const expanded = isOpen("root", false);
  return <section className={"book-group" + (page ? " current-book" : "")} aria-label="Guide Book">
    <div className="book-heading">
      <button className="book-fold" aria-label={(expanded ? "Collapse" : "Expand") + " guide"} aria-expanded={expanded}
        onClick={() => setOpen("root", !expanded)}>{expanded ? "▾" : "▸"}</button>
      <button className="book-name" title={guideTitle} onClick={() => { setOpen("root", isOpen("root")); onOpen(guideHome); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h14a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2zm0 15a2 2 0 0 1 2-2h14M8 3v13"/></svg>
        <span>{guideTitle}</span>
      </button>
    </div>
    {expanded && <div className="book-contents"><ul className="book-pages">
      {guideChapters.map(chapter => <li key={chapter.key}>
        <button className={"book-page" + (selected === chapter.key ? " selected" : "")}
          aria-current={selected === chapter.key ? "page" : undefined} onClick={() => onOpen(chapter.key)}>{chapter.title}</button>
      </li>)}
    </ul></div>}
  </section>;
}
