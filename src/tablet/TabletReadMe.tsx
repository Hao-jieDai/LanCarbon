import { useMemo, type Ref } from "react";
import { renderMystPreview } from "../preview/mystPreview";
import readme from "./ReadMe.md?raw";
import { readmeTab } from "./workspaceTabs";
import type { GuidePage } from "./guide";

function MarkdownSection({ id, title, content, language }: { id: string; title: string; content: string; language: string }) {
  const markup = useMemo(() => ({ __html: renderMystPreview({ id, title, content }).html }), [id, title, content]);
  return <section lang={language} dangerouslySetInnerHTML={markup}/>;
}

const [english, chinese] = readme.split(/^---\s*$/m);
export function TabletReadMe({ articleRef }: { articleRef: Ref<HTMLElement> }) {
  return <article ref={articleRef} className="tablet-preview tablet-readme" aria-label="Tablet release notes">
    <MarkdownSection id={readmeTab} title="ReadMe" content={english} language="en"/>
    <MarkdownSection id={readmeTab + "/zh"} title="ReadMe" content={chinese} language="zh-CN"/>
  </article>;
}

export function TabletGuide({ page, articleRef }: { page: GuidePage; articleRef: Ref<HTMLElement> }) {
  return <article ref={articleRef} className="tablet-preview tablet-readme" aria-label="Guide chapter">
    <MarkdownSection id={page.key} title={page.title} content={page.english} language="en"/>
    <MarkdownSection id={page.key + "/zh"} title={page.title} content={page.chinese} language="zh-CN"/>
  </article>;
}
