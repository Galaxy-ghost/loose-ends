import { CELLS, COLS, MAX_PARTS, ROWS } from '../cloth/pieces.ts';
import { linear } from '../cloth/render.ts';
import { ROPE_NODES, ROPE_ROWS, UNDYED } from '../cloth/shaders.ts';
import { yarn } from '../cloth/wool.ts';
import type { Camera } from './camera.ts';
import { MAX_FALL, type Scene, STEP } from './scene.ts';
import { end, letGo } from './sound.ts';
export type Strands = ReturnType<typeof makeStrands>;
export function makeStrands(scene: Scene, camera: Camera) {
  const { cloth, parts, lists, state, loose, view, calm, part, sheet, lean } = scene;
  const { stitchAt, unproject, place } = camera;
  const tails = loose.map((k) => ({ k, yarn: yarn(parts[k].copies ? 14 : 11, 9) }));
  const strands: { k: number; yarn: ReturnType<typeof yarn>; flow: number; drop?: number }[] = []; // yarn running out of the phone, one per deposit being pulled
  const tug = { yarn: yarn(10, 8), on: 0, k: -1 };
  const balls = {
    place: new Float32Array(MAX_PARTS * 4),
    color: new Float32Array(MAX_PARTS * 4),
    turn: new Float32Array(MAX_PARTS),
    of: [] as number[],
  };
  const ropes = ropeBuffer();

  function strandFor(k: number) {
    let s = strands.find((x) => x.k === k);
    if (!s) {
      s = { k, yarn: yarn(44, 14), flow: 0 };
      const a = stitchAt(lists[k][Math.min(parts[k].stitches - 1, Math.floor(state[k].out))]);
      s.yarn.reset(a, [a[0], a[1] - 60, a[2] + 20]);
      strands.push(s);
    }
    return s;
  }
  function run(k: number) {
    const s = state[k];
    if (calm.matches) {
      strands.length = 0;
      s.out = parts[k].stitches + MAX_FALL;
      s.mode = 'out';
      return;
    }
    s.mode = 'running';
    s.speed = Math.max(s.speed, 40);
    strandFor(k);
  }
  function knitBack(ks: number[]) {
    if (calm.matches) strands.length = 0;
    for (const k of ks) {
      const s = state[k];
      if (!s.out) {
        s.mode = 'rest';
        continue;
      }
      s.out = Math.min(s.out, parts[k].stitches);
      s.mode = 'back';
      s.speed = 0;
      if (calm.matches) {
        s.out = 0;
        s.mode = 'rest';
      }
    }
  }

  function advance(dt: number) {
    parts.forEach((p, k) => {
      const s = state[k],
        total = p.stitches,
        was = s.out;
      if (s.mode === 'running') {
        const top = Math.max(130, total / 1.9);
        s.speed += (top - s.speed) * (1 - Math.exp(-dt * 1.5));
        s.out += s.speed * dt;
        if (was < total) {
          letGo(Math.floor(s.out) - Math.floor(was), s.speed);
          if (s.out >= total) end();
        }
        if (s.out >= total + (p.copies ? MAX_FALL : 20)) {
          s.out = total + MAX_FALL;
          s.mode = 'out';
        }
      } else if (s.mode === 'back') {
        s.speed += (total / 0.9 - s.speed) * (1 - Math.exp(-dt * 3));
        s.out = Math.max(0, s.out - s.speed * dt);
        if (!s.out) {
          s.mode = 'rest';
          const t = tails.find((x) => x.k === k);
          if (t) {
            const a = stitchAt(lists[k][0]);
            t.yarn.reset(a, [a[0], a[1] - 40, a[2] + 5]);
          }
        }
      }
      const thinTo = scene.grab && scene.grab.k === k && p.fate === 'melt' && scene.grab.moved ? 1 : 0;
      s.thin += (thinTo - s.thin) * (1 - Math.exp(-dt * (thinTo ? 5 : 1.1)));
      s.lit += ((k === scene.chosen && !scene.byDate ? 1 : 0) - s.lit) * (1 - Math.exp(-dt * 9));
      part.set([s.out, s.lit, s.thin, s.mode === 'running' || s.mode === 'held' ? 1 : 0], k * 4);
      wind(k);
    });
  }

  // Wool that has left is wound into a ball. The ball holds as much as was pulled.
  function wind(k: number) {
    const i = loose.indexOf(k);
    if (i < 0) return;
    const gb = view.framed ? Math.min(state[k].out, parts[k].stitches) / COLS : 0;
    let n = balls.of.indexOf(k);
    if (gb && n < 0) {
      n = balls.of.length;
      balls.of.push(k);
      balls.color.set([...linear(cloth.yarn[k]), 1], n * 4);
    }
    if (n < 0) return;
    if (!gb) {
      balls.of.splice(n, 1);
      balls.place.fill(0);
      balls.of.forEach((q, j) => {
        balls.color.set([...linear(cloth.yarn[q]), 1], j * 4);
      });
      return;
    }
    const side = n % 2 ? 1 : -1,
      edge = (COLS * view.cell[0]) / 2 + 34;
    let x = edge;
    const radius = (q: number) => 31 * Math.cbrt(Math.min(state[q].out, parts[q].stitches) / COLS);
    for (let j = n % 2; j < n; j += 2) x += radius(balls.of[j]) * 1.9 + 6;
    const r = radius(k),
      row = (n >> 1) % 2;
    balls.place.set(
      [side * (x + r), (-ROWS * view.cell[1]) / 2 + r + (side > 0 ? 30 : -4), 30 + row * 40, r],
      n * 4,
    );
  }

  const pullOfGravity = () => [lean[0] * 1500, -1500 + lean[1] * 500, -120];
  function simulate(dt: number, touch: () => void) {
    sheet.step(dt, lean);
    touch();
    if (scene.reading) knitOn(dt);
    else hang(dt);
    runOut(dt);
    if (tug.on && scene.grab) {
      const b = unproject(scene.grab.x, scene.grab.y),
        u = sheet.at(scene.grab.under.gx, scene.grab.under.gy),
        p = place(scene.grab.under.gx, scene.grab.under.gy);
      const a = [p[0] + u[0], p[1] + u[1], u[2] + 10],
        to = [b[0], b[1], 44];
      tug.yarn.step(
        dt,
        [0, 0, 0],
        [
          [0, a],
          [9, to],
        ],
        6,
        (Math.hypot(b[0] - a[0], b[1] - a[1]) / 9) * 0.98,
      );
    }
  }
  const feed = yarn(30, 14),
    pins2 = [0, 1].map(() => ({
      p: Array.from({ length: 8 }, () => [0, 0, 0]),
      n: 8,
      measure() {
        return Math.hypot(...this.p[7].map((v, i) => v - this.p[0][i]));
      },
    }));
  function knitOn(dt: number) {
    const { reading, time } = scene;
    if (!reading) return;
    const at = Math.max(0, Math.min(CELLS - 1, Math.floor(reading.on))),
      r = ROWS - 1 - Math.floor(at / COLS),
      n = at % COLS,
      c = (ROWS - 1 - r) % 2 ? COLS - 1 - n : n;
    const w = view.cell[0],
      half = (COLS * w) / 2,
      y = place(0, r + 0.1)[1],
      x = place(c + 0.5, r)[0],
      busy = reading.stage === 'on' ? 1 : 0,
      out = reading.stage === 'dye' ? reading.t * reading.t * 1500 : 0;
    const rock = Math.sin(time * 9) * 0.012 * busy,
      left = -half - 74 + out,
      right = half + 60 + out;
    pins2[0].p.forEach((q, i) => {
      const u = i / 7,
        px = left + (right - left) * u;
      q[0] = px;
      q[1] = y + px * rock + 2;
      q[2] = 15;
    });
    const dip = Math.sin(time * 21) * 5 * busy;
    pins2[1].p.forEach((q, i) => {
      const u = 1 - i / 7;
      q[0] = x + (half * 0.9 + 60) * u + out;
      q[1] = y + 6 + dip + half * 0.34 * u;
      q[2] = 24 + 40 * u;
    });
    const top = unproject(view.w * 0.5 + Math.sin(time * 0.9) * view.w * 0.22, -50),
      from = [x, y + 4, 26],
      to = [top[0], top[1], 50];
    if (!busy) return;
    feed.step(
      dt,
      [0, -700, 0],
      [
        [0, from],
        [29, to],
      ],
      12,
      (Math.hypot(to[0] - from[0], to[1] - from[1]) * 1.09) / 29,
    );
  }
  function hang(dt: number) {
    const g = pullOfGravity();
    for (const t of tails) {
      if (state[t.k].out) continue;
      const a = stitchAt(lists[t.k][0]);
      a[2] += 7;
      t.yarn.step(
        dt,
        [
          g[0] +
            Math.sin(scene.time * 1.3 + t.k * 2) * 120 +
            (t.k === cloth.finding
              ? Math.sin(scene.time * 9) * 1500 * Math.max(0, Math.sin(scene.time * 1.4) - 0.8)
              : 0),
          g[1],
          g[2],
        ],
        [[0, a]],
        a[2] + 3,
        view.cell[0] * 1.2,
        (COLS * view.cell[0]) / 2 - 12,
      );
    }
  }
  const settle = () => {
    for (let i = 0; i < 260; i++) hang(STEP);
  };
  function runOut(dt: number) {
    const g = pullOfGravity(),
      table = view.framed ? (-ROWS * view.cell[1]) / 2 + 4 : -1e9;
    for (const s of strands) {
      const st = state[s.k],
        total = parts[s.k].stitches,
        done = st.out >= total,
        held = scene.grab?.pulling && scene.grab.k === s.k;
      const last = s.yarn.n - 1,
        a = stitchAt(lists[s.k][Math.min(total - 1, Math.floor(st.out))]),
        exit = exitOf(s.k),
        pins: [number, number[]][] = [];
      a[2] += 8;
      let span: number;
      if (done) {
        s.drop = (s.drop || 0) + dt;
        pins.push([last, exit]);
        span = Math.max(20, 700 - s.drop * 2600);
      } else if (held && scene.grab) {
        const f = unproject(scene.grab.x, scene.grab.y),
          hand = [f[0], f[1], 46],
          mid = 20;
        pins.push([0, a], [mid, hand], [last, exit]);
        span =
          Math.max(
            Math.hypot(f[0] - a[0], f[1] - a[1]) / mid,
            Math.hypot(exit[0] - f[0], exit[1] - f[1]) / (last - mid),
          ) *
          last *
          1.03;
      } else {
        pins.push([0, a], [last, exit]);
        span = Math.hypot(exit[0] - a[0], exit[1] - a[1]) * 1.13 + 20;
      }
      s.yarn.step(
        dt,
        [g[0] + Math.sin(scene.time * 7 + s.k) * 900, g[1], 0],
        pins,
        12,
        span / last,
        undefined,
        table,
      );
      s.flow += st.speed * dt * 1.2;
    }
    for (let i = strands.length - 1; i >= 0; i--) {
      const s = strands[i],
        m = state[s.k].mode;
      if (m === 'back' || m === 'rest' || (s.drop || 0) > 0.24) strands.splice(i, 1);
    }
  }
  function exitOf(k: number) {
    const n = balls.of.indexOf(k);
    if (view.framed && n >= 0) {
      const b = balls.place;
      return [b[n * 4] + b[n * 4 + 3] * 0.5, b[n * 4 + 1] + b[n * 4 + 3] * 0.85, b[n * 4 + 2]];
    }
    const p = unproject(view.w * (0.5 + (loose.indexOf(k) - 2.5) * 0.04), view.h + 40);
    return [p[0], p[1], 40];
  }

  function packRopes() {
    ropes.info.fill(0);
    ropes.count = 0;
    const { add } = ropes;
    const r = view.cell[0] * 0.25;
    if (
      scene.reading &&
      !scene.calm.matches &&
      (scene.reading.stage === 'on' || scene.reading.stage === 'dye')
    ) {
      for (const q of pins2) add(q, '#f03a1f', view.cell[0] * 0.5, 0, -1, 0);
      if (scene.reading.stage === 'on') add(feed, UNDYED, r * 1.1, scene.time * 60, 0.9, 0);
    }
    if (!scene.reading && !scene.byDate && scene.morph < 0.3)
      for (const t of tails)
        if (!state[t.k].out && state[t.k].mode === 'rest')
          add(t.yarn, parts[t.k].stitches < 10 ? '#e3177a' : cloth.yarn[t.k], r * 1.45, 0, 0.5, 0.2);
    for (const s of strands) add(s.yarn, cloth.yarn[s.k], r, s.flow, 1.15, 0.06);
    if (tug.on && scene.grab) add(tug.yarn, '#a06a80', r * 1.4, 0, 0.12, 0.1);
  }

  function reset() {
    for (const t of tails) {
      const a = stitchAt(lists[t.k][0]);
      t.yarn.reset(a, [a[0] + 4, a[1] - 66, a[2] + 4]);
    }
    settle();
  }
  return {
    tug,
    tails,
    ropes,
    balls,
    strands,
    reset,
    feed,
    advance,
    simulate,
    packRopes,
    run,
    knitBack,
    strandFor,
  };
}

export function ropeBuffer() {
  const ropes = {
    nodes: new Float32Array(ROPE_NODES * ROPE_ROWS * 4),
    info: new Float32Array(ROPE_ROWS * 4),
    color: new Float32Array(ROPE_ROWS * 4),
    count: 0,
    add,
  };

  function add(
    y: Pick<ReturnType<typeof yarn>, 'p' | 'n' | 'measure'>,
    wool: string,
    r: number,
    flow: number,
    crimp: number,
    pale: number,
  ) {
    const row = ropes.count;
    if (row >= ROPE_ROWS) return;
    y.p.forEach((a, i) => {
      ropes.nodes.set([a[0], a[1], a[2], 0], (row * ROPE_NODES + i) * 4);
    });
    ropes.info.set([y.n, r, y.measure(), flow], row * 4);
    ropes.color.set([...linear(wool).map((v) => v + (1 - v) * pale), crimp], row * 4);
    ropes.count++;
  }
  return ropes;
}
