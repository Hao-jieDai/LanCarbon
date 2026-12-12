import { commonmarkLanguage } from "@codemirror/lang-markdown";
import { createNote, MAX_CONTENT_LENGTH, MAX_TITLE_LENGTH } from "./notes";

export const MAX_MARKDOWN_BYTES = MAX_CONTENT_LENGTH * 4 + 3;
export const isMarkdownFile = (name: string) => /\.(?:md|markdown)$/i.test(name);

interface ImageDestination {
  from: number;
  to: number;
  target: string;
  /** A reference image becomes an inline image; its definition can still serve ordinary links. */
  referenceTitle?: string;
}

function unquote(url: string) {
  return url.startsWith("<") && url.endsWith(">") ? url.slice(1, -1) : url;
}
function labelKey(label: string) {
  return label.replace(/\s+/g, " ").trim().toLowerCase();
}

/** Source offsets let us leave captions, prose, fenced examples and unrelated links untouched. */
function imageDestinations(source: string) {
  const destinations: ImageDestination[] = [];
  const definitions = new Map<string, { target: string; title: string }>();
  const references: Array<{ key: string; from: number; to: number }> = [];
  const frontmatterEnd = /^(?:---[ \t]*\r?\n)[\s\S]*?\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/.exec(source)?.[0].length ?? 0;
  const slice = (range: { from: number; to: number }) => source.slice(range.from, range.to);
  commonmarkLanguage.parser.parse(source).iterate({
    enter(ref) {
      if (ref.to <= frontmatterEnd) return false;
      const node = ref.node;
      if (ref.name === "LinkReference") {
        const label = node.getChild("LinkLabel"), url = node.getChild("URL"), title = node.getChild("LinkTitle");
        if (label && url) {
          const key = labelKey(slice(label).slice(1, -1));
          if (!definitions.has(key)) definitions.set(key, { target: unquote(slice(url)), title: title ? " " + slice(title) : "" });
        }
      } else if (ref.name === "Image") {
        const url = node.getChild("URL");
        if (url) {
          destinations.push({ from: url.from, to: url.to, target: unquote(slice(url)) });
        } else {
          const close = node.getChildren("LinkMark").find(mark => slice(mark) === "]");
          if (!close) return;
          const label = node.getChild("LinkLabel");
          const key = labelKey((label && slice(label).slice(1, -1)) || source.slice(ref.from + 2, close.from));
          references.push({ key, from: close.to, to: ref.to });
        }
      } else if (ref.name === "CodeInfo") {
        const directive = /^\{(?:image|figure)\}[ \t]+(.+?)\s*$/.exec(slice(ref));
        if (directive) {
          const target = directive[1], start = ref.from + directive[0].indexOf(target, directive[0].indexOf("}") + 1);
          destinations.push({ from: start, to: start + target.length, target: unquote(target) });
        }
      }
    }
  });
  for (const { key, from, to } of references) {
    const definition = definitions.get(key);
    if (definition) destinations.push({ from, to, target: definition.target, referenceTitle: definition.title });
  }
  return destinations.sort((a, b) => a.from - b.from);
}

/** The native and tablet importers each resolve local names against their own authorized folder. */
export async function parseMarkdownNote(
  stem: string, bytes: Uint8Array, copyLocalImage: (local: string) => Promise<string>
) {
  const source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (source.includes("\0")) throw Error("Choose a UTF-8 Markdown text file.");
  if (source.length > MAX_CONTENT_LENGTH) throw Error("Markdown file exceeds the Note size limit.");
  const warnings = new Set<string>();
  const imported = new Map<string, string | undefined>();
  const parts: string[] = [];
  let offset = 0;
  for (const image of imageDestinations(source)) {
    if (!imported.has(image.target)) {
      if (/^(?:https?:|data:|#)/i.test(image.target) || image.target.startsWith("//")) continue;
      try {
        // Decode Markdown escapes and URI-encoded filenames before checking containment.
        const local = decodeURIComponent(image.target.replace(/\\([!-/:-@[-\x60{-~])/g, "$1"));
        imported.set(image.target, await copyLocalImage(local));
      } catch (error) {
        const code = (error as { code?: string })?.code;
        const reason = code === "ENOENT" || code === "ENOTDIR" ? "Image file not found." : error instanceof Error ? error.message : "Could not import this image.";
        warnings.add(image.target + " — " + reason);
        imported.set(image.target, undefined);
      }
    }
    const url = imported.get(image.target);
    if (!url) continue;
    parts.push(source.slice(offset, image.from), image.referenceTitle !== undefined ? "(" + url + image.referenceTitle + ")" : url);
    offset = image.to;
  }
  parts.push(source.slice(offset));
  const content = parts.join("");
  if (content.length > MAX_CONTENT_LENGTH) throw Error("Imported Markdown exceeds the Note size limit.");
  const title = stem.slice(0, MAX_TITLE_LENGTH);
  return { note: createNote({ title, content }), warnings: [...warnings] };
}
