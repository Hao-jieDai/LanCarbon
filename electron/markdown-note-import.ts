import { promises as fs } from "node:fs";
import path from "node:path";
import { MAX_IMAGE_BYTES } from "../src/shared/assets";
import { isMarkdownFile, MAX_MARKDOWN_BYTES, parseMarkdownNote } from "../src/shared/markdownNoteImport";
import type { AssetStore } from "./assets";

function inside(directory: string, filename: string) {
  const relative = path.relative(directory, filename);
  return relative !== "" && relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative);
}

async function copyLocalImage(directory: string, local: string, assets: AssetStore) {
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
  if (!isMarkdownFile(filename) || !stat.isFile()) throw Error("Choose a Markdown (.md or .markdown) file.");
  if (stat.size > MAX_MARKDOWN_BYTES) throw Error("Markdown file exceeds the Note size limit.");
  const bytes = await fs.readFile(filename);
  const directory = await fs.realpath(path.dirname(filename));
  return parseMarkdownNote(path.basename(filename, path.extname(filename)), bytes, local => copyLocalImage(directory, local, assets));
}
