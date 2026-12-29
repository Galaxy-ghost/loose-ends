import { archive } from './archive.ts';
import { deposits } from './deposits.ts';
import { readListing } from './listing.ts';
import { appSizes, metadata, plist } from './metadata.ts';
import type { AppSize, Phone } from './phone.ts';

export interface Progress {
  readonly listing: string;
  readonly rows: number;
}

export async function readSnapshot(
  blob: Blob,
  onProgress: (progress: Progress) => void,
): Promise<Phone> {
  const account = deposits();
  let info: ReturnType<typeof metadata> | undefined;
  let sizes: AppSize[] = [];
  const listings = new Map<string, Awaited<ReturnType<typeof readListing>>>();
  let fileCount = 0;
  for await (const entry of archive(blob)) {
    const { name } = entry;
    if (name === 'metadata.plist') {
      if (info) throw new Error('Choose one snapshot at a time.');
      info = metadata(await plist(entry));
    } else if (name === 'SpaceAttributionSnapshot.plist') {
      sizes = appSizes(await plist(entry));
    } else if (name.endsWith('.fslisting')) {
      if (listings.has(name))
        throw new Error(`Duplicate listing ${name}. Choose one snapshot at a time.`);
      const listing = await readListing(name, entry.chunks, account.add, (rows) =>
        onProgress({ listing: name, rows: fileCount + rows }),
      );
      listings.set(name, listing);
      fileCount += listing.rows;
    }
  }
  if (!listings.size)
    throw new Error('This archive contains no .fslisting files. Choose a FilesystemMeta snapshot.');
  const { mounts, ...device } = info ?? listingMetadata([...listings.values()]);
  for (const name of mounts.keys())
    if (!listings.has(name)) throw new Error(`The snapshot is missing ${name}.`);
  const volumes = Array.from(listings.values(), ({ name, rows, bytes }) => ({
    name,
    rows,
    bytes,
    mount: mounts.get(name) ?? null,
  }));
  const listed = volumes.reduce((total, volume) => total + volume.bytes, 0);
  const difference = device.capacity - device.free - listed;
  return {
    ...device,
    ...account.finish(),
    fileCount,
    volumes,
    appSizes: sizes,
    unexplained: Math.max(0, difference),
    listedExcess: Math.max(0, -difference),
  };
}

function listingMetadata(listings: readonly { capacity: number; free: number }[]) {
  // Without metadata the largest volume is the best available APFS reading.
  const primary = listings
    .filter(
      ({ capacity, free }) =>
        Number.isSafeInteger(capacity) &&
        capacity > 0 &&
        Number.isSafeInteger(free) &&
        free >= 0 &&
        free <= capacity,
    )
    .sort((a, b) => b.capacity - a.capacity)[0];
  if (!primary) throw new Error('No Total and Free values in this listing. Choose the full snapshot.');
  return {
    model: null,
    system: null,
    takenAt: 0,
    capacity: primary.capacity,
    free: primary.free,
    mounts: new Map<string, string>(),
    purgeEstimates: [],
  };
}
