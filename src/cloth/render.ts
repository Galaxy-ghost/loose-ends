import { COLS, MAX_PARTS, ROWS } from './pieces.ts';
import {
  ALONG,
  HAIR_STEPS,
  HAIRS,
  RING,
  ROPE_ALONG,
  ROPE_NODES,
  ROPE_ROWS,
  SHADERS,
  UNDYED,
} from './shaders.ts';
import type { Cloth } from './weave.ts';

type Uniforms = Record<string, WebGLUniformLocation | null>;
type Mesh = { vao: WebGLVertexArrayObject; n: number };
type Floats = Float32Array<ArrayBuffer>;
export interface Frame {
  over?: boolean;
  dye?: number[];
  since?: number;
  mvp: Floats;
  light: Floats;
  cell: number[];
  round: number;
  framed: boolean;
  view: number[];
  time: number;
  alive: number;
  part: Floats;
  kind: Floats;
  morph: number;
  quiet: number;
  monthSel: number;
  disp: Floats;
  glow: Uint8Array<ArrayBuffer> | null;
  ropes: { nodes: Floats; info: Floats; color: Floats; count: number };
  balls: { place: Floats; color: Floats; turn: Floats };
  shadowSize: number;
  growth: Floats;
  cast: number;
}
export type Fabric = Pick<Cloth, 'stitches' | 'knots' | 'bobbles' | 'last'>;
export interface Renderer {
  canvas: HTMLCanvasElement;
  flat: boolean;
  load: (cloth: Fabric) => void;
  draw: (frame: Frame) => void;
}
export const linear = (hex: string) =>
  [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

export function mul(a: Float32Array, b: Float32Array) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
function invert(m: Float32Array) {
  const a = Array.from({ length: 4 }, (_, r) =>
    [0, 1, 2, 3].map((c) => m[c * 4 + r]).concat([0, 1, 2, 3].map((c) => +(c === r))),
  );
  for (let i = 0; i < 4; i++) {
    let p = i;
    for (let r = i; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r;
    [a[i], a[p]] = [a[p], a[i]];
    const d = a[i][i];
    for (let c = 0; c < 8; c++) a[i][c] /= d;
    for (let r = 0; r < 4; r++)
      if (r !== i) {
        const f = a[r][i];
        for (let c = 0; c < 8; c++) a[r][c] -= f * a[i][c];
      }
  }
  const o = new Float32Array(16);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][c + 4];
  return o;
}

export function create(canvas: HTMLCanvasElement, { ground, lamp }: { ground: string; lamp: string }) {
  const context = canvas.getContext('webgl2', {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  if (!context) return null;
  const gl = context;
  let prog: ReturnType<typeof programs>;
  try {
    prog = programs(gl);
  } catch {
    // A driver can offer WebGL 2 but reject a shader at compile or link time.
    return null;
  }

  const buffer = (data: BufferSource, target: number = gl.ARRAY_BUFFER) => {
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return b;
  };
  const tube = (along: number, ring: number) => {
    const v = [],
      ix = [];
    for (let i = 0; i <= along; i++) for (let j = 0; j <= ring; j++) v.push(i / along, j / ring);
    for (let i = 0; i < along; i++)
      for (let j = 0; j < ring; j++) {
        const a = i * (ring + 1) + j,
          b = a + ring + 1;
        ix.push(a, b, a + 1, b, b + 1, a + 1);
      }
    return { v: new Float32Array(v), ix: new Uint16Array(ix) };
  };
  const hairs = () => {
    const v = [],
      ix = [];
    for (let h = 0; h < HAIRS; h++)
      for (let s = 0; s <= HAIR_STEPS; s++) {
        const b = v.length / 2;
        v.push(h + (s / HAIR_STEPS) * 0.8, -1, h + (s / HAIR_STEPS) * 0.8, 1);
        if (s < HAIR_STEPS) ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    return { v: new Float32Array(v), ix: new Uint16Array(ix) };
  };
  const mesh = (
    geo: { v: Float32Array<ArrayBuffer>; ix?: Uint16Array<ArrayBuffer> },
    instances: WebGLBuffer | null,
  ) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    buffer(geo.v);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    if (instances) {
      gl.bindBuffer(gl.ARRAY_BUFFER, instances);
      for (let i = 0; i < 3; i++) {
        gl.enableVertexAttribArray(1 + i);
        gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, 48, i * 16);
        gl.vertexAttribDivisor(1 + i, 1);
      }
    }
    if (geo.ix) buffer(geo.ix, gl.ELEMENT_ARRAY_BUFFER);
    gl.bindVertexArray(null);
    return { vao, n: geo.ix ? geo.ix.length : geo.v.length / 2 };
  };

  const inst = gl.createBuffer(),
    knotData = gl.createBuffer(),
    bobbleData = gl.createBuffer();
  let stitches = 0,
    knots = 0,
    bobbles = 0,
    last = 0;
  function load(cloth: Fabric) {
    stitches = cloth.stitches.length;
    knots = cloth.knots.length;
    bobbles = cloth.bobbles.length;
    last = cloth.last;
    const update = (b: WebGLBuffer, data: Float32Array<ArrayBuffer>) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    };

    const data = new Float32Array(stitches * 12);
    cloth.stitches.forEach((s, i) => {
      data.set(
        [
          s.cell % COLS,
          Math.floor(s.cell / COLS),
          s.timeCell % COLS,
          Math.floor(s.timeCell / COLS),
          s.part,
          s.order,
          s.seed,
          s.month,
          ...linear(s.color),
          s.type > 0 ? 1 : 0,
        ],
        i * 12,
      );
    });
    update(inst, data);
    const KNOT_WOOL = ['#6a5558', '#8a5a6c', '#8b8f9c'];
    const tangled = [...new Set(cloth.knots.map((k) => k.part))];
    const kd = new Float32Array(knots * 12);
    cloth.knots.forEach((k, i) => {
      kd.set(
        [
          k.cell % COLS,
          Math.floor(k.cell / COLS),
          0,
          0,
          k.part,
          k.same ? 0.78 : 1.1 + k.seed * 0.7,
          k.same ? 0.1 : k.seed,
          k.order,
          ...linear(KNOT_WOOL[tangled.indexOf(k.part) % 3]),
          1,
        ],
        i * 12,
      );
    });
    const bd = new Float32Array(bobbles * 12);
    cloth.bobbles.forEach((b, i) => {
      bd.set(
        [b.col, b.row, b.timeCol, b.timeRow, b.part, 1, b.seed, b.order, ...linear('#ffffff'), 1],
        i * 12,
      );
    });
    update(knotData, kd);
    update(bobbleData, bd);
  }
  const m = {
    bobble: mesh(tube(7, 10), bobbleData),
    stitch: mesh(tube(ALONG, RING), inst),
    stitchShade: mesh(tube(8, 3), inst),
    knotShade: mesh(tube(20, 3), knotData),
    ropeShade: mesh(tube(ROPE_ALONG / 3, 3), null),
    hair: mesh(hairs(), inst),
    knot: mesh(tube(40, 6), knotData),
    rope: mesh(tube(ROPE_ALONG, 6), null),
    ball: mesh(tube(44, 6), null),
    ring: mesh(tube(220, 18), null),
    quad: mesh({ v: new Float32Array([-1, -1, 3, -1, -1, 3]) }, null),
    card: mesh({ v: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]) }, null),
  };

  const texture = (
    unit: number,
    w: number,
    h: number,
    internal: number,
    format: number,
    type: number,
    filter: number,
  ) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  texture(0, 26, 65, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST);
  texture(1, COLS, ROWS, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
  texture(2, ROPE_NODES, ROPE_ROWS, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST);
  let shadowSize = 0,
    fbo: WebGLFramebuffer | null = null,
    shadowTex: WebGLTexture | null = null;
  function shadowMap(size: number) {
    if (size === shadowSize) return;
    if (shadowTex) gl.deleteTexture(shadowTex);
    shadowTex = texture(
      3,
      size,
      size,
      gl.DEPTH_COMPONENT24,
      gl.DEPTH_COMPONENT,
      gl.UNSIGNED_INT,
      gl.LINEAR,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    fbo = fbo || gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    shadowSize = size;
  }

  const G = linear(ground),
    L = linear(lamp),
    U = linear(UNDYED);
  const upload = (
    unit: number,
    w: number,
    h: number,
    format: number,
    type: number,
    d: ArrayBufferView<ArrayBuffer>,
  ) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, format, type, d);
  };

  function sunMatrix(l: Float32Array, hw: number, hh: number) {
    const r0 = Math.hypot(l[2], l[0]),
      right = [l[2] / r0, 0, -l[0] / r0];
    const up = [l[1] * right[2], l[2] * right[0] - l[0] * right[2], -l[1] * right[0]];
    const ex = Math.abs(right[0]) * hw + 60,
      ey = Math.abs(up[0]) * hw + Math.abs(up[1]) * hh + 60,
      ez = 1100;
    return new Float32Array([
      right[0] / ex,
      up[0] / ey,
      -l[0] / ez,
      0,
      0,
      up[1] / ey,
      -l[1] / ez,
      0,
      right[2] / ex,
      up[2] / ey,
      -l[2] / ez,
      0,
      0,
      0,
      0,
      1,
    ]);
  }

  function draw(s: Frame) {
    shadowMap(s.shadowSize);
    const hw = (COLS * s.cell[0]) / 2,
      hh = (ROWS * s.cell[1]) / 2,
      sun = sunMatrix(s.light, hw, hh);
    if (s.disp) upload(0, 26, 65, gl.RGBA, gl.FLOAT, s.disp);
    if (s.glow) upload(1, COLS, ROWS, gl.RGBA, gl.UNSIGNED_BYTE, s.glow);
    upload(2, ROPE_NODES, ROPE_ROWS, gl.RGBA, gl.FLOAT, s.ropes.nodes);
    const use = ({ p, at }: { p: WebGLProgram; at: Uniforms }) => {
      gl.useProgram(p);
      gl.uniformMatrix4fv(at.u_mvp || null, false, s.mvp);
      gl.uniformMatrix4fv(at.u_sun || null, false, sun);
      gl.uniform3fv(at.u_light || null, s.light);
      gl.uniform2fv(at.u_cell || null, s.cell);
      gl.uniform1f(at.u_time || null, s.time);
      gl.uniform1f(at.u_round || null, s.round);
      gl.uniform1f(at.u_still || null, s.alive);
      gl.uniform4fv(at.u_part || null, s.part);
      gl.uniform4fv(at.u_kind || null, s.kind);
      gl.uniform1f(at.u_morph || null, s.morph);
      gl.uniform1f(at.u_quiet || null, s.quiet);
      gl.uniform1f(at.u_monthSel || null, s.monthSel);
      gl.uniform1fv(at.u_fresh ?? null, s.growth);
      gl.uniform1f(at.u_since ?? null, s.since ?? 0);
      gl.uniform2fv(at.u_dye ?? null, s.dye ?? [1, 0]);
      gl.uniform3fv(at.u_undyed ?? null, U);
      gl.uniform1f(at.u_cast ?? null, s.cast);
      gl.uniform1f(at.u_airMonth || null, last);
      gl.uniform1i(at.u_disp || null, 0);
      gl.uniform1i(at.u_glow || null, 1);
      gl.uniform1i(at.u_rope || null, 2);
      gl.uniform1i(at.u_shadow || null, 3);
      gl.uniform3fv(at.u_lamp || null, L);
      gl.uniform2f(at.u_px || null, 2 / s.view[0], 2 / s.view[1]);
      return at;
    };
    const many = (mesh: Mesh, n: number) => {
      if (!n) return;
      gl.bindVertexArray(mesh.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, mesh.n, gl.UNSIGNED_SHORT, 0, n);
    };
    const rope = (at: Uniforms, mesh: Mesh) => {
      gl.uniform4fv(at.u_ropeInfo, s.ropes.info);
      gl.uniform4fv(at.u_ropeCol, s.ropes.color);
      many(mesh, s.ropes.count);
    };

    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, shadowSize, shadowSize);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    use(prog.stitchShadow);
    many(m.stitchShade, stitches);
    use(prog.knotShadow);
    many(m.knotShade, knots);
    use(prog.bobbleShadow);
    many(m.bobble, bobbles);
    rope(use(prog.ropeShadow), m.ropeShade);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(s.over ? gl.DEPTH_BUFFER_BIT : gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!s.over) {
      const at = use(prog.ground);
      gl.depthMask(false);
      gl.uniform3fv(at.u_ground, G);
      gl.uniform4f(at.u_phone, hw + 4, hh + 4, s.round + 4, s.framed ? 1 : 0);
      gl.uniformMatrix4fv(at.u_inv, false, invert(s.mvp));
      gl.uniform4fv(at.u_balls, s.balls.place);
      gl.bindVertexArray(m.quad.vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.depthMask(true);
    }
    if (s.framed && !s.over) {
      const at = use(prog.metal);
      gl.uniform4f(at.u_frame, hw + 5, hh + 5, s.round + 6, 4.5);
      for (const bar of [
        [0, 0, 0, 0],
        [-hw - 11, hh * 0.62, 26, 1],
        [-hw - 11, hh * 0.47, 48, 1],
        [-hw - 11, hh * 0.33, 48, 1],
        [hw + 11, hh * 0.42, 80, 1],
      ]) {
        gl.uniform4fv(at.u_bar, bar);
        many(m.ring, 1);
      }
    }
    use(prog.stitch);
    many(m.stitch, stitches);
    use(prog.knot);
    many(m.knot, knots);
    use(prog.bobble);
    many(m.bobble, bobbles);
    const at = use(prog.ball);
    for (let i = 0; i < MAX_PARTS; i++)
      if (s.balls.place[i * 4 + 3] > 1) {
        gl.uniform4fv(at.u_ball, s.balls.place.subarray(i * 4, i * 4 + 4));
        gl.uniform4fv(at.u_ballCol, s.balls.color.subarray(i * 4, i * 4 + 4));
        gl.uniform1f(at.u_ballTurn, s.balls.turn[i]);
        many(m.ball, 90);
      }
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use(prog.hair);
    many(m.hair, stitches);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.disable(gl.DEPTH_TEST);
    if (!s.over) {
      use(prog.veil);
      gl.bindVertexArray(m.card.vao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // Light passing through a large gap must not wash out the loose end in front of it.
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    rope(use(prog.rope), m.rope);
    gl.bindVertexArray(null);
  }
  return { canvas, draw, load, flat: false };
}

function programs(gl: WebGL2RenderingContext) {
  const build = ([vs, fs]: string[], defs: string) => {
    const p = gl.createProgram();
    for (const [kind, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const s = gl.createShader(kind);
      if (!s) throw new Error('WebGL shader unavailable');
      gl.shaderSource(s, src.replace('#version 300 es', `#version 300 es\n${defs}`));
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(s) ?? 'Shader error');
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(p) ?? 'Program error');
    const at: Uniforms = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const u = gl.getActiveUniform(p, i);
      if (u) at[u.name.replace('[0]', '')] = gl.getUniformLocation(p, u.name);
    }
    return { p, at };
  };
  return {
    stitch: build(SHADERS.stitch, ''),
    stitchShadow: build(SHADERS.stitchShadow, ''),
    hair: build(SHADERS.hair, ''),
    knot: build(SHADERS.knot, ''),
    knotShadow: build(SHADERS.knot, '#define SHADOW'),
    bobble: build(SHADERS.knot, '#define BOBBLE'),
    bobbleShadow: build(SHADERS.knot, '#define BOBBLE\n#define SHADOW'),
    rope: build(SHADERS.rope, ''),
    ropeShadow: build(SHADERS.rope, '#define SHADOW'),
    ball: build(SHADERS.ball, ''),
    ground: build(SHADERS.ground, ''),
    veil: build(SHADERS.veil, ''),
    metal: build(SHADERS.metal, ''),
  };
}
