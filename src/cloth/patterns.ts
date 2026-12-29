import type { Piece } from './pieces.ts';

const KNIT = 1,
  PURL = -1;
const tri = (x: number) => Math.abs((((x % 1) + 1) % 1) - 0.5) * 2;
export const zig = (c: number) => tri(c / 25) * 5.5 + tri(c / 12.5 + 0.25) * 1.2;

const chart = (rows: string[]) => (c: number, r: number) =>
  rows[((r % rows.length) + rows.length) % rows.length][
    ((c % rows[0].length) + rows[0].length) % rows[0].length
  ];
const SUMMIT = chart([
  '..............',
  '...........oo.',
  '...........oo.',
  '....x.........',
  '...xxx........',
  '..xxxxx...x...',
  '.xxxxxxx.xxx..',
  'xxxxxxxxxxxxxx',
  '..............',
  '#.#.#.#.#.#.#.',
  '..............',
]);
const BUBBLE = chart([
  '................',
  '..xxxxx.........',
  '.xxxxxxx........',
  '.x.x.x.x........',
  '.xxxxxxx........',
  '..xxxxx.........',
  '..xx............',
  '..x.......xxxxx.',
  '.........xxxxxxx',
  '.........x.x.x.x',
  '.........xxxxxxx',
  '..........xxxxx.',
  '.............xx.',
  '..............x.',
]);
const TICKS = chart([
  '.......x..x',
  '......x..x.',
  'x..x.x..x..',
  '.xx.xxx....',
  '.x...x.....',
  '...........',
  '...........',
]);
const ICON = chart(['.xxx.', 'xxxxx', 'xx.xx', 'xxxxx', '.xxx.', '.....']);
const MORSE = chart([
  'x.xxx.x.xxx...xx',
  '................',
  'xxx.xxx.x..x.x..',
  '................',
  'x.x.x.xxx.xxx.x.',
  '................',
]);

// Wool. Colour says fate first and owner second:
// deep calm dyes are kept, hot dyes can be pulled, pale mohair goes by itself, felted soot is stuck.
export const APPS = ['#e8c15a', '#d9684f', '#7fb3d8', '#cf8fb8', '#8ec07a', '#efe6d2'];
interface Pattern {
  base: string;
  type?: number;
  knit?: (c: number, r: number) => { type?: number; color?: string } | false | null | undefined;
}
const YARN: Record<string, Pattern> = {
  ios: { base: '#182a72', knit: (c) => ({ type: c % 4 < 2 ? KNIT : PURL }) },
  photos: {
    base: '#0b5a4a',
    knit: (c, r) =>
      ({ x: { color: '#1f8a6c' }, o: { color: '#f2c14b' }, '#': { color: '#7fc4a0' } })[SUMMIT(c, r)],
  },
  whatsapp: { base: '#12663a', knit: (c, r) => TICKS(c, r) === 'x' && { color: '#8fd6a0' } },
  'app-bundles': { base: '#2c2a78' },
  spotlight: { base: '#0e4a66', knit: (c, r) => (c + r) % 6 < 2 && { color: '#1a6c8c', type: PURL } },
  databases: {
    base: '#3a2468',
    knit: (c, r) => (c % 4 === 0 || r % 4 === 0) && { type: PURL, color: '#553a8c' },
  },
  messages: { base: '#f03a1f', knit: (c, r) => BUBBLE(c, r) === 'x' && { color: '#ff8d66' } },
  wallpapers: {
    base: '#ff4f8b',
    knit: (c, r) => ({
      color: ['#ff3f86', '#ff5f7a', '#ff7f5e', '#ff9f45', '#ffbf4a', '#ff9f45', '#ff7f5e', '#ff5f7a'][
        (((r + Math.round(zig(c))) % 8) + 8) % 8
      ],
    }),
  },
  intelligence: {
    base: '#ffb000',
    knit: (c, r) => {
      const d = Math.abs((c % 12) - 6) + Math.abs((r % 12) - 6);
      return d === 6 ? { color: '#fff0a8' } : d < 2 ? { color: '#ff6f00' } : null;
    },
  },
  instagram: {
    base: '#e3177a',
    knit: (c, r) => ((c + r) % 8 === 0 || (c - r + 800) % 8 === 0 ? { color: '#ff8a2b' } : null),
  },
  tiktok: {
    base: '#00b3b0',
    knit: (c, r) => {
      const d = (c + Math.floor(r / 2) * 1 + 100) % 9;
      return d === 0 ? { color: '#ff2f57' } : d === 2 ? { color: '#d8fff6' } : null;
    },
  },
  safari: { base: '#1f93ff', knit: (c, r) => (c * 3 + r * 5) % 11 === 0 && { color: '#ffffff' } },
  voices: {
    base: '#cdbdf0',
    knit: (c, r) =>
      Math.abs((r % 14) - 7) < 1 + 5 * Math.abs(Math.sin(c * 1.9)) * Math.abs(Math.sin(c * 0.37)) &&
      c % 2
        ? { color: '#a48ce0' }
        : null,
  },
  logs: { base: '#d3dccb', knit: (c, r) => MORSE(c, r) === 'x' && { color: '#93a88a' } },
  'maps-caches': {
    base: '#f3c9cf',
    knit: (c, r) =>
      Math.floor(Math.hypot(c - 3, (r - 80) * 0.85) + Math.sin(c * 0.6)) % 4 === 0 && {
        color: '#d98f9f',
      },
  },
  'airpods-firmware': { base: '#e9eef4' },
  'gphotos-discarded': { base: '#33282b', type: PURL },
  'music-fragments': {
    base: '#4a2a38',
    knit: (c, r) => (r + Math.floor(c / 3) * 2) % 5 < 2 && { color: '#6b4352', type: PURL },
  },
  iconcache: { base: '#3d3f47', knit: (c, r) => ICON(c, r) === 'x' && { color: '#737784' } },
};

