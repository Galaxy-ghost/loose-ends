import type { Phone } from './phone.ts';

export type Summary = ReturnType<typeof summarize>;

// A folder ID can contain a whole path. Store an opaque key even for bare filenames.
export function summaryId(id: string) {
  let a = 17,
    b = 23;
  for (const ch of id) {
    a = Math.imul(a, 31) + ch.charCodeAt(0);
    b = Math.imul(b, 131) + ch.charCodeAt(0);
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}

export function summarize({ model, capacity, free, takenAt, deposits }: Phone) {
  return {
    model,
    capacity,
    free,
    takenAt,
    deposits: deposits.map(({ id, title, bytes, bar }) => ({
      id: summaryId(id),
      bytes,
      title: id.replace(/:purgeable$/, '').includes(':')
        ? bar === 'apps'
          ? 'An app'
          : 'Other iOS files'
        : title,
    })),
  };
}
