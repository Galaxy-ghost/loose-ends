import { finding } from '../core/finding.ts';
import type { Phone } from '../core/phone.ts';
import { shares } from '../core/shares.ts';
import { APPS, pattern } from './patterns.ts';
import { CELLS, COLS, pieces, ROWS } from './pieces.ts';
import { place } from './place.ts';

export type Cloth = ReturnType<typeof weave>;
export interface MonthBand {
  month: number;
  start: number;
  stitches: number;
  by: Map<number, number>;
}
interface Knot {
  order: number;
  cell: number;
  part: number;
  same: boolean;
  seed: number;
}
interface Bobble {
  col: number;
  row: number;
  timeCol: number;
  timeRow: number;
  part: number;
  order: number;
  seed: number;
}
export const mulberry = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export function weave(phone: Phone) {
  const parts = pieces(phone);
  const lead = finding(phone);
  const focus = parts.findIndex((p) => p.id === lead?.deposit.id);
  const free = parts.length - 1;
  const owner = place(parts, focus),
    rand = mulberry(7);
  const yarns = parts.map(pattern);
  // Unpicking order: from the top row down, there and back again, the way knitting comes undone.
  // It starts at whichever end of the top row is nearer the middle, so the loose end is in reach.
  const lists = parts.map((): number[] => []);
  parts.forEach((p, k) => {
    const top = owner.indexOf(k),
      r0 = Math.floor(top / COLS);
    if (top < 0) return;
    const a = top % COLS;
    let b = a;
    while (b < COLS - 1 && owner[r0 * COLS + b + 1] === k) b++;
    p.flip = (r0 + (Math.abs(b - 25) < Math.abs(a - 25) ? 1 : 0)) % 2;
    for (let r = r0; r < ROWS; r++)
      for (let n = 0; n < COLS; n++) {
        const i = r * COLS + ((r + p.flip) % 2 ? COLS - 1 - n : n);
        if (owner[i] === k) lists[k].push(i);
      }
  });

  // Open the hole from its centre as the dye reaches the last rows.
  const hole = lists[free];
  const [x, y] = hole.reduce(
    ([x, y], i) => [x + (i % COLS) / hole.length, y + Math.floor(i / COLS) / hole.length],
    [0, 0],
  );
  const distance = (i: number) => Math.hypot((i % COLS) - x, (Math.floor(i / COLS) - y) * 1.6);
  hole.sort((a, b) => distance(a) - distance(b));
  const month = new Int32Array(CELLS).fill(-1),
    order = new Int32Array(CELLS);
  parts.forEach((p, k) => {
    const layers = new Map<number, number>();
    for (const d of p.members)
      for (const layer of d.months) {
        const m = layer.month;
        layers.set(m, (layers.get(m) ?? 0) + layer.bytes);
      }
    if (!layers.size) layers.set(0, p.bytes);
    const months = [...layers.keys()].sort((a, b) => b - a);
    const split = shares(
      p.stitches,
      months.map((m) => layers.get(m) ?? 0),
    );
    let n = 0;
    months.forEach((m, j) => {
      for (let s = 0; s < split[j]; s++, n++) {
        const i = lists[k][n];
        order[i] = n;
        month[i] = m;
      }
    });
  });
  const stitches = [...Array(CELLS).keys()].filter((i) => owner[i] !== free);
  const biggest = parts.map((p) => p.stitches);
  const dated = [...stitches].sort(
    (a, b) => month[b] - month[a] || biggest[owner[b]] - biggest[owner[a]] || order[a] - order[b],
  );
  const seatInTime = new Int32Array(CELLS);
  dated.forEach((i, n) => {
    seatInTime[i] = n + parts[free].stitches;
  });

  hole.forEach((cell, i) => {
    seatInTime[cell] = i;
  });
  const calendar: MonthBand[] = [];
  dated.forEach((i, n) => {
    const m = month[i],
      at = n + parts[free].stitches;
    let c = calendar[calendar.length - 1];
    if (!c || c.month !== m) {
      c = { month: m, start: at, stitches: 0, by: new Map() };
      calendar.push(c);
    }
    c.stitches++;
    c.by.set(owner[i], (c.by.get(owner[i]) || 0) + 1);
  });

  // Copies are a shape: n copies of one thing are n identical nubs, n different apps are n patches.
  const bundle = parts.findIndex((p) => p.id === 'app-bundles');
  const patch = new Map<number, string>();
  if (bundle >= 0)
    spread(lists[bundle], parts[bundle].members.length).forEach((i, n) => {
      patch.set(i, APPS[n % APPS.length]);
    });
  const knots: Knot[] = [],
    bobbles: Bobble[] = [];
  parts.forEach((p, k) => {
    if (!p.stitches) return;
    if (p.fate === 'stuck') {
      spread(lists[k], p.copies || Math.round(p.stitches / 26)).forEach((i) => {
        knots.push({ cell: i, order: order[i], part: k, same: !!p.copies, seed: rand() });
      });
    } else if (p.copies) {
      // More copies than stitches or fewer, they are always laid evenly along the wool.
      const count = Math.min(p.copies, p.stitches * 2);
      for (let n = 0; n < count; n++) {
        const at = ((n + 0.5) / count) * p.stitches,
          i = lists[k][Math.floor(at)],
          back = (Math.floor(i / COLS) + p.flip) % 2 ? -1 : 1;
        const t = seatInTime[i];
        bobbles.push({
          col: (i % COLS) + ((at % 1) - 0.5) * back,
          row: Math.floor(i / COLS),
          timeCol: (t % COLS) + (at % 1) - 0.5,
          timeRow: Math.floor(t / COLS),
          part: k,
          order: at,
          seed: rand(),
        });
      }
    }
  });

  const spec = stitches.map((i) => {
    const k = owner[i],
      c = i % COLS,
      r = Math.floor(i / COLS),
      yarn = yarns[k];
    const own = yarn.knit?.(c, r) || {};
    return {
      cell: i,
      timeCell: seatInTime[i],
      part: k,
      order: order[i],
      month: month[i],
      seed: rand(),
      type: own.type || yarn.type || 1,
      color: patch.get(i) || own.color || yarn.base,
    };
  });
  return {
    parts,
    free,
    owner,
    lists,
    stitches: spec,
    calendar,
    last: calendar[0]?.month ?? 0,
    knots,
    bobbles,
    finding: focus,
    month,
    order,
    seatInTime,
    yarn: yarns.map((y) => y.base),
  };
}

// n cells from a list, evenly apart: each pick is the cell furthest from those already chosen.
function spread(list: number[], n: number) {
  const far = new Float64Array(list.length).fill(1e9),
    out = [];
  let at = 0;
  for (let k = 0; k < Math.min(n, list.length); k++) {
    const p = list[at];
    out.push(p);
    let next = 0;
    list.forEach((q, j) => {
      const d = Math.hypot(
        (p % COLS) - (q % COLS),
        (Math.floor(p / COLS) - Math.floor(q / COLS)) * 0.85,
      );
      if (d < far[j]) far[j] = d;
      if (far[j] > far[next]) next = j;
    });
    at = next;
  }
  return out;
}
