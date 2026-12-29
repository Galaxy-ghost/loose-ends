import {
  isPlistDictionary,
  type PlistDictionary,
  type PlistValue,
  parsePlistDictionary,
} from 'rork-plist';
import type { AppSize, PurgeEstimate } from './phone.ts';

export async function plist(entry: { name: string; size: number; chunks: AsyncIterable<Uint8Array> }) {
  if (entry.size > 16 * 1024 * 1024) throw new Error(`${entry.name} exceeds the 16 MiB metadata limit.`);
  const bytes = new Uint8Array(entry.size);
  let offset = 0;
  for await (const chunk of entry.chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    return parsePlistDictionary(bytes);
  } catch {
    throw new Error(`Cannot read ${entry.name} as a binary or XML property list.`);
  }
}

function byteCount(value: PlistValue) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function appSizes(root: PlistDictionary) {
  const sizer = root['App Sizer'];
  const apps = isPlistDictionary(sizer) ? sizer['Apps Data'] : null;
  const sizes: AppSize[] = [];
  if (!Array.isArray(apps)) return sizes;
  for (const item of apps) {
    if (!isPlistDictionary(item) || !Array.isArray(item.Bundles)) continue;
    const bundles = item.Bundles.filter((v): v is string => typeof v === 'string' && v.length > 0);
    const fixedSize = byteCount(item.fixedSize);
    const dataSize = byteCount(item.dataSize);
    if (!bundles.length || (fixedSize === null && dataSize === null)) continue;
    const bar = bundles.includes('com.apple.fakeapp.System')
      ? 'ios'
      : bundles.includes('com.apple.fakeapp.SystemData')
        ? 'system-data'
        : 'apps';
    sizes.push({ bundles, fixedSize, dataSize, bar });
  }
  return sizes;
}

function purgeEstimates(info: PlistValue) {
  const estimates: PurgeEstimate[] = [];
  if (!Array.isArray(info)) return estimates;
  for (const volume of info) {
    if (!isPlistDictionary(volume) || typeof volume.CACHE_DELETE_VOLUME !== 'string') continue;
    const levels = volume.CACHE_DELETE_ITEMIZED_PURGEABLE;
    if (!isPlistDictionary(levels)) continue;
    for (const [urgency, value] of Object.entries(levels)) {
      if (!isPlistDictionary(value)) continue;
      const nested = value.CACHE_DELETE_ITEMIZED_PURGEABLE;
      const amounts = isPlistDictionary(nested) ? nested : value;
      const services: Record<string, number> = Object.create(null);
      for (const [name, amount] of Object.entries(amounts)) {
        const bytes = byteCount(amount);
        if (!name.startsWith('CACHE_DELETE_') && bytes) services[name] = bytes;
      }
      if (Object.keys(services).length)
        estimates.push({ mount: volume.CACHE_DELETE_VOLUME, urgency, services });
    }
  }
  return estimates;
}

export function metadata(root: PlistDictionary) {
  const volumes = root.Volumes;
  if (!isPlistDictionary(volumes)) throw new Error('The snapshot metadata has no Volumes dictionary.');
  const mounts = new Map<string, string>();
  let primary: PlistDictionary | undefined;
  for (const [mount, volume] of Object.entries(volumes)) {
    if (!isPlistDictionary(volume)) continue;
    if (mount === '/' || volume.IsRootVolume === true || (!primary && mount === '/private/var'))
      primary = volume;
    if (typeof volume.FSListingFilename === 'string' && volume.HasFSListing !== false) {
      mounts.set(volume.FSListingFilename, mount);
    }
  }
  // APFS shares capacity and free space. The root and Data readings vary slightly
  // during capture. Even UsedBytes repeats for bind mounts, so use one root reading.
  const capacity = primary && byteCount(primary.CapacityBytes);
  const free = primary && byteCount(primary.FreeBytes);
  if (!capacity || free == null || free > capacity)
    throw new Error('Missing or invalid device capacity and free space.');
  const date = root.TimestampBegin;
  const timestamp =
    date instanceof Date ? date.getTime() : typeof date === 'string' ? Date.parse(date) : NaN;
  if (!Number.isFinite(timestamp)) throw new Error('Missing or invalid snapshot date.');
  const model = typeof root.MarketingName === 'string' ? root.MarketingName : null;
  const system =
    typeof root.OSVersion === 'string'
      ? root.OSVersion.replace(/^iPhone OS /, 'iOS ').replace(/ \([^)]+\)$/, '')
      : null;
  return {
    model,
    system,
    takenAt: Math.floor(timestamp / 1000),
    capacity,
    free,
    mounts,
    purgeEstimates: purgeEstimates(root.CacheDeletePerVolumeInfo),
  };
}
