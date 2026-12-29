import { patternId, zig } from './patterns.ts';
import { CELLS, COLS, type Piece, ROWS } from './pieces.ts';

// Where each piece of wool wants to sit (0..1 across, 0..1 down). Hot wool is spread through the
// reach of a thumb, dead weight sits between it.
const SEATS: Record<string, number[]> = {
  photos: [0.3, 0.74],
  messages: [0.76, 0.45],
  'airpods-firmware': [0.36, 0.335],
  'gphotos-discarded': [0.93, 0.335],
  'music-fragments': [0.82, 0.225],
  wallpapers: [0.5, 0.52],
  spotlight: [0.12, 0.5],
  intelligence: [0.18, 0.17],
  instagram: [0.9, 0.66],
  tiktok: [0.5, 0.2],
  whatsapp: [0.9, 0.57],
  'app-bundles': [0.74, 0.79],
  safari: [0.52, 0.455],
  voices: [0.1, 0.03],
  logs: [0.93, 0.03],
  'maps-caches': [0.1, 0.6],
  iconcache: [0.6, 0.62],
  databases: [0.58, 0.02],
  free: [0.63, 0.115],
};

// Share of free space above which the phone reads as unfinished knitting.
const WORN = 0.12;

// Every region gets exactly its share of cells: a weighted Voronoi whose weights are nudged until
// the counts are nearly right, then single cells are handed along the borders until they are exact.
export function place(parts: Piece[], focus: number) {
  const owner = new Int16Array(CELLS).fill(-1);
  const hem = parts.findIndex((p) => p.id === 'ios');
  const byDepth = [...Array(CELLS).keys()].sort(
    (a, b) => Math.floor(b / COLS) + zig(b % COLS) - (Math.floor(a / COLS) + zig(a % COLS)),
  );
  if (hem >= 0)
    byDepth.slice(0, parts[hem].stitches).forEach((i) => {
      owner[i] = hem;
    });

  // A nearly full phone has a hole worn in it. With more room than that the knitting is simply
  // unfinished: it stands on the hem and everything above it is open.
  const sky = parts.findIndex((p) => p.fate === 'free');
  const unfinished = parts[sky].stitches > CELLS * WORN;
  if (unfinished) {
    const top = byDepth.slice(CELLS - parts[sky].stitches);
    for (const i of top) owner[i] = sky;
  }

  const cells = [...Array(CELLS).keys()].filter((i) => owner[i] < 0);
  const others = parts
    .map((_, k) => k)
    .filter((k) => k !== hem && parts[k].stitches > 0 && !(unfinished && k === sky));
  if (!others.length) return owner;
  const floor = ROWS - (hem < 0 ? 0 : parts[hem].stitches) / COLS;
  const ceiling = unfinished ? parts[sky].stitches / COLS : 0;
  const seat = positions(parts, focus).map(([x, y]) =>
    unfinished ? [x, ceiling + (y / (ROWS * 0.85)) * (floor - ceiling)] : [x, y],
  );
  const weight = parts.map((p) => Math.sqrt(p.stitches) * 0.5);
  const cost = (i: number, k: number) => {
    const c = i % COLS,
      r = Math.floor(i / COLS);
    const dx = Math.abs(c + 0.5 - seat[k][0]) * 0.8,
      dy = Math.abs(r + 0.5 + zig(c) - 3 - seat[k][1]) * 1.05;
    return Math.hypot(dx, dy) * 0.55 + (dx + dy) * 0.45 - weight[k];
  };
  const lift = Array.from({ length: COLS }, (_, c) => zig(c));
  const count = new Float64Array(parts.length),
    n = others.length;
  for (let pass = 0; pass < 140; pass++) {
    count.fill(0);
    const sx = new Float64Array(parts.length),
      sy = new Float64Array(parts.length);
    for (const i of cells) {
      let best = others[0],
        low = Infinity;
      const x = (i % COLS) + 0.5,
        y = ((i / COLS) | 0) + 0.5 + lift[i % COLS] - 3;
      for (let j = 0; j < n; j++) {
        const k = others[j],
          dx = Math.abs(x - seat[k][0]) * 0.8,
          dy = Math.abs(y - seat[k][1]) * 1.05;
        const v = Math.sqrt(dx * dx + dy * dy) * 0.55 + (dx + dy) * 0.45 - weight[k];
        if (v < low) {
          low = v;
          best = k;
        }
      }
      owner[i] = best;
      count[best]++;
      sx[best] += x;
      sy[best] += y;
    }
    const step = pass < 100 ? 1 : 0.35;
    for (const k of others) {
      weight[k] += step * 0.5 * (Math.sqrt(parts[k].stitches) - Math.sqrt(count[k]));
      if (count[k] && pass < 85) {
        seat[k][0] += (sx[k] / count[k] - seat[k][0]) * 0.1;
        seat[k][1] += (sy[k] / count[k] - seat[k][1]) * 0.1;
      }
    }
  }
  settle(owner, parts, others, cost);
  return owner;
}

