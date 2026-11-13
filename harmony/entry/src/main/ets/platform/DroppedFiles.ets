import { fileIo as fs, fileUri } from '@kit.CoreFileKit';
import { unifiedDataChannel, uniformDataStruct } from '@kit.ArkData';
import { util } from '@kit.ArkTS';

class DropFile {
  token: string;
  name: string;
  size: number;
  constructor(token: string, name: string, size: number) { this.token = token; this.name = name; this.size = size; }
}
class DropRequest { token: string = ''; offset: number = 0; length: number = 0; tokens: string[] = []; }
export class DroppedFiles {
  private files: Map<string, fs.File> = new Map();
  private timeout: number = -1;
  private base64: util.Base64Helper = new util.Base64Helper();
  close(): void {
    clearTimeout(this.timeout);
    this.files.forEach(file => { try { fs.closeSync(file); } catch (_) {} }); this.files.clear();
  }
  receive(data: unifiedDataChannel.UnifiedData): DropFile[] {
    this.close(); const result: DropFile[] = [], seen: Set<string> = new Set();
    try {
      for (const record of data.getRecords()) {
        let uri: string = '';
        const type = record.getType();
        if (type === 'general.file-uri') uri = (record.getValue() as uniformDataStruct.FileUri).oriUri;
        else if (type === 'general.file' || type === 'general.image' || type === 'general.video' || type === 'general.audio') uri = (record as unifiedDataChannel.File).uri;
        if (!uri || seen.has(uri)) continue;
        if (!uri.startsWith('file://') || result.length >= 20) throw new Error('Drop up to 20 local files.');
        seen.add(uri);
        const file = fs.openSync(uri, fs.OpenMode.READ_ONLY), token = util.generateRandomUUID();
        this.files.set(token, file);
        const stat = fs.statSync(file.fd);
        if (!stat.isFile() || stat.size <= 0 || stat.size > 100 * 1024 * 1024) throw new Error('Files must be between 1 byte and 100 MB.');
        result.push(new DropFile(token, new fileUri.FileUri(uri).name, stat.size));
      }
      this.timeout = setTimeout(() => this.close(), 180000);
      return result;
    } catch (error) { this.close(); throw new Error('Could not read the dropped files.'); }
  }
  execute(method: string, payload: string): string {
    const request = JSON.parse(payload) as DropRequest;
    if (method === 'drop.release') {
      for (const token of request.tokens) { const file = this.files.get(token); if (file) { fs.closeSync(file); this.files.delete(token); } }
      return '';
    }
    const file = this.files.get(request.token);
    if (method !== 'drop.read' || !file || !Number.isSafeInteger(request.offset) || request.offset < 0 ||
      !Number.isSafeInteger(request.length) || request.length < 1 || request.length > 256 * 1024 || request.offset + request.length > fs.statSync(file.fd).size) throw new Error('Invalid dropped file request.');
    const buffer = new ArrayBuffer(request.length);
    const count = fs.readSync(file.fd, buffer, { offset: request.offset, length: request.length });
    if (count !== request.length) throw new Error('Incomplete file read.');
    return this.base64.encodeToStringSync(new Uint8Array(buffer));
  }
}
