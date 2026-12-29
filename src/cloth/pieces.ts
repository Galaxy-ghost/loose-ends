import { finding } from '../core/finding.ts';
import type { Bar, Deposit, Fate, Phone } from '../core/phone.ts';

export const COLS = 50,
  ROWS = 128,
  CELLS = COLS * ROWS,
  MAX_PARTS = 24;
export interface Piece {
  id: string;
  title: string;
  fate: Fate | 'free';
  bytes: number;
  members: Deposit[];
  copies: number | null;
  stitches: number;
  flip: number;
}

export function shares(total: number, weights: number[]) {
  const sum = weights.reduce((n, value) => n + value, 0);
  const exact = weights.map((w) => (sum ? (total * w) / sum : 0));
  const counts = exact.map(Math.floor);
  const ranked = weights.map((_, k) => k).sort((a, b) => exact[b] - counts[b] - (exact[a] - counts[a]));
  const remainder = total - counts.reduce((n, x) => n + x, 0);
  for (const k of ranked.slice(0, remainder)) counts[k]++;
  return counts;
}

const labels: Record<Bar, string> = {
  ios: 'iOS files',
  'system-data': 'system files',
  apps: 'app data',
  media: 'media',
};
const leftovers: Record<Fate, (label: string) => string> = {
  keep: (label) => `Other ${label}`,
  pour: (label) => `Other ${label} you can clear`,
  melt: (label) => `Other ${label} iOS can clear`,
  stuck: (label) => `Other ${label} that are stuck`,
};
function piece(
  id: string,
  title: string,
  fate: Piece['fate'],
  bytes: number,
  members: Deposit[],
): Piece {
  return {
    id,
    title,
    fate,
    bytes,
    members,
    copies: members.length === 1 ? members[0].copies : null,
    stitches: 0,
    flip: 0,
  };
}

function group(members: Deposit[]) {
  const first = members[0];
  if (members.length === 1) return piece(first.id, first.title, first.fate, first.bytes, members);
  const bundles = members.every((d) => d.id.startsWith('bundle:'));
  const id = bundles ? 'app-bundles' : `other:${first.bar}:${first.fate}`;
  const title = bundles ? `${members.length} other apps` : leftovers[first.fate](labels[first.bar]);
  return piece(
    id,
    title,
    first.fate,
    members.reduce((sum, d) => sum + d.bytes, 0),
    members,
  );
}

export function pieces(phone: Phone) {
  const lead = finding(phone)?.deposit;
  const freeCount = Math.round((CELLS * phone.free) / phone.capacity);
  const used = CELLS - freeCount;
  const budget = MAX_PARTS - 1 - Number(phone.unexplained > 0);
  const listed = phone.capacity - phone.free + phone.listedExcess;
  const keep: Deposit[] = [];
  const buckets = new Map<string, Set<Deposit>>();
  for (const d of phone.deposits) {
    // Keep the Music cache out of groups whose last resort is erasing the phone.
    if (d === lead || d.id === 'ios' || (d.fate === 'stuck' && !d.remedy)) {
      keep.push(d);
      continue;
    }
    const key = d.bar + d.fate;
    const bucket = buckets.get(key) ?? new Set();
    bucket.add(d);
    buckets.set(key, bucket);
  }
  // Reserve a piece for every remaining bar/fate pair. Give thumb-sized loose ends first pick.
  const priority = (d: Deposit) => Number(d.fate === 'pour' || d.fate === 'stuck');
  for (const d of [...phone.deposits].sort((a, b) => priority(b) - priority(a) || b.bytes - a.bytes)) {
    if (keep.length + buckets.size >= budget) break;
    if (d.bytes * used < listed * 16) continue;
    const bucket = buckets.get(d.bar + d.fate);
    if (!bucket || bucket.size < 2 || !bucket.delete(d)) continue;
    keep.push(d);
  }
  const parts = [
    ...keep.map((d) => group([d])),
    ...Array.from(buckets.values(), (set) => group([...set])),
  ];
  if (phone.unexplained)
    parts.push(piece('unexplained', 'Unidentified space', 'keep', phone.unexplained, []));
  const counts = shares(
    used,
    parts.map((p) => p.bytes),
  );
  // Sub-stitch groups remain inspectable in the list. Keep the finding visible whenever there is room.
  const focus = parts.findIndex((p) => p.id === lead?.id);
  for (const [k, p] of parts.entries()) {
    if (!p.bytes || counts[k] || (k !== focus && p.id !== 'unexplained' && p.id !== 'ios')) continue;
    const donor = counts.indexOf(Math.max(...counts));
    if (counts[donor] > 1) {
      counts[donor]--;
      counts[k]++;
    }
  }
  parts.forEach((p, k) => {
    p.stitches = counts[k];
  });
  const free = piece('free', 'Free space', 'free', phone.free, []);
  free.stitches = freeCount;
  parts.push(free);
  return parts;
}
