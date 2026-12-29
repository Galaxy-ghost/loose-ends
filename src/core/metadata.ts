import {
  isPlistDictionary,
  type PlistDictionary,
  type PlistValue,
  parsePlistDictionary,
} from 'rork-plist';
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
  };
}
