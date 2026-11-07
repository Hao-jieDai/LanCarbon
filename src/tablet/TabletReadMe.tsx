import { useMemo } from "react";
import { renderMystPreview } from "../preview/mystPreview";
import content from "./ReadMe.md?raw";
import { readmeTab } from "./workspaceTabs";

export function TabletReadMe() {
  const html = useMemo(() => renderMystPreview({ id: readmeTab, title: "ReadMe", content }).html, []);
  return <article className="tablet-preview tablet-readme" aria-label="平板更新记录" dangerouslySetInnerHTML={{ __html: html }}/>;
}
