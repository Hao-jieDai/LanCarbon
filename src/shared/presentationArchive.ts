import { DocumentArchive } from "./documentArchive";

export function validatePresentation(bytes: Uint8Array): DocumentArchive {
  const archive = new DocumentArchive(bytes);
  if (!archive.items.has("[Content_Types].xml") || !archive.items.has("ppt/presentation.xml") ||
      !archive.items.has("ppt/_rels/presentation.xml.rels")) {
    throw Error("This file is not a PowerPoint presentation.");
  }
  return archive;
}

// Read only the parts needed to paint static slides. Nothing is extracted to disk.
export async function readZip(buffer: ArrayBuffer): Promise<Record<string, Uint8Array>> {
  const archive = validatePresentation(new Uint8Array(buffer));
  const files: Record<string, Uint8Array> = Object.create(null);
  for (const name of archive.items.keys()) {
    if (name.startsWith("ppt/") && /\.(xml|rels|png|jpe?g|gif|webp|svg|bmp)$/i.test(name)) {
      files[name] = await archive.read(name);
    }
  }
  return files;
}
