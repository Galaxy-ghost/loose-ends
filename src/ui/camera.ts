import { CELLS, COLS, ROWS } from '../cloth/pieces.ts';
import { mul } from '../cloth/render.ts';
import type { Scene } from './scene.ts';
export type Camera = ReturnType<typeof makeCamera>;
export function makeCamera(scene: Scene) {
  const { cloth, lists, sheet, FREE, view, state, lean, calm } = scene;
  function place(gx: number, gy: number): [number, number] {
    let x = (gx - COLS / 2) * view.cell[0];
    const y = (ROWS / 2 - gy) * view.cell[1];
    if (view.round) {
      const hw = (COLS * view.cell[0]) / 2,
        hh = (ROWS * view.cell[1]) / 2,
        dy = Math.max(0, Math.abs(y) - (hh - view.round));
      x *= (hw - view.round + Math.sqrt(Math.max(0, view.round ** 2 - dy * dy))) / hw;
    }
    return [x, y];
  }
  const seatOf = (cell: number) => (scene.byDate ? cloth.seatInTime[cell] : cell);
  function stitchAt(cell: number) {
    const s = seatOf(cell),
      gx = (s % COLS) + 0.5,
      gy = Math.floor(s / COLS) + 0.5,
      p = place(gx, gy),
      u = sheet.at(gx, gy);
    return [p[0] + u[0], p[1] + u[1], u[2] + 5];
  }
  function project(x: number, y: number, z = 0) {
    const m = view.mvp,
      w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return [
      (((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * 0.5 + 0.5) * view.w,
      (0.5 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5) * view.h,
    ];
  }
  // From a point on the page to the plane of the cloth.
  function unproject(px: number, py: number) {
    const m = view.mvp,
      X = (px / view.w) * 2 - 1,
      Y = 1 - (py / view.h) * 2;
    const a = m[0] - X * m[3],
      b = m[4] - X * m[7],
      c = X * m[15] - m[12],
      d = m[1] - Y * m[3],
      e = m[5] - Y * m[7],
      f = Y * m[15] - m[13];
    const det = a * e - b * d;
    return [(c * e - b * f) / det, (a * f - c * d) / det];
  }
  function cellUnder(px: number, py: number) {
    const [x, y] = unproject(px, py),
      gy = ROWS / 2 - y / view.cell[1],
      gx = x / view.cell[0] + COLS / 2;
    if (gx < 0 || gy < 0 || gx >= COLS || gy >= ROWS) return null;
    return { gx, gy, cell: Math.floor(gx) + COLS * Math.floor(gy) };
  }
  const timeSeat = new Int32Array(CELLS).fill(-1);
  cloth.stitches.forEach((s) => {
    timeSeat[s.timeCell] = s.cell;
  });
  function whatIsAt(cell: number) {
    const c = scene.byDate ? timeSeat[cell] : cell;
    if (c < 0 || cloth.owner[c] === FREE) return { k: FREE };
    return { k: cloth.owner[c], cell: c, month: cloth.month[c] };
  }

  function layout() {
    view.w = innerWidth;
    view.h = innerHeight;
    view.framed = view.w >= 860;
    view.dpr = Math.min(devicePixelRatio || 1, view.framed ? 2 : 2.25) * scene.quality;

    const { canvas } = scene.renderer;
    canvas.width = Math.round(view.w * view.dpr);
    canvas.height = Math.round(view.h * view.dpr);
    if (view.framed) {
      const h = Math.min((view.h * 0.9) / ROWS, (view.w * 0.4 * 0.845) / COLS);
      view.cell = [h / 0.845, h];
      view.round = 46;
      view.origin = [0, 0];
      view.turnTo = [0.05, -0.2];
    } else {
      const w = view.w / COLS;
      // The needle and the first line occupy 104 px. The rest of the label overlaps the wool.
      const h = Math.max(w * 0.56, (view.h - 104) / 109.5);
      view.cell = [w, h];
      view.round = 0;
      view.origin = [0, view.h / 2 - (ROWS * h) / 2];
      view.turnTo = [0, 0];
    }
    aim();
    scene.dirty = 3;
  }

  // On a phone the camera leans in on what you picked and keeps it above the label.
  function aim() {
    view.shiftTo = view.framed && scene.guide ? view.w * 0.31 : 0;
    if (view.framed) {
      view.zoomTo = 1;
      view.focusTo = [0, 0];
      return;
    }
    const hh = (ROWS * view.cell[1]) / 2,
      hw = view.w / 2,
      box = scene.labelHeight + 12,
      open = view.h - box;
    let x = 0,
      y = 0,
      zoom = 1;
    if (scene.byDate) {
      zoom = (open - 6) / (hh * 2);
      view.zoomTo = zoom;
      view.focusTo = [-hw + (hw - 8) / zoom, hh - (view.h / 2 - view.origin[1] - 4) / zoom];
      return;
    } else if (scene.reading) {
      zoom = Math.min(1, Math.max(0.1, (open - 26) / (hh * 2)));
      view.zoomTo = zoom;
      view.focusTo = [0, hh - (view.h / 2 - view.origin[1] - 20) / zoom];
      return;
    } else if (scene.chosen !== null && scene.chosen !== FREE && lists[scene.chosen].length) {
      const c = middle(scene.chosen);
      [x, y] = place(c[0], c[1]);
      zoom = state[scene.chosen].out ? 1 : 1.16;
    } else {
      view.zoomTo = 1;
      const empty = Math.floor(cloth.owner.findIndex((k) => k !== FREE) / COLS);
      // Leave the same fraction of sky in view, with the hem just above the tape on empty phones.
      const hidden = Math.max(0, hh * 2 - open + 44);
      view.focusTo = [0, (-hidden * Math.max(0, empty)) / ROWS];
      return;
    }
    const wantY = view.h / 2 - open / 2 - view.origin[1]; // where the middle of the open part is, in cloth space
    const top = (view.h / 2 - view.origin[1]) / zoom,
      fy = Math.min(hh - top, y - wantY / zoom);
    const low = -hh + ((view.origin[1] + view.h / 2 - box + 8) / zoom) * 1;
    view.zoomTo = zoom;
    view.focusTo = [
      Math.max(-hw + hw / zoom, Math.min(hw - hw / zoom, x)),
      Math.max(Math.min(low, hh - top), fy),
    ];
  }
  const middles = new Map<number, number[]>();
  function middle(k: number) {
    if (!middles.has(k)) {
      const l = lists[k],
        c = l
          .reduce<number[]>(
            (a, i) => [a[0] + (i % COLS) + 0.5, a[1] + Math.floor(i / COLS) + 0.5],
            [0, 0],
          )
          .map((v) => v / l.length);
      middles.set(k, c);
    }
    return middles.get(k) ?? [25, 64];
  }

  function camera(dt: number) {
    const e = calm.matches ? 1 : 1 - Math.exp(-dt * 5.5);
    for (let k = 0; k < 2; k++) {
      view.turn[k] +=
        (view.turnTo[k] + (view.framed ? [-lean[1] * 0.16, lean[0] * 0.26][k] : 0) - view.turn[k]) * e;
      view.focus[k] += (view.focusTo[k] - view.focus[k]) * e;
    }
    view.shift += (view.shiftTo - view.shift) * e;
    view.zoom += (view.zoomTo - view.zoom) * e;
    const z = view.zoom;
    const S = new Float32Array([
      z,
      0,
      0,
      0,
      0,
      z,
      0,
      0,
      0,
      0,
      z,
      0,
      -view.focus[0] * z,
      -view.focus[1] * z,
      0,
      1,
    ]);
    view.mvp = perspective(view, 700, [view.origin[0] + view.shift, view.origin[1]], view.turn, 0, S);
  }

  return { place, project, unproject, stitchAt, cellUnder, whatIsAt, camera, layout, aim };
}

export function perspective(
  view: { w: number; h: number },
  depth: number,
  [x, y]: number[],
  [pitch, yaw]: number[],
  roll: number,
  scale: Float32Array | null,
) {
  const D = 1700,
    n = D - depth,
    f = D + depth;
  const P = new Float32Array([
    (2 * D) / view.w,
    0,
    0,
    0,
    0,
    (2 * D) / view.h,
    0,
    0,
    0,
    0,
    -(f + n) / (f - n),
    -1,
    0,
    0,
    (-2 * f * n) / (f - n),
    0,
  ]);

  const cx = Math.cos(pitch),
    sx = Math.sin(pitch),
    cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cz = Math.cos(roll),
    sz = Math.sin(roll);
  const T = new Float32Array([cz, sz, 0, 0, -sz, cz, 0, 0, 0, 0, 1, 0, x, y, -D, 1]);
  const X = new Float32Array([1, 0, 0, 0, 0, cx, sx, 0, 0, -sx, cx, 0, 0, 0, 0, 1]),
    Y = new Float32Array([cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1]);
  return mul(P, mul(T, mul(X, scale ? mul(Y, scale) : Y)));
}
