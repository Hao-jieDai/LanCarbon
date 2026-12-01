import { promises as fs } from "node:fs";
import path from "node:path";
import { commonmarkLanguage } from "@codemirror/lang-markdown";
import { MAX_IMAGE_BYTES } from "../src/shared/assets";
import { createNote, MAX_CONTENT_LENGTH, MAX_TITLE_LENGTH } from "../src/shared/notes";
import type { AssetStore } from "./assets";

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

function inside(directory: string, filename: string) {
  const relative = path.relative(directory, filename);
  return relative !== "" && relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative);
}

async function copyLocalImage(directory: string, target: string, assets: AssetStore) {
  if (/^(?:https?:|data:|#)/i.test(target) || target.startsWith("//")) return;
  // Decode Markdown escapes and URI-encoded filenames before checking containment.
  const local = decodeURIComponent(target.replace(/\\([!-/:-@[-\x60{-~])/g, "$1"));
  if (local.includes(":") || /[\x00-\x1f]/.test(local) || path.win32.isAbsolute(local) || path.posix.isAbsolute(local))
    throw Error("Use a relative image path inside the Markdown folder.");
  const candidate = path.resolve(directory, local);
  if (!inside(directory, candidate)) throw Error("Image is outside the Markdown folder.");
  const real = await fs.realpath(candidate);
  if (!inside(directory, real)) throw Error("Image points outside the Markdown folder.");
  const stat = await fs.stat(real);
  if (!stat.isFile() || stat.size > MAX_IMAGE_BYTES) throw Error("Image must be a file no larger than 20 MB.");
  const asset = await assets.importBytes(path.basename(candidate), await fs.readFile(real), true, undefined, "current-version");
  return "assets/" + asset.id;
}

export async function importMarkdownNote(filename: string, assets: AssetStore) {
  const stat = await fs.stat(filename);
  if (!/\.(?:md|markdown)$/i.test(filename) || !stat.isFile()) throw Error("Choose a Markdown (.md or .markdown) file.");
  if (stat.size > MAX_CONTENT_LENGTH * 4 + 3) throw Error("Markdown file exceeds the Note size limit.");
  const bytes = await fs.readFile(filename);
  const source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  if (source.includes("\0")) throw Error("Choose a UTF-8 Markdown text file.");
  if (source.length > MAX_CONTENT_LENGTH) throw Error("Markdown file exceeds the Note size limit.");
  const directory = await fs.realpath(path.dirname(filename));
  const warnings = new Set<string>();
  const imported = new Map<string, string | undefined>();
  const parts: string[] = [];
  let offset = 0;
  for (const image of imageDestinations(source)) {
    if (!imported.has(image.target)) {
      try { imported.set(image.target, await copyLocalImage(directory, image.target, assets)); }
      catch (error) {
        const code = (error as NodeJS.ErrnoException).code;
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
  const title = path.basename(filename, path.extname(filename)).slice(0, MAX_TITLE_LENGTH);
  return { note: createNote({ title, content }), warnings: [...warnings] };
}
