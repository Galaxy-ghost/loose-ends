import { APPS, pattern } from './patterns.ts';
import { CELLS, COLS, ROWS } from './pieces.ts';
import type { Fabric } from './render.ts';
import { UNDYED } from './shaders.ts';
import { type Cloth, mulberry } from './weave.ts';

const KNIT = 1;
export function beforeOpening(cloth: Cloth): Fabric {
  const seed = mulberry(11);
  const holes = cloth.lists[cloth.free].map((cell, order) => ({
    cell,
    timeCell: order,
    part: cloth.free,
    order,
    month: -1,
    seed: seed(),
    type: KNIT,
    color: UNDYED,
  }));
  return { ...cloth, stitches: cloth.stitches.concat(holes) };
}
// A bare sheet of undyed wool, for while a file is being read.
export function blank(): Fabric {
  const rand = mulberry(11),
    all = [...Array(CELLS).keys()];
  return {
    stitches: all.map((i) => ({
      cell: i,
      timeCell: i,
      part: 0,
      order: 0,
      month: 0,
      seed: rand(),
      type: KNIT,
      color: UNDYED,
    })),
    knots: [],
    bobbles: [],
    last: 0,
  };
}

// Swatches: every piece as its own small rectangle, laid out in one sheet so that one picture holds them all.
export function swatches(cloth: Cloth, wide: number, tall: number, across: number) {
  const rand = mulberry(5),
    out: Fabric & { seats: { x0: number; y0: number }[] } = {
      stitches: [],
      knots: [],
      bobbles: [],
      last: 0,
      seats: [],
    };
  cloth.parts.forEach((p, k) => {
    if (k === cloth.free) return;
    const x0 = 1 + (k % across) * (wide + 2),
      y0 = 1 + Math.floor(k / across) * (tall + 2),
      yarn = pattern(p);
    out.seats[k] = { x0, y0 };
    for (let r = 0; r < tall; r++)
      for (let c = 0; c < wide; c++) {
        const own = yarn.knit?.(c, r) || {},
          cell = (y0 + r) * COLS + x0 + c;
        const patch =
          p.id === 'app-bundles' && (c * 3 + r * 5) % 11 === 0 ? APPS[(c + r * 2) % APPS.length] : null;
        out.stitches.push({
          cell,
          timeCell: cell,
          part: k,
          order: 1e3,
          month: 0,
          seed: rand(),
          type: own.type || yarn.type || KNIT,
          color: patch || own.color || yarn.base,
        });
        if (p.fate !== 'stuck' && p.copies)
          out.bobbles.push({
            col: x0 + c,
            row: y0 + r,
            timeCol: 0,
            timeRow: 0,
            part: k,
            order: 1e3,
            seed: rand(),
          });
      }
    if (p.fate === 'stuck')
      [
        [0.2, 0.3],
        [0.56, 0.62],
        [0.86, 0.22],
      ].forEach(([u, v]) => {
        out.knots.push({
          cell: (y0 + Math.floor(v * tall)) * COLS + x0 + Math.floor(u * wide),
          part: k,
          same: false,
          order: 1e6,
          seed: rand(),
        });
      });
  });
  return out;
}

// Words or numbers as knitting: `chart` is a list of rows, '#' is a stitch.
export function letters(chart: string[], color: string) {
  const rand = mulberry(3),
    wide = chart[0].length,
    x0 = Math.floor((COLS - wide) / 2),
    y0 = Math.floor((ROWS - chart.length) / 2),
    stitches: Fabric['stitches'] = [];
  chart.forEach((row, r) => {
    [...row].forEach((s, c) => {
      const cell = (y0 + r) * COLS + x0 + c;
      if (s !== '.' && s !== ' ')
        stitches.push({
          cell,
          timeCell: cell,
          part: 0,
          order: 1e3,
          month: 0,
          seed: rand(),
          type: KNIT,
          color,
        });
    });
  });
  return { stitches, knots: [], bobbles: [], last: 0, x0, y0, wide, tall: chart.length };
}