const DYES = {
  keep: ['#1d5b6e', '#5a2a5e', '#23306e', '#17594a', '#6b3a2e', '#3f4a1f'],
  pour: ['#ff5a36', '#ff7ab0', '#ffc53a', '#27c4b0', '#3f9dff'],
  melt: ['#d8cdf2', '#d6e2d0', '#f5d6d2', '#cfe3ea'],
  stuck: ['#463036', '#3a3d46', '#4a3d2c'],
};
const hash = (t: string) =>
  [...t].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
export function patternId(id: string) {
  switch (id.toLowerCase()) {
    case 'applications:com.burbn.instagram:cache':
      return 'instagram';
    case 'applications:com.zhiliaoapp.musically:cache':
      return 'tiktok';
    case 'applications:net.whatsapp.whatsapp:data':
      return 'whatsapp';
    case 'discarded:google photos':
    case 'discarded:com.google.photos':
    case 'discarded:com.google.photos.ios':
      return 'gphotos-discarded';
    default:
      return id.replace(/:purgeable$/, '');
  }
}

export function pattern({ id, fate }: Pick<Piece, 'id' | 'fate'>): Pattern {
  if (fate === 'free') return { base: '#ffffff' };
  if (id === 'unexplained') return { base: '#d9ccb4' };
  const known = YARN[patternId(id)];
  if (known) return known;
  const h = hash(id),
    dyes = DYES[fate],
    base = dyes[h % dyes.length],
    n = parseInt(base.slice(1), 16);
  const pale =
    '#' +
    [16, 8, 0]
      .map((b) =>
        Math.round(((n >> b) & 255) * 0.62 + 255 * 0.38)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');
  const charts: ((c: number, r: number) => boolean)[] = [
    (c, r) => (c + r) % 7 === 0,
    (c, r) => r % 6 === 0 && c % 2 === 0,
    (c, r) => (c * 2 + r * 3) % 13 === 0,
    (c, r) => Math.abs((c % 10) - 5) === r % 6,
  ];
  const on = charts[(h >>> 8) % charts.length];
  return { base, knit: (c, r) => on(c, r) && { color: pale } };
}
