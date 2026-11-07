import MarkdownIt from "markdown-it";
import { assetId, resourceUsages } from "../shared/assets";
import { parseAnnotationLink } from "../shared/annotations";
import type { TabletData } from "./model";

const markdown = new MarkdownIt({ html: false });
type Token = ReturnType<typeof markdown.parse>[number];
function links(source: string): Array<{ url: string; label: string }> {
  const result: Array<{ url: string; label: string }> = [];
  const visit = (tokens: Token[]) => {
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.type === "image") result.push({ url: String(token.attrGet("src") ?? ""), label: token.content });
      if (token.type === "link_open") {
        let label = "";
        for (let j = i + 1; j < tokens.length && tokens[j].type !== "link_close"; j++) label += tokens[j].content;
        result.push({ url: String(token.attrGet("href") ?? ""), label });
      }
      if (token.children) visit(token.children);
    }
  };
  visit(markdown.parse(source, {}));
  return result;
}
/** Only an edited Markdown label changes the catalog name; code examples and untouched aliases do not. */
export function syncReferenceNames(data: TabletData, before: string, after: string, updatedAt: string): TabletData {
  if (before === after || !after.includes("assets/")) return data;
  const labels = (source: string) => {
    const result = new Map<string, Set<string>>();
    for (const link of links(source)) {
      const id = assetId(link.url), label = link.label.trim();
      if (!id || !label || label.length > 200 || /[\x00-\x1f]/.test(label)) continue;
      if (!result.has(id)) result.set(id, new Set());
      result.get(id)!.add(label);
    }
    return result;
  };
  const previous = labels(before), current = labels(after), names = new Map<string, string>();
  for (const [id, next] of current) {
    const changed = [...next].filter(label => !previous.get(id)?.has(label));
    if (changed.length === 1) names.set(id, changed[0]);
  }
  let changed = false;
  const documentNames = new Map<string, string>();
  const assets = data.assets.map(asset => {
    const name = names.get(asset.id);
    if (!name || name === asset.name || asset.systemManaged) return asset;
    changed = true;
    if (asset.documentId) documentNames.set(asset.documentId, name);
    return { ...asset, name, updatedAt };
  });
  if (!changed) return data;
  return { ...data, assets: assets.map(asset => documentNames.has(asset.documentId ?? "") ? { ...asset, name: documentNames.get(asset.documentId!)!, updatedAt } : asset),
    documents: data.documents.map(doc => documentNames.has(doc.id) ? { ...doc, title: documentNames.get(doc.id)!, updatedAt } : doc) };
}

export function libraryRemoval(data: TabletData, id: string) {
  const document = data.documents.find(d => d.id === id), asset = data.assets.find(a => a.id === id);
  if (!document && !asset) throw Error("This file no longer exists. Refresh the list.");
  const assetIds = new Set(data.assets.filter(a => a.id === id || a.documentId === document?.id && !!document).map(a => a.id));
  if (data.assets.some(a => assetIds.has(a.id) && a.systemManaged)) throw Error("This attachment belongs to the built-in guide.");
  const usages = resourceUsages(data.notes, data.books).filter(ref => assetIds.has(ref.id));
  for (const note of data.notes) {
    if (!links(note.content).some(link => parseAnnotationLink(link.url)?.documentId === id)) continue;
    usages.push({ id, noteId: note.id, title: note.title, location: "Annotation link", line: 0 });
  }
  const annotationCount = data.annotations.filter(a => a.documentId === id || assetIds.has(a.documentId)).length;
  return { name: document?.title ?? asset!.name, assetIds, usages, annotationCount };
}

/** Metadata removal is committed atomically. Shared immutable blobs are retained for now. */
export function removeLibraryItem(data: TabletData, id: string): TabletData {
  const plan = libraryRemoval(data, id);
  if (plan.usages.length) throw Error("This file is still in use. Remove its references before deleting it.");
  return { ...data, documents: data.documents.filter(d => d.id !== id), assets: data.assets.filter(a => !plan.assetIds.has(a.id)),
    annotations: data.annotations.filter(a => a.documentId !== id && !plan.assetIds.has(a.documentId)) };
}
