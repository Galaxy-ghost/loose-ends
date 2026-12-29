import { MAX_PARTS } from '../cloth/pieces.ts';
import type { Renderer } from '../cloth/render.ts';
import type { Cloth } from '../cloth/weave.ts';
import { sheet } from '../cloth/wool.ts';
import type { Reading } from './reading.ts';

export type Grab = {
  id: number;
  k: number;
  month?: number;
  under: { gx: number; gy: number };
  x0: number;
  y0: number;
  x: number;
  y: number;
  moved: boolean;
  v: number;
  t: number;
  pulling?: boolean;
};
type Mode = 'rest' | 'held' | 'running' | 'back' | 'out';
export const STEP = 1 / 120,
  MAX_FALL = 262;
export type Scene = ReturnType<typeof sceneFor>;
export function sceneFor(
  cloth: Cloth,
  canvas: HTMLCanvasElement,
  renderer: Renderer,
  label: HTMLElement,
) {
  const { parts, free } = cloth;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const loose = parts.map((_, k) => k).filter((k) => parts[k].fate === 'pour' && parts[k].stitches > 0);
  // radius, hair length, disorder, light let through
  const WOOL = {
    keep: [0.212, 0.7, 0, 0],
    pour: [0.215, 1.15, 0.06, 0],
    melt: [0.135, 2, 0.22, 0.5],
    stuck: [0.235, 0.7, 0.62, 0],
    free: [0.212, 0.7, 0, 0],
  };
  const kind = new Float32Array(MAX_PARTS * 4),
    part = new Float32Array(MAX_PARTS * 4);
  parts.forEach((p, k) => {
    kind.set(WOOL[p.fate], k * 4);
  });

  const state = parts.map(() => ({ out: 0, speed: 0, mode: 'rest' as Mode, thin: 0, lit: 0 }));
  const view = {
    w: 0,
    h: 0,
    dpr: 1,
    cell: [8, 7],
    round: 0,
    framed: false,
    origin: [0, 0],
    turn: [0, 0],
    turnTo: [0, 0],
    shift: 0,
    shiftTo: 0,
    zoom: 1,
    zoomTo: 1,
    focus: [0, 0],
    focusTo: [0, 0],
    mvp: new Float32Array(16),
    shadow: 1536,
  };
  const lean = [0, 0],
    leanTo = [0, 0],
    light = [-0.52, 0.56, 0.64];

  return {
    canvas,
    renderer,
    label,
    labelHeight: 0,

    reading: null as Reading | null,
    guide: false,
    showRoom: true,
    since: false,
    replay: 0,
    calm,
    cloth,
    parts,
    lists: cloth.lists,
    FREE: free,
    loose,
    state,
    kind,
    part,
    view,
    lean,
    leanTo,
    light,
    sheet: sheet(),
    chosen: null as number | null,
    pinned: false,
    byDate: false,
    morph: 0,
    monthAt: cloth.last,
    grab: null as Grab | null,
    dirty: 3,
    time: 0,
    quality: 1,
    growth: new Float32Array(MAX_PARTS),
  };
}
export function recovered(scene: Scene) {
  return scene.loose.reduce(
    (n, k) => n + scene.parts[k].bytes * Math.min(1, scene.state[k].out / scene.parts[k].stitches),
    0,
  );
}
