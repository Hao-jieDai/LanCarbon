import { libraryFormat, type LibraryImportRecord } from "../shared/library";
import type { TabletData } from "./model";
/** Reading an asset keeps the existing resource ID and original under assets/. */
export function readingDocument(data: TabletData, id: string): LibraryImportRecord | undefined {
  const document = data.documents.find(d => d.id === id);
  if (document) return document;
  const asset = data.assets.find(a => a.id === id);
  if (!asset) return;
  if (asset.documentId) return data.documents.find(d => d.id === asset.documentId);
  const format = libraryFormat(asset);
  if (format !== "pdf" && format !== "epub" && format !== "pptx") return;
  const file = asset.file ?? asset.id;
  return { id: asset.id, title: asset.name, format, sha256: file.split(".")[0], relativePath: "assets/" + file,
    size: asset.size, version: asset.version ?? 1, createdAt: asset.createdAt, source: "import" };
}
