import { CELLS, COLS, ROWS } from '../cloth/pieces.ts';
import type { Scene } from './scene.ts';
export function illumination(scene: Scene) {
  const { state, parts, cloth, lists, lean, light, FREE } = scene;
  let glowKey = '';
  const open = new Float32Array(CELLS);
  function light3() {
    const l = [light[0] + lean[0] * 0.5, light[1] + lean[1] * 0.4, light[2]],
      n = Math.hypot(...l);
    return new Float32Array(l.map((v) => v / n));
  }

  function shine() {
    const { reading } = scene;
    const cast = reading ? Math.floor(reading.on / COLS) : -1;
    const date = scene.morph > 0.5;
    const key = [
      cast,
      date,
      reading?.stage,
      Math.round((reading?.open ?? 1) * 40),
      ...state.map((s) => Math.floor(s.out)),
      ...state.map((s) => Math.round(s.thin * 12)),
    ].join();
    if (key === glowKey) return null;
    glowKey = key;
    open.fill(0);
    if (reading && reading.stage !== 'dye') {
      open.fill(1, 0, CELLS - cast * COLS);
    } else {
      const seat = (i: number) => (date ? cloth.seatInTime[i] : i);
      const wide = Math.floor(lists[FREE].length * (reading?.open ?? 1));
      for (let n = 0; n < wide; n++) open[seat(lists[FREE][n])] = 1;
      parts.forEach((_, k) => {
        if (k !== FREE)
          for (let n = 0; n < Math.min(state[k].out, lists[k].length); n++) open[seat(lists[k][n])] = 1;
        if (state[k].thin > 0.02)
          for (const i of lists[k]) open[seat(i)] = Math.max(open[seat(i)], state[k].thin * 0.5);
      });
    }
    return glow(open, reading?.stage === 'on' ? 0.3 : 1);
  }
  return { shine, light3, open };
}
function blur(src: Float32Array, r: number) {
  const a = new Float32Array(CELLS),
    b = new Float32Array(CELLS),
    n = 2 * r + 1;
  for (let y = 0; y < ROWS; y++) {
    let s = 0;
    for (let x = -r; x < COLS + r; x++) {
      if (x + r < COLS && x + r >= 0) s += src[y * COLS + x + r];
      if (x - r - 1 >= 0) s -= src[y * COLS + x - r - 1];
      if (x >= 0 && x < COLS) a[y * COLS + x] = s / n;
    }
  }
  for (let x = 0; x < COLS; x++) {
    let s = 0;
    for (let y = -r; y < ROWS + r; y++) {
      if (y + r < ROWS && y + r >= 0) s += a[(y + r) * COLS + x];
      if (y - r - 1 >= 0) s -= a[(y - r - 1) * COLS + x];
      if (y >= 0 && y < ROWS) b[y * COLS + x] = s / n;
    }
  }
  return b;
}
// `far` turns the haze down where fine yarn hangs in front of a big window.
export function glow(open: Float32Array, far: number) {
  const out = new Uint8Array(CELLS * 4);
  [
    [1, 0, 1],
    [4, 1, far],
    [11, 2, far],
  ].forEach(([r, ch, k]) => {
    const b = blur(blur(open, r), r);
    for (let i = 0; i < CELLS; i++) out[i * 4 + ch] = Math.min(255, b[i] * k * 255);
  });
  return out;
}
