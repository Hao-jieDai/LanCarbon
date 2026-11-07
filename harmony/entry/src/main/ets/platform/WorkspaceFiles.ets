import { fileIo as fs, fileShare, fileUri, hash, picker } from '@kit.CoreFileKit';
import { common } from '@kit.AbilityKit';
import { util } from '@kit.ArkTS';

class FileRequest {
  path: string = '';
  offset: number = 0;
  length: number = 0;
  bytes: string = '';
  token: string = '';
  digest: string = '';
  previous: string = '';
  name: string = '';
}
class Entry {
  path: string;
  size: number;
  digest: string;
  constructor(path: string, size: number, digest: string) {
    this.path = path; this.size = size; this.digest = digest;
  }
}
class Pending {
  file: string;
  target: string;
  size: number = 0;
  constructor(file: string, target: string) { this.file = file; this.target = target; }
}
const manifest: string = 'Data/workspace.json';
const chunk: number = 256 * 1024;
function exists(path: string): boolean {
  return fs.accessSync(path);
}
function validPart(part: string): boolean {
  return !!part && part !== '.' && part !== '..' && !/[\\/\x00-\x1f]/.test(part) && part.length <= 255;
}
export class WorkspaceFiles {
  private context: () => common.UIAbilityContext;
  private root: string = '';
  private uri: string = '';
  private pending: Map<string, Pending> = new Map();
  private exports: Set<string> = new Set();
  private base64: util.Base64Helper = new util.Base64Helper();
  constructor(context: () => common.UIAbilityContext) { this.context = context; }
  private pointer(): string { return this.context().filesDir + '/workspace-folder-uri'; }
  private policy(uri: string): fileShare.PolicyInfo {
    return { uri: uri, operationMode: fileShare.OperationMode.READ_MODE | fileShare.OperationMode.WRITE_MODE };
  }
  private async use(uri: string, create: boolean): Promise<string> {
    const path = new fileUri.FileUri(uri).path.replace(/\/$/, '');
    const root = path.endsWith('/LanCarbon') ? path : path + '/LanCarbon';
    if (!path.startsWith('/') || path.split('/').includes('..')) throw new Error('所选目录无效');
    if (!create && !exists(root + '/' + manifest)) throw new Error('找不到已绑定的工作目录，请重新授权原目录');
    if (!exists(root)) fs.mkdirSync(root);
    if (fs.lstatSync(root).isSymbolicLink()) throw new Error('请选择实际目录');
    for (const sub of ['Data', 'Library', 'Library/Imports', 'Library/assets', 'Exports']) {
      const dir = root + '/' + sub;
      if (!exists(dir)) fs.mkdirSync(dir);
      const stat = fs.lstatSync(dir);
      if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('工作区子目录无效');
    }
    this.root = root; this.uri = uri;
    return root;
  }
  private resolve(relative: string): string {
    const parts = relative.split('/');
    const allowed = relative === manifest || relative.startsWith('Library/Imports/') ||
      relative.startsWith('Library/assets/') || (parts[0] === 'Exports' && this.exports.has(parts[1]));
    if (!this.root || !allowed || !parts.every(validPart)) throw new Error('文件不在授权工作目录内');
    let path = this.root;
    for (const part of parts) {
      path += '/' + part;
      if (exists(path) && fs.lstatSync(path).isSymbolicLink()) throw new Error('不能访问符号链接');
    }
    return path;
  }
  private async walk(relative: string, result: Entry[], depth: number): Promise<void> {
    if (depth > 32) throw new Error('资料目录层级过深');
    for (const name of fs.listFileSync(this.root + '/' + relative)) {
      if (!validPart(name) || name.startsWith('.lc-')) continue;
      const child = relative + '/' + name, path = this.root + '/' + child;
      const stat = fs.lstatSync(path);
      if (stat.isSymbolicLink()) continue;
      if (stat.isDirectory()) {
        result.push(new Entry(child, 0, ''));
        if (result.length > 20000) throw new Error('资料目录超出上限');
        await this.walk(child, result, depth + 1);
      }
      else if (stat.isFile() && /\.(pdf|epub)$/i.test(name) && stat.size > 0 && stat.size <= 100 * 1024 * 1024) {
        result.push(new Entry(child, stat.size, (await hash.hash(path, 'sha256')).toLowerCase()));
        if (result.length > 20000) throw new Error('导入文件数量超出上限');
      }
    }
  }
  private begin(relative: string): string {
    const target = this.resolve(relative), parent = target.slice(0, target.lastIndexOf('/'));
    if (!exists(parent)) fs.mkdirSync(parent, true);
    const token = util.generateRandomUUID(), file = parent + '/.lc-' + token + '.tmp';
    const fd = fs.openSync(file, fs.OpenMode.CREATE | fs.OpenMode.WRITE_ONLY);
    fs.closeSync(fd);
    this.pending.set(token, new Pending(file, target));
    return token;
  }
  async execute(method: string, raw: string): Promise<string> {
    const req = JSON.parse(raw) as FileRequest;
    if (method === 'ws.status') {
      if (this.root) return this.root;
      if (!exists(this.pointer())) return '';
      const uri = fs.readTextSync(this.pointer());
      await fileShare.activatePermission([this.policy(uri)]);
      return this.use(uri, false);
    }
    if (method === 'ws.choose') {
      const options = new picker.DocumentSelectOptions();
      options.selectMode = picker.DocumentSelectMode.FOLDER;
      options.maxSelectNumber = 1;
      const uris = await new picker.DocumentViewPicker(this.context()).select(options);
      if (uris.length !== 1) throw new Error('未选择工作目录');
      await fileShare.persistPermission([this.policy(uris[0])]);
      await fileShare.activatePermission([this.policy(uris[0])]);
      return this.use(uris[0], true);
    }
    if (method === 'ws.reset') { this.root = ''; this.uri = ''; return ''; }
    if (!this.root) throw new Error('请先选择工作目录');
    if (method === 'ws.bind') {
      const path = this.pointer();
      const f = fs.openSync(path + '.tmp', fs.OpenMode.CREATE | fs.OpenMode.TRUNC | fs.OpenMode.WRITE_ONLY);
      try { fs.writeSync(f.fd, this.uri); fs.fsyncSync(f.fd); } finally { fs.closeSync(f); }
      fs.renameSync(path + '.tmp', path); return '';
    }
    if (method === 'ws.mkdir' || method === 'ws.rmdirEmpty') {
      if (!req.path.startsWith('Library/Imports/')) throw new Error('无效的资料目录');
      const path = this.resolve(req.path);
      if (method === 'ws.mkdir' && !exists(path)) fs.mkdirSync(path, true);
      if (exists(path)) {
        if (!fs.lstatSync(path).isDirectory()) throw new Error('同名文件占用此目录');
        if (method === 'ws.rmdirEmpty' && fs.listFileSync(path).length === 0) fs.rmdirSync(path);
      }
      return '';
    }
    if (method === 'ws.scan') {
      const result: Entry[] = [];
      await this.walk('Library/Imports', result, 0);
      return JSON.stringify(result);
    }
    if (method === 'ws.exportBegin') {
      const key = '.lc-export-' + util.generateRandomUUID();
      fs.mkdirSync(this.root + '/Exports/' + key);
      this.exports.add(key); return key;
    }
    if (method === 'ws.exportFinish') {
      if (!this.exports.has(req.token) || !validPart(req.name) || req.name.startsWith('.')) throw new Error('导出名称无效');
      const target = this.root + '/Exports/' + req.name;
      if (exists(target)) throw new Error('导出目录已存在');
      fs.renameSync(this.root + '/Exports/' + req.token, target);
      this.exports.delete(req.token); return target;
    }
    if (method === 'ws.exportCancel') {
      if (this.exports.has(req.token)) {
        fs.rmdirSync(this.root + '/Exports/' + req.token);
        this.exports.delete(req.token);
      }
      return '';
    }
    if (method === 'ws.stat') {
      const path = this.resolve(req.path);
      if (!exists(path)) return '-1';
      return String(fs.statSync(path).size);
    }
    if (method === 'ws.read') {
      const path = this.resolve(req.path);
      if (!Number.isSafeInteger(req.offset) || req.offset < 0 || !Number.isInteger(req.length) || req.length < 1 || req.length > chunk) throw new Error('读取范围无效');
      const buffer = new ArrayBuffer(req.length), fd = fs.openSync(path, fs.OpenMode.READ_ONLY);
      try {
        const length = fs.readSync(fd.fd, buffer, { offset: req.offset, length: req.length });
        if (length !== req.length) throw new Error('文件在读取时发生变化');
        return this.base64.encodeToStringSync(new Uint8Array(buffer));
      } finally { fs.closeSync(fd); }
    }
    if (method === 'ws.begin') return this.begin(req.path);
    if (method === 'ws.append' || method === 'ws.finish' || method === 'ws.abort') {
      const item = this.pending.get(req.token);
      if (!item) throw new Error('临时写入已结束');
      if (method === 'ws.abort') {
        if (exists(item.file)) fs.unlinkSync(item.file);
        this.pending.delete(req.token); return '';
      }
      if (method === 'ws.append') {
        const bytes = this.base64.decodeSync(req.bytes);
        if (bytes.byteLength > chunk || req.offset !== item.size) throw new Error('写入片段顺序无效');
        const fd = fs.openSync(item.file, fs.OpenMode.WRITE_ONLY | fs.OpenMode.APPEND);
        try {
          if (fs.writeSync(fd.fd, bytes.buffer as ArrayBuffer) !== bytes.byteLength) throw new Error('文件未完整写入');
        } finally { fs.closeSync(fd); }
        item.size += bytes.byteLength; return '';
      }
      if ((await hash.hash(item.file, 'sha256')).toLowerCase() !== req.digest) throw new Error('写入校验失败');
      if (exists(item.target)) {
        const current = (await hash.hash(item.target, 'sha256')).toLowerCase();
        if (current === req.digest) fs.unlinkSync(item.file);
        else {
          if (item.target !== this.root + '/' + manifest || req.previous !== current) throw new Error('同名文件已存在或已被其他程序修改');
          fs.renameSync(item.file, item.target);
        }
      } else {
        if (req.previous) throw new Error('原文件已被移走');
        fs.renameSync(item.file, item.target);
      }
      this.pending.delete(req.token); return '';
    }
    if (method === 'ws.unlink') {
      if (!req.path.startsWith('Library/')) throw new Error('只能移除受管理的资料');
      const path = this.resolve(req.path);
      if (exists(path) && (await hash.hash(path, 'sha256')).toLowerCase() === req.digest) fs.unlinkSync(path);
      return '';
    }
    throw new Error('未知工作目录操作');
  }
}
