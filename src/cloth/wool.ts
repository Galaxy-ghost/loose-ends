const NX = 26,
  NY = 65;

export function sheet() {
  const u = new Float32Array(NX * NY * 4),
    v = new Float32Array(NX * NY * 3);
  const at = (gx: number, gy: number) => {
    const i =
      Math.max(0, Math.min(NX - 1, Math.round(gx / 2))) +
      NX * Math.max(0, Math.min(NY - 1, Math.round(gy / 2)));
    return [u[i * 4], u[i * 4 + 1], u[i * 4 + 2]];
  };
  function step(dt: number, lean: number[]) {
    const pull = 900,
      home = 55,
      drag = Math.exp(-4.2 * dt),
      force = [lean[0] * 520, lean[1] * 520, 0];
    for (let y = 0; y < NY; y++)
      for (let x = 0; x < NX; x++) {
        const i = x + y * NX,
          edge = x === 0 || y === 0 || x === NX - 1 || y === NY - 1;
        if (edge) continue;
        for (let k = 0; k < 3; k++) {
          const c = u[i * 4 + k];
          const lap =
            u[(i - 1) * 4 + k] + u[(i + 1) * 4 + k] + u[(i - NX) * 4 + k] + u[(i + NX) * 4 + k] - 4 * c;
          v[i * 3 + k] = (v[i * 3 + k] + (pull * lap - home * c + force[k]) * dt) * drag;
        }
      }
    for (let i = 0; i < NX * NY; i++) for (let k = 0; k < 3; k++) u[i * 4 + k] += v[i * 3 + k] * dt;
  }
  // Hold the cloth around a point so that it is moved by (dx, dy, dz).
  function hold(gx: number, gy: number, d: number[], radius: number, grip: number) {
    const cx = gx / 2,
      cy = gy / 2;
    for (let y = 1; y < NY - 1; y++)
      for (let x = 1; x < NX - 1; x++) {
        const q = ((x - cx) ** 2 + (y - cy) ** 2) / (radius * radius);
        if (q > 6) continue;
        const w = Math.exp(-q) * grip,
          i = x + y * NX;
        for (let k = 0; k < 3; k++) {
          u[i * 4 + k] += (d[k] * Math.exp(-q * 0.7) - u[i * 4 + k]) * w;
          v[i * 3 + k] *= 1 - w;
        }
      }
  }
  function kick(gx: number, gy: number, d: number[], radius: number) {
    const cx = gx / 2,
      cy = gy / 2;
    for (let y = 1; y < NY - 1; y++)
      for (let x = 1; x < NX - 1; x++) {
        const w = Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (radius * radius)),
          i = x + y * NX;
        for (let k = 0; k < 3; k++) v[i * 3 + k] += d[k] * w;
      }
  }
  return { u, at, step, hold, kick };
}

// A length of yarn as a chain of points. `pins` fixes some of them each step.
export function yarn(n: number, link: number) {
  const p = Array.from({ length: n }, () => [0, 0, 0]),
    q = p.map((a) => [...a]);
  let length = link * (n - 1);
  const reset = (from: number[], to: number[]) =>
    p.forEach((a, i) => {
      for (let k = 0; k < 3; k++) {
        a[k] = from[k] + ((to[k] - from[k]) * i) / (n - 1);
        q[i][k] = a[k];
      }
    });
  function step(
    dt: number,
    gravity: number[],
    pins: [number, number[]][],
    floor: number,
    seg = link,
    wall = 1e9,
    table = -1e9,
  ) {
    length = seg * (n - 1);
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 3; k++) {
        const v = (p[i][k] - q[i][k]) * 0.975;
        q[i][k] = p[i][k];
        p[i][k] += v + gravity[k] * dt * dt;
      }
    for (let it = 0; it < 10; it++) {
      for (const [i, a] of pins) for (let k = 0; k < 3; k++) p[i][k] = a[k];
      for (let i = 1; i < n; i++) {
        const a = p[i - 1],
          b = p[i],
          dx = b[0] - a[0],
          dy = b[1] - a[1],
          dz = b[2] - a[2],
          d = Math.hypot(dx, dy, dz) || 1e-4;
        const f = ((d - seg) / d) * 0.5;
        if (f < 0 && i > 2) continue;
        a[0] += dx * f;
        a[1] += dy * f;
        a[2] += dz * f;
        b[0] -= dx * f;
        b[1] -= dy * f;
        b[2] -= dz * f;
      }
      for (let i = 1; i < n; i++) {
        if (p[i][2] < floor) p[i][2] = floor;
        p[i][0] = Math.max(-wall, Math.min(wall, p[i][0]));
        if (p[i][1] < table) p[i][1] = table;
      }
    }
    for (const [i, a] of pins) for (let k = 0; k < 3; k++) p[i][k] = a[k];
  }
  const measure = () => {
    let l = 0;
    for (let i = 1; i < n; i++)
      l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]);
    return l;
  };
  return {
    p,
    n,
    reset,
    step,
    measure,
    get length() {
      return length;
    },
  };
}