const around = (i: number) => {
  const c = i % COLS,
    r = Math.floor(i / COLS),
    out = [];
  if (c) out.push(i - 1);
  if (c < COLS - 1) out.push(i + 1);
  if (r) out.push(i - COLS);
  if (r < ROWS - 1) out.push(i + COLS);
  return out;
};

function settle(
  owner: Int16Array,
  parts: Piece[],
  movable: number[],
  cost: (i: number, k: number) => number,
) {
  const need = parts.map((p, k) => p.stitches - owner.reduce((n, o) => n + Number(o === k), 0));
  for (let guard = 0; guard < 4000; guard++) {
    const from = need.findIndex((n) => n < 0);
    if (from < 0) return;
    const link = new Map<number, { price: number; i: number }>();
    owner.forEach((o, i) => {
      if (!movable.includes(o)) return;
      for (const j of around(i)) {
        const q = owner[j];
        if (q === o || !movable.includes(q)) continue;
        const same = around(i).filter((n) => owner[n] === q).length;
        const price = cost(i, q) - cost(i, o) - same * 0.8,
          key = o * 64 + q,
          seen = link.get(key);
        if (!seen || price < seen.price) link.set(key, { price, i });
      }
    });
    const back = new Map<number, number>([[from, -1]]),
      queue = [from];
    let to = -1;
    while (queue.length && to < 0) {
      const k = queue.shift() ?? from;
      for (const q of movable)
        if (!back.has(q) && link.has(k * 64 + q)) {
          back.set(q, k);
          queue.push(q);
          if (need[q] > 0) {
            to = q;
            break;
          }
        }
    }

    // A tiny region may not win even one cell, or the hem may divide the remaining cells.
    if (to < 0) {
      to = need.findIndex((n) => n > 0);
      let best = -1,
        low = Infinity;
      owner.forEach((o, i) => {
        if (o !== from) return;
        const price = cost(i, to) - cost(i, from);
        if (price < low) {
          low = price;
          best = i;
        }
      });
      owner[best] = to;
    } else {
      let q = to;
      while (q !== from) {
        const prev = back.get(q);
        const edge = prev === undefined ? undefined : link.get(prev * 64 + q);
        if (!edge || prev === undefined) throw new Error('Missing border');
        owner[edge.i] = q;
        q = prev;
      }
    }
    need[from]++;
    need[to]--;
  }
  throw new Error('The knitting could not be laid out.');
}

function positions(parts: Piece[], focus: number) {
  const anchors = parts.map((p) => SEATS[patternId(p.id)]);
  const taken = anchors.filter(Boolean);
  const options = Array.from({ length: 35 }, (_, i) => [
    0.1 + 0.2 * (i % 5),
    0.05 + 0.12 * Math.floor(i / 5),
  ]);
  return parts.map((p, k) => {
    let anchor = anchors[k];
    if (!anchor) {
      const score = ([x, y]: number[]) =>
        Math.min(...taken.map(([a, b]) => Math.hypot(x - a, (y - b) * 2))) -
        (p.fate === 'pour' || p.fate === 'stuck' ? Math.abs(y - 0.41) * 0.55 : 0);
      anchor = k === focus ? [0.4, 0.36] : options.reduce((a, b) => (score(a) > score(b) ? a : b));
      taken.push(anchor);
    }
    return [anchor[0] * COLS, anchor[1] * ROWS];
  });
}
