import { MAX_ASSET_BYTES, type Asset } from "../shared/assets";
import { validatePresentation } from "../shared/presentationArchive";
import { sha256, type TabletData } from "./model";
import type { TabletStorage } from "./storage";

export async function prepareAttachments(store: TabletStorage, data: TabletData, files: File[]) {
  if (!files.length || files.length > 20) throw Error("Import between 1 and 20 files at a time.");
  const assets: Asset[] = [];
  for (const file of files) {
    if (!file.size || file.size > MAX_ASSET_BYTES) throw Error("Each attachment must be between 1 byte and 100 MB.");
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "bin";
    if (!/^[a-z0-9]{1,12}$/.test(ext)) throw Error("Unsupported filename extension.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (ext === "pptx") validatePresentation(bytes);
    const hash = await sha256(bytes), id = hash + "." + ext;
    const existing = data.assets.find(a => a.id === id);
    const document = data.documents.find(d => d.sha256 === hash);
    const mime = ({pdf:"application/pdf",epub:"application/epub+zip",pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",gif:"image/gif"} as Record<string,string>)[ext] ?? file.type ?? "application/octet-stream";
    await store.putBlob(hash, bytes);
    assets.push(existing ?? { id, file: id, name: file.name.slice(0,200), size: file.size, mime, createdAt: new Date().toISOString(), version: 1, ...(document ? { documentId: document.id } : {}) });
  }
  const merged = new Map(data.assets.map(a => [a.id,a]));
  for (const asset of assets) merged.set(asset.id,asset);
  return { assets, data: { ...data, assets: [...merged.values()] } };
}
