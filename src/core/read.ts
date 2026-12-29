import { archive } from './archive.ts';
import { deposits } from './deposits.ts';
import { SnapshotError } from './input.ts';
import { readListing } from './listing.ts';
import { metadata, plist } from './metadata.ts';
import type { Phone } from './phone.ts';
import { system } from './places.ts';
import { shares } from './shares.ts';

export interface Progress {
  readonly listing: string;
  readonly rows: number;
  readonly bytes: number;
}

export async function readSnapshot(
  blob: Blob,
  onProgress: (progress: Progress) => void,
): Promise<Phone> {
  const account = deposits();
  let info: Awaited<ReturnType<typeof plist>> | undefined;
  const listings = new Map<string, Awaited<ReturnType<typeof readListing>>>();
  let fileCount = 0,
    skippedRows = 0;
  let bytes = 0,
    rows = 0,
    listingName = '';
  const report = (read: number) => {
    bytes = read;
    onProgress({ listing: listingName, rows, bytes });
  };
  for await (const entry of archive(blob, report)) {
    const { name } = entry;
    if (name === 'metadata.plist') {
      if (info !== undefined) throw new SnapshotError('several');
      info = await plist(entry);
    } else if (name.endsWith('.fslisting')) {
      if (listings.has(name)) throw new SnapshotError('several');
      listingName = name;
      const listing = await readListing(name, entry.chunks, account.add, (n) => {
        rows = fileCount + n;
        report(bytes);
      });
      listings.set(name, listing);
      fileCount += listing.rows;
      skippedRows += listing.skipped;
    }
  }
  if (!listings.size && !info?.Volumes) throw new SnapshotError('wrong');
  if (info === null) throw new SnapshotError('broken');
  if (skippedRows > 100 && skippedRows * 100 > fileCount + skippedRows)
    throw new SnapshotError('version');
  const { mounts, ...device } = info ? metadata(info) : listingMetadata([...listings.values()]);
  for (const name of mounts.keys()) if (!listings.has(name)) throw new SnapshotError('broken');
  if (!listings.size) throw new SnapshotError('version');
  const volumes = Array.from(listings.values(), ({ name, rows, bytes, used }) => ({
    name,
    rows,
    bytes,
    used: Number.isSafeInteger(used) && used >= 0 ? used : null,
    mount: mounts.get(name) ?? null,
  }));
  // iOS lists its own firmware through several mounts that share blocks, up to three times
  // over. Nobody can delete those files, so trust what the volume says it occupies.
  const repeated = volumes
    .filter(({ mount }) => mount !== null && mount !== '/' && !mount.startsWith('/private/var'))
    .reduce((total, { bytes, used }) => total + Math.max(0, bytes - (used ?? bytes)), 0);
  const settled = account
    .finish()
    .map((deposit) => {
      if (deposit.id !== system.id || !repeated) return deposit;
      const bytes = Math.max(0, deposit.bytes - repeated);
      const split = shares(
        bytes,
        deposit.months.map((m) => m.bytes),
      );
      const months = deposit.months.map(({ month }, i) => ({ month, bytes: split[i] }));
      return { ...deposit, bytes, months };
    })
    .sort((a, b) => b.bytes - a.bytes);
  const difference =
    device.capacity - device.free - settled.reduce((total, deposit) => total + deposit.bytes, 0);
  return {
    ...device,
    deposits: settled,
    fileCount,
    skippedRows,
    volumes,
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
  if (!primary) throw new SnapshotError('version');
  return {
    model: null,
    system: null,
    takenAt: 0,
    capacity: primary.capacity,
    free: primary.free,
    mounts: new Map<string, string>(),
  };
}
