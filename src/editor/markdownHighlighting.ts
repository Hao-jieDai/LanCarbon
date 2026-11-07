import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import type { Theme } from "../shared/types";

const lightHighlight = HighlightStyle.define([
  { tag: tags.heading, color: "#8f5155", fontWeight: "700" },
  { tag: [tags.link, tags.url], color: "#9b5c60", textDecoration: "underline" },
  { tag: [tags.emphasis, tags.strong], color: "#74464a" },
  { tag: [tags.monospace, tags.meta], color: "#786164" },
  { tag: tags.quote, color: "#8a7476", fontStyle: "italic" },
  { tag: [tags.keyword, tags.atom], color: "#9f5d61" },
  { tag: tags.comment, color: "#9b8789" }
]);

const darkHighlight = HighlightStyle.define([
  { tag: tags.heading, color: "#dda9a9", fontWeight: "700" },
  { tag: [tags.link, tags.url], color: "#d3a0a0", textDecoration: "underline" },
  { tag: [tags.emphasis, tags.strong], color: "#e2bebe" },
  { tag: [tags.monospace, tags.meta], color: "#c7acad" },
  { tag: tags.quote, color: "#ad9597", fontStyle: "italic" },
  { tag: [tags.keyword, tags.atom], color: "#d99d9f" },
  { tag: tags.comment, color: "#987f81" }
]);

export function markdownHighlighting(theme: Theme) {
  return syntaxHighlighting(theme === "dark" ? darkHighlight : lightHighlight);
}
