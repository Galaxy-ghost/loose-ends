import { CELLS, COLS, ROWS } from '../cloth/pieces.ts';
import type { Scene } from './scene.ts';
export function illumination(scene: Scene) {
  const { state, parts, cloth, lists, lean, light, FREE } = scene;
  let glowKey = '';
  const glow = new Uint8Array(CELLS * 4);
  function light3() {
    const l = [light[0] + lean[0] * 0.5, light[1] + lean[1] * 0.4, light[2]],
      n = Math.hypot(...l);
    return new Float32Array(l.map((v) => v / n));
  }
  function shine() {
    const key =
      state.map((s) => Math.min(s.out, 1e4) | 0).join() +
      (scene.morph > 0.5) +
      state.map((s) => Math.round(s.thin * 12)).join();
    if (key === glowKey) return null;
    glowKey = key;
    const open = new Float32Array(CELLS),
      date = scene.morph > 0.5;
    if (date) open.fill(1, 0, lists[FREE].length);
    else
      lists[FREE].forEach((i) => {
        open[i] = 1;
      });
    parts.forEach((_, k) => {
      const seat = (i: number) => (date ? cloth.seatInTime[i] : i);
      if (k !== FREE)
        for (let n = 0; n < Math.min(state[k].out, lists[k].length); n++) open[seat(lists[k][n])] = 1;
      if (state[k].thin > 0.02)
        lists[k].forEach((i) => {
          open[seat(i)] = Math.max(open[seat(i)], state[k].thin * 0.5);
        });
    });

    [
      [1, 0],
      [4, 1],
      [11, 2],
    ].forEach(([r, ch]) => {
      const b = blur(blur(open, r), r);
      for (let i = 0; i < CELLS; i++) glow[i * 4 + ch] = Math.min(255, b[i] * 255);
    });
    return glow;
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

  return { shine, light3 };
}
