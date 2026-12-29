import { Applications, displayName } from './containers.ts';
import type { Deposit, FileSample } from './phone.ts';
import { app, folderPlace, knownPlace, type Place } from './places.ts';

class Totals {
  bytes = 0;
  files = 0;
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
    const date = new Date(writtenAt * 1000);
    const month = date.getUTCFullYear() * 12 + date.getUTCMonth();
    this.months.set(month, (this.months.get(month) ?? 0) + bytes);
    this.sample(path, bytes, writtenAt);
  }

  merge(other: Totals) {
    this.bytes += other.bytes;
    this.files += other.files;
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
      months: Array.from(this.months, ([month, bytes]) => ({ month, bytes })).sort(
        (a, b) => a.month - b.month,
      ),
      largest: this.largest,
      ...(this.copies.size ? { copies: this.copies.size } : {}),
    };
  }
}

interface Bucket {
  resolve: () => Place;
  totals: Totals;
  purgeable: boolean;
}

export function deposits() {
  const apps = new Applications();
  const buckets = new Map<string, Bucket>();

  function classify(path: string) {
    const discarded =
      /\/Library\/Caches\/com\.apple\.cache_delete\/com\.apple\.CacheDeleteAppContainerCaches\.discardedCaches\/([^/]+)\/([^/]+)/.exec(
        path,
      );
    if (discarded) {
      const [, copy, raw] = discarded;
      const key = `discarded:${raw}`;
      return {
        key,
        copy,
        resolve: (): Place => {
          const name = displayName(raw, apps.names);
          return {
            id: key,
            title: `${name} discarded caches`,
            bar: 'system-data',
            owner: app(name, raw.includes('.') ? raw : null),
            fate: 'stuck',
            remedy: 'erase-restore',
          };
        },
      };
    }
    const match = apps.match(path);
    if (
      match?.container &&
      !/\/(PRBPosterExtensionDataStore|com\.apple\.(PosterBoard|mobilesafari|Music))\//i.test(path)
    )
      return { key: match.key, resolve: () => apps.place(match.container, match.cache) };
    const place = match?.place ?? knownPlace(path) ?? folderPlace(path);
    return { key: place.id, resolve: () => place };
  }

  function add(path: string, bytes: number, writtenAt: number, purgeable: boolean) {
    const source = classify(path);
    if (!bytes && path.endsWith('/')) return;
    const key = source.key + (purgeable ? ':purgeable' : '');
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { resolve: source.resolve, totals: new Totals(), purgeable };
      buckets.set(key, bucket);
    }
    bucket.totals.add(path, bytes, writtenAt);
    if (source.copy) bucket.totals.copies.add(source.copy);
  }

  function finish() {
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
    return {
      deposits: Array.from(groups.values(), ({ totals, place }) => totals.deposit(place)).sort(
        (a, b) => b.bytes - a.bytes,
      ),
      unnamedContainers: apps.unnamed(),
    };
  }
  return { add, finish };
}
