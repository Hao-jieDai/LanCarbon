import { nativeCall } from "./native";
import { fromBase64 } from "./model";
interface DroppedFile { token: string; name: string; size: number }
export interface NativeFileDrop { files: DroppedFile[]; x: number; y: number }
export async function readDroppedFiles(drop: NativeFileDrop): Promise<File[]> {
  try {
    if (!drop.files.length || drop.files.length > 20) throw Error("Drop up to 20 files at a time.");
    const files: File[] = [];
    for (const file of drop.files) {
      if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > 100 * 1024 * 1024) throw Error("Each attachment must be between 1 byte and 100 MB.");
      const parts: ArrayBuffer[] = [];
      for (let offset = 0; offset < file.size; offset += 256 * 1024) {
        const length = Math.min(256 * 1024, file.size - offset);
        const bytes = fromBase64(await nativeCall("drop.read", { token: file.token, offset, length }));
        if (bytes.length !== length) throw Error("Incomplete file. Try dropping it again.");
        parts.push(Uint8Array.from(bytes).buffer);
      }
      files.push(new File(parts, file.name));
    }
    return files;
  } finally { await nativeCall("drop.release", { tokens: drop.files.map(f => f.token) }).catch(() => {}); }
}
