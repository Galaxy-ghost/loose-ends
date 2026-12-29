import { CELLS, COLS, MAX_PARTS } from '../cloth/pieces.ts';
import type { Renderer } from '../cloth/render.ts';
import type { Camera } from './camera.ts';
import { illumination } from './glow.ts';
import { MAX_FALL, type Scene, STEP } from './scene.ts';
import type { Strands } from './strands.ts';

// While reading, the rows measure input progress. No deposit is known yet.
function blankRows() {
  return {
    last: 0,
    knots: [],
    bobbles: [],
    stitches: Array.from({ length: CELLS }, (_, cell) => ({
      cell,
      timeCell: cell,
      part: 0,
      order: cell,
      month: 0,
      seed: (cell * 0.618) % 1,
      type: cell % 4 < 2 ? 1 : -1,
      color: Math.floor(cell / COLS) % 8 < 2 ? '#1a6c8c' : '#182a72',
    })),
  };
}

export function animate(
  scene: Scene,
  gl: Renderer,
  camera: Camera,
  wool: Strands,
  touch: () => void,
  update: () => void,
  signal: AbortSignal,
) {
  const { view, cloth, calm, lean, leanTo, state, sheet } = scene;
  let illuminationMap = illumination(scene);
  let quiet = 0,
    before = 0,
    debt = 0,
    slow = 0,
    casting: number | null = null;
  const clear = new Float32Array(MAX_PARTS * 4),
    dark = new Uint8Array(CELLS * 4);
  const neutral = new Float32Array(MAX_PARTS * 4);
  neutral.set([0.212, 0.7, 0, 0]);
  function layout() {
    camera.layout();
    wool.reset();
  }
  function cast(progress: number | null) {
    if (progress === null) {
      gl.load(cloth);
      illuminationMap = illumination(scene);
    } else if (casting === null) gl.load(blankRows());
    casting = progress;
    scene.dirty = 3;
  }
  function finish() {
    wool.strands.length = 0;
    for (const [k, s] of state.entries()) {
      if (s.mode === 'running' || s.mode === 'held') {
        s.mode = 'out';
        s.out = cloth.parts[k].stitches + MAX_FALL;
      }
      if (s.mode === 'back') {
        s.mode = 'rest';
        s.out = 0;
      }
    }
    scene.dirty = 3;
  }
  function frame(now: number) {
    if (signal.aborted) return;
    const dt = Math.min(0.05, (now - before) / 1000 || 0.016);
    before = now;
    requestAnimationFrame(frame);
    if (document.hidden || (calm.matches && scene.dirty <= 0)) return;
    scene.dirty--;
    const still = calm.matches;
    scene.time += still ? 0 : dt;
    for (let k = 0; k < 2; k++) lean[k] += (leanTo[k] - lean[k]) * (still ? 0 : 1 - Math.exp(-dt * 6));
    camera.camera(dt);
    wool.advance(still ? 1 : dt);
    const target = Number(scene.byDate);
    scene.morph +=
      Math.sign(target - scene.morph) * Math.min(Math.abs(target - scene.morph), still ? 1 : dt / 1.7);
    const focus =
      scene.chosen !== null && scene.chosen !== scene.FREE && !scene.byDate && !state[scene.chosen].out;
    quiet += ((focus ? 0.8 : 0) - quiet) * (still ? 1 : 1 - Math.exp(-dt * 8));
    if (!still)
      for (debt = Math.min(debt + dt, STEP * 5); debt >= STEP; debt -= STEP) wool.simulate(STEP, touch);
    wool.packRopes();
    const reading = casting !== null;
    if (reading) wool.ropes.count = 0;
    else update();
    gl.draw({
      mvp: view.mvp,
      light: illuminationMap.light3(),
      cell: view.cell,
      round: view.round,
      framed: view.framed,
      view: [view.w, view.h],
      time: scene.time,
      alive: still ? 0.6 : 1,
      part: reading ? clear : scene.part,
      kind: reading ? neutral : scene.kind,
      morph: reading ? 0 : scene.morph,
      quiet: reading ? 0 : quiet,
      monthSel: scene.byDate && scene.morph > 0.8 ? scene.monthAt : -1,
      disp: sheet.u,
      glow: reading ? dark : illuminationMap.shine(),
      ropes: wool.ropes,
      balls: wool.balls,
      shadowSize: view.shadow,
      growth: scene.growth,
      since: Number(scene.growth[0] >= 0),
      cast: casting === null ? CELLS : Math.floor(CELLS * casting),
    });
    slow = slow * 0.96 + (dt > 0.024 ? 0.04 : 0);
    if (slow > 0.7 && scene.quality > 0.55 && scene.time > 3) {
      scene.quality *= 0.8;
      view.shadow = 1024;
      slow = 0;
      layout();
    }
  }
  gl.load(cloth);
  layout();
  view.turn = [...view.turnTo];
  camera.camera(1);
  window.addEventListener('resize', layout, { signal });
  calm.addEventListener('change', finish, { signal });
  requestAnimationFrame(frame);
  return {
    cast,
    finish,
    layout,
    refreshLight() {
      illuminationMap = illumination(scene);
    },
  };
}
