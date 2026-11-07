import { asset } from '@kit.AssetStoreKit';
import { util } from '@kit.ArkTS';
import { BusinessError } from '@kit.BasicServicesKit';

export class TranslationSettings {
  endpoint: string = '';
  model: string = '';
  key: string = '';
}
function query(): asset.AssetMap {
  const attrs: asset.AssetMap = new Map();
  attrs.set(asset.Tag.ALIAS, new util.TextEncoder().encodeInto('lc-translation-settings'));
  return attrs;
}
export async function savedTranslation(): Promise<TranslationSettings | undefined> {
  const attrs = query();
  attrs.set(asset.Tag.RETURN_TYPE, asset.ReturnType.ALL);
  try {
    const rows = await asset.query(attrs);
    if (!rows.length) return undefined;
    const bytes = rows[0].get(asset.Tag.SECRET) as Uint8Array;
    return JSON.parse(util.TextDecoder.create('utf-8').decodeWithStream(bytes)) as TranslationSettings;
  } catch (e) { if ((e as BusinessError).code === asset.ErrorCode.NOT_FOUND) return undefined; throw new Error('Translation credentials unavailable'); }
}
export function validEndpoint(url: string): boolean {
  return /^https:\/\/[a-zA-Z0-9.-]+(?::\d+)?\/[a-zA-Z0-9/_-]*chat\/completions$/.test(url);
}
export async function saveTranslation(settings: TranslationSettings): Promise<void> {
  if (!validEndpoint(settings.endpoint) || !settings.model.trim() || settings.model.length > 200) throw new Error('Invalid translation settings');
  if (!settings.key) {
    const previous = await savedTranslation();
    if (previous?.endpoint !== settings.endpoint) throw new Error('Enter the key for this endpoint');
    settings.key = previous.key;
  }
  if (!settings.key.trim() || settings.key.length > 4096) throw new Error('Invalid translation key');
  const attrs = query();
  attrs.set(asset.Tag.SECRET, new util.TextEncoder().encodeInto(JSON.stringify(settings)));
  attrs.set(asset.Tag.ACCESSIBILITY, asset.Accessibility.DEVICE_UNLOCKED);
  attrs.set(asset.Tag.SYNC_TYPE, asset.SyncType.NEVER);
  attrs.set(asset.Tag.CONFLICT_RESOLUTION, asset.ConflictResolution.OVERWRITE);
  await asset.add(attrs);
}
