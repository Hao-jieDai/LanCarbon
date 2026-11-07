import { asset } from '@kit.AssetStoreKit';
import { fileIo as fs } from '@kit.CoreFileKit';
import { util } from '@kit.ArkTS';
import { common } from '@kit.AbilityKit';
export class Pairing {
  protocol: string = '';
  host: string = '';
  port: number = 0;
  ca: string = '';
  token: string = '';
}
class SavedPair {
  host: string = '';
  port: number = 0;
  ca: string = '';
  alias: string = '';
}
export class TabletPairing {
  private context: () => common.UIAbilityContext;
  constructor(context: () => common.UIAbilityContext) { this.context = context; }
  private path(): string { return this.context().filesDir + '/sync-computer.json'; }
  private read(): SavedPair | undefined {
    return fs.accessSync(this.path()) ? JSON.parse(fs.readTextSync(this.path())) as SavedPair : undefined;
  }
  address(): string { return this.read()?.host ?? ''; }
  private query(alias: string): asset.AssetMap {
    const attrs: asset.AssetMap = new Map();
    attrs.set(asset.Tag.ALIAS, new util.TextEncoder().encodeInto(alias));
    return attrs;
  }
  async load(): Promise<Pairing> {
    const info = this.read();
    if (!info) throw new Error('No saved computer');
    const query = this.query(info.alias);
    query.set(asset.Tag.RETURN_TYPE, asset.ReturnType.ALL);
    const rows = await asset.query(query);
    const pair = new Pairing();
    pair.protocol = 'LC-H1'; pair.host = info.host; pair.port = info.port; pair.ca = info.ca;
    pair.token = util.TextDecoder.create('utf-8').decodeWithStream(rows[0].get(asset.Tag.SECRET) as Uint8Array);
    return pair;
  }
  async save(pair: Pairing): Promise<void> {
    const previous = this.read(), info = new SavedPair();
    info.host = pair.host; info.port = pair.port; info.ca = pair.ca;
    info.alias = 'lc-sync-' + util.generateRandomUUID();
    const attrs = this.query(info.alias);
    attrs.set(asset.Tag.SECRET, new util.TextEncoder().encodeInto(pair.token));
    attrs.set(asset.Tag.ACCESSIBILITY, asset.Accessibility.DEVICE_UNLOCKED);
    attrs.set(asset.Tag.SYNC_TYPE, asset.SyncType.NEVER);
    await asset.add(attrs);
    try {
      const dest = this.path(), file = fs.openSync(dest + '.tmp', fs.OpenMode.CREATE | fs.OpenMode.TRUNC | fs.OpenMode.WRITE_ONLY);
      try { fs.writeSync(file.fd, JSON.stringify(info)); fs.fsyncSync(file.fd); } finally { fs.closeSync(file); }
      fs.renameSync(dest + '.tmp', dest);
    } catch { await asset.remove(this.query(info.alias)); throw new Error('Could not commit private pairing'); }
    if (previous) await asset.remove(this.query(previous.alias)).catch(() => {});
  }
  async forget(): Promise<void> {
    const info = this.read();
    if (info) { fs.unlinkSync(this.path()); await asset.remove(this.query(info.alias)).catch(() => {}); }
  }
}
