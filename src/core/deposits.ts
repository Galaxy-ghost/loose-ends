import { Applications } from './containers.ts';
import { MAX_GROUPS } from './input.ts';
import type { Deposit, FileSample } from './phone.ts';
import { app, folderPlace, knownPlace, type Place } from './places.ts';

class Totals {
  bytes = 0;
  files = 0;
  firstWrite = Infinity;
  months = new Map<number, number>();
  largest: FileSample[] = [];
  copies = new Set<string>();

  sample(path: string, bytes: number, writtenAt: number) {
    if (this.largest.length === 8 && bytes <= this.largest[7].bytes) return;
    // Detach the path from the decoded listing chunk that contains it.
    this.largest.push({ path: ` ${path}`.slice(1), bytes, writtenAt });
    this.largest.sort((a, b) => b.bytes - a.bytes);
    if (this.largest.length > 8) this.largest.pop();
  }

  add(path: string, bytes: number, writtenAt: number) {
    this.bytes += bytes;
    this.files++;
    if (!bytes) return;
    this.firstWrite = Math.min(this.firstWrite, writtenAt);
    const date = new Date(writtenAt * 1000);
    const month = writtenAt ? date.getUTCFullYear() * 12 + date.getUTCMonth() : 0;
    this.months.set(month, (this.months.get(month) ?? 0) + bytes);
    this.sample(path, bytes, writtenAt);
  }

  merge(other: Totals) {
    this.bytes += other.bytes;
    this.files += other.files;
    this.firstWrite = Math.min(this.firstWrite, other.firstWrite);
    for (const [month, bytes] of other.months)
      this.months.set(month, (this.months.get(month) ?? 0) + bytes);
    for (const file of other.largest) this.sample(file.path, file.bytes, file.writtenAt);
    for (const copy of other.copies) this.copies.add(copy);
  }

  deposit(place: Place): Deposit {
    return {
      ...place,
      bytes: this.bytes,
      files: this.files,
      firstWrite: this.firstWrite,
      months: Array.from(this.months, ([month, bytes]) => ({ month, bytes })).sort(
        (a, b) => a.month - b.month,
      ),
      largest: this.largest,
      copies: this.copies.size || null,
    };
  }
}

interface Bucket {
  resolve: () => Place;
  totals: Totals;
  purgeable: boolean;
}

const otherFiles: Place = {
  id: 'other-files',
  title: 'Other files',
  bar: 'system-data',
  owner: { kind: 'ios' },
  fate: 'keep',
  remedy: null,
};
const otherApps: Place = {
  ...otherFiles,
  id: 'other-apps',
  title: 'Other app files',
  bar: 'apps',
  owner: app('other apps', null),
};

// The listing never names the accessory. The only fault known to pile up copies saves the
// 18 MB AirPods Pro 3 update 9B47, so match its size and its repeats and nothing looser.
function matchesAirpodsBug(copies: readonly Bucket[]) {
  const { bytes } = copies[0].totals.largest[0];
  return copies.length >= 10 && bytes >= 16_000_000 && bytes <= 20_000_000;
}

export function deposits() {
  const apps = new Applications();
  const buckets = new Map<string, Bucket>();

  function classify(path: string): { key: string; copy?: string; resolve: () => Place } {
    const discarded =
      /\/Library\/Caches\/com\.apple\.cache_delete\/com\.apple\.CacheDeleteAppContainerCaches\.discardedCaches\/([^/]+)\/([^/]+)/.exec(
        path,
      );
    if (discarded) {
      const [, copy, raw] = discarded;
      const key = `discarded:${raw}`;
      return {
        key: `${key}/${copy}`,
        copy,
        resolve: (): Place => {
          const name = apps.displayName(raw);
          return {
            id: key,
            title: `${name} discarded caches`,
            bar: 'system-data',
            owner: app(name, raw.includes('.') ? raw : null),
            fate: 'stuck',
            remedy: 'discarded-caches',
          };
        },
      };
    }
    const match = apps.match(path);
    if (match?.resolve) return match;
    const known = knownPlace(path);
    if (match?.container && !known?.remedy)
      return { key: match.key, resolve: () => apps.place(match.container, match.cache) };
    const place = known ?? folderPlace(path);
    const copy =
      place.id === 'airpods-firmware' ? path.split('/uarpd/assets/')[1].split('/', 1)[0] : undefined;
    return { key: copy ? `${place.id}:${copy}` : place.id, copy, resolve: () => place };
  }

  function add(path: string, bytes: number, writtenAt: number, purgeable: boolean) {
    const source = classify(path);
    if (!bytes && path.endsWith('/')) return;
    const suffix = purgeable ? ':purgeable' : '';
    let { key, resolve, copy } = source;
    key += suffix;
    // Fixed places, including the iOS hem, can still appear after the limit.
    if (buckets.size >= MAX_GROUPS && source.key.includes(':') && !buckets.has(key)) {
      const other = resolve().bar === 'apps' ? otherApps : otherFiles;
      key = other.id + suffix;
      resolve = () => other;
      copy = undefined;
    }
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { resolve, totals: new Totals(), purgeable };
      buckets.set(key, bucket);
    }
    bucket.totals.add(path, bytes, writtenAt);
    if (copy) bucket.totals.copies.add(copy);
  }

  function finish() {
    // Accessory updates share this location. Compare the largest payload in each folder
    // so unrelated downloads and sidecars do not inflate the repeated update count.
    const firmware = new Map<string, Bucket[]>();
    for (const [key, bucket] of buckets) {
      if (!key.startsWith('airpods-firmware:')) continue;
      const file = bucket.totals.largest[0];
      if (!file) continue;
      const signature = `${file.bytes}/${file.path.split('/').pop()}`;
      const matching = firmware.get(signature) ?? [];
      matching.push(bucket);
      firmware.set(signature, matching);
    }
    for (const group of firmware.values()) {
      if (matchesAirpodsBug(group)) continue;
      for (const bucket of group) {
        bucket.totals.copies.clear();
        bucket.resolve = () => ({
          id: 'accessory-updates',
          title: 'Accessory updates',
          bar: 'system-data',
          fate: 'keep',
          owner: { kind: 'ios' },
          remedy: null,
        });
      }
    }

    // Ownership clues often occur after the files, and two containers can share a bundle.
    const groups = new Map<string, { place: Place; totals: Totals }>();
    for (const bucket of buckets.values()) {
      if (!bucket.totals.bytes) continue;
      const base = bucket.resolve();
      const place: Place = bucket.purgeable
        ? {
            ...base,
            id: `${base.id}:purgeable`,
            title: `${base.title} (purgeable)`,
            fate: 'melt',
            remedy: null,
          }
        : base;
      const existing = groups.get(place.id);
      if (existing) existing.totals.merge(bucket.totals);
      else groups.set(place.id, { place, totals: bucket.totals });
    }
    return Array.from(groups.values(), ({ totals, place }) => totals.deposit(place));
  }
  return { add, finish };
}
