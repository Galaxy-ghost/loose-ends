import { archive } from './archive.ts';
import { deposits } from './deposits.ts';
import { readListing } from './listing.ts';
import { appSizes, metadata, plist } from './metadata.ts';
import type { AppSize, Phone, Volume } from './phone.ts';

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
  const listings = new Map<string, Omit<Volume, 'mount'>>();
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
  if (!info || !listings.size)
    throw new Error('Choose a FilesystemMeta archive with metadata.plist and .fslisting files.');
  const { mounts, ...device } = info;
  for (const name of mounts.keys())
    if (!listings.has(name)) throw new Error(`The snapshot is missing ${name}.`);
  const volumes = Array.from(listings.values(), (listing) => ({
    ...listing,
    mount: mounts.get(listing.name) ?? null,
  }));
  const listed = volumes.reduce((total, volume) => total + volume.bytes, 0);
  return {
    ...device,
    ...account.finish(),
    fileCount,
    volumes,
    appSizes: sizes,
    unexplained: device.capacity - device.free - listed,
  };
}
