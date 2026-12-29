import { swatches } from '../cloth/fabric.ts';
import { CELLS, COLS, ROWS } from '../cloth/pieces.ts';
import { h } from './dom.ts';
import type { Scene } from './scene.ts';
import { hanging, ropesOf, still } from './still.ts';

const SWATCH = { wide: 14, tall: 12, across: 3, cell: [7, 4.6], sharp: 2.4 };

export function swatchSheet({ renderer: gl, cloth, kind }: Scene) {
  const { canvas } = gl;
  const { wide, tall, across, cell, sharp } = SWATCH,
    sheet = swatches(cloth, wide, tall, across),
    w = COLS * cell[0],
    hh = ROWS * cell[1];
  canvas.width = w * sharp;
  canvas.height = hh * sharp;
  const tails = cloth.parts
    .map((p, k) => ({ p, k }))
    .filter(({ p }) => p.fate === 'pour' && p.stitches)
    .map(({ k }) => {
      const s = sheet.seats[k],
        from = [(s.x0 + wide * 0.72 - COLS / 2) * cell[0], (ROWS / 2 - s.y0 - 1) * cell[1], 9];
      return {
        yarn: hanging(from, 6, 7.4, 40 - (k % 3) * 60, 8),
        color: cloth.yarn[k],
        radius: cell[0] * 0.4,
        crimp: 0.5,
        pale: 0.3,
      };
    });
  gl.load(sheet);
  gl.draw(
    still({
      mvp: new Float32Array([2 / w, 0, 0, 0, 0, 2 / hh, 0, 0, 0, 0, -1 / 900, 0, 0, 0, 0, 1]),
      cell,
      view: [w, hh],
      kind,
      glow: new Uint8Array(CELLS * 4),
      ropes: ropesOf(tails),
    }),
  );
  const all = document.createElement('canvas');
  all.width = canvas.width;
  all.height = canvas.height;
  all.getContext('2d')?.drawImage(canvas, 0, 0);
  return (k: number) => {
    const { x0, y0 } = sheet.seats[k],
      c = h('canvas.swatch', {
        'aria-hidden': 'true',
        width: Math.round(wide * cell[0] * sharp),
        height: Math.round(tall * cell[1] * sharp),
      });
    c.getContext('2d')?.drawImage(
      all,
      x0 * cell[0] * sharp,
      y0 * cell[1] * sharp,
      c.width,
      c.height,
      0,
      0,
      c.width,
      c.height,
    );
    return c;
  };
}
