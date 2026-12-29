import { beforeOpening, blank } from '../cloth/fabric.ts';
import { CELLS, COLS, ROWS } from '../cloth/pieces.ts';
import type { Camera } from './camera.ts';
import { byId } from './dom.ts';
import { illumination } from './glow.ts';
import { widest } from './hole.ts';
import { MAX_FALL, type Scene, STEP } from './scene.ts';
import { castRow, letGo } from './sound.ts';
import type { Strands } from './strands.ts';

export function animate(
  scene: Scene,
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
    since = 0;
  const room = byId('room');
  let spot: ReturnType<typeof widest> = null,
    roomKey = '';
  function placeRoom(changed: boolean) {
    const [w, h] = view.cell;
    const key = [w, h, view.focusTo[1], scene.labelHeight, scene.byDate, view.framed].join();
    if (changed || key !== roomKey) {
      roomKey = key;
      const hidden = scene.byDate ? 0 : Math.max(0, -view.focusTo[1] / h);
      const last = (view.h - scene.labelHeight - 50) / h + hidden;
      spot =
        view.framed || scene.reading
          ? null
          : widest(
              illuminationMap.open,
              COLS,
              ROWS,
              (5.2 * h) / w,
              Math.ceil(hidden + 50 / h),
              Math.floor(last),
            );
      room.style.fontSize = spot ? `${Math.max(16, Math.min(46, spot.h * h * 0.62))}px` : '';
      if (!spot) room.style.transform = '';
    }
    const show = scene.showRoom && (scene.morph <= 0.02 || scene.morph >= 0.98);
    // When a full phone leaves no room for the number, put it just below the sound toggle.
    const small = !view.framed && !scene.byDate && !spot;
    room.classList.toggle('on', show && (!!spot || small));
    room.classList.toggle('small', small);
    if (show && spot) {
      const [x, y] = camera.project(...camera.place(spot.gx, spot.gy));
      room.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${Math.min(1.15, Math.max(0.55, view.zoom))})`;
    }
  }
  function layout() {
    camera.layout();
    wool.reset();
  }
  function advanceReading(dt: number) {
    const r = scene.reading;
    if (!r) return;
    const phase = r.stage,
      rows = Math.floor(r.on / COLS);
    r.step(dt, calm.matches);
    if (phase !== r.stage) {
      if (r.stage === 'on') {
        scene.renderer.load(blank());
        wool.feed.reset([0, 0, 20], [0, view.h, 40]);
      }
      if (r.stage === 'back' || r.stage === 'done') scene.renderer.load(cloth);
      if (r.stage === 'done' && !calm.matches) {
        for (const t of wool.tails) {
          const a = camera.stitchAt(scene.lists[t.k][0]);
          t.yarn.reset(a, [a[0] + 26, a[1] + 34, a[2] + 30]);
        }
      }
    }
    const next = Math.floor(r.on / COLS);
    if (r.stage === 'on' && next !== rows) castRow(next);
  }
  function replay(dt: number) {
    const left = scene.replay;
    scene.replay = calm.matches ? 0 : Math.max(0, left - dt);
    if (left > 0) {
      const share = Math.min(1, scene.replay / 1.7);
      for (const [k, s] of state.entries()) {
        const count = scene.growth[k];
        s.out = count * share + (count && share === 1 && cloth.parts[k].copies ? MAX_FALL : 0);
      }
      if (share < 1) letGo(1, 500);
    }
    since +=
      ((scene.since && !scene.replay ? 1 : 0) - since) * (calm.matches ? 1 : 1 - Math.exp(-dt * 5));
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
    if (document.hidden || (calm.matches && scene.dirty <= 0 && !scene.reading)) return;
    scene.dirty--;
    advanceReading(dt);
    replay(dt);
    update();
    if (signal.aborted) return;
    const still = calm.matches;
    scene.time += still ? 0 : dt;
    for (let k = 0; k < 2; k++) lean[k] += (leanTo[k] - lean[k]) * (still ? 0 : 1 - Math.exp(-dt * 6));
    camera.camera(dt);
    wool.advance(still ? 1 : dt);
    const target = Number(scene.byDate);
    scene.morph +=
      Math.sign(target - scene.morph) *
      Math.min(Math.abs(target - scene.morph), still ? 1 : dt / (scene.since ? 0.34 : 1.7));
    const focus =
      scene.chosen !== null && scene.chosen !== scene.FREE && !scene.byDate && !state[scene.chosen].out;
    quiet += ((focus ? 0.8 : 0) - quiet) * (still ? 1 : 1 - Math.exp(-dt * 8));
    if (!still)
      for (debt = Math.min(debt + dt, STEP * 5); debt >= STEP; debt -= STEP) wool.simulate(STEP, touch);
    wool.packRopes();
    const reading = scene.reading;
    const lamp = illuminationMap.shine();
    placeRoom(!!lamp);
    if (reading?.stage === 'dye')
      scene.part[scene.FREE * 4] = reading.open * cloth.lists[scene.FREE].length;
    scene.renderer.draw({
      mvp: view.mvp,
      light: illuminationMap.light3(),
      cell: view.cell,
      round: view.round,
      framed: view.framed,
      view: [view.w, view.h],
      time: scene.time,
      alive: still ? 0.6 : 1,
      part: scene.part,
      kind: scene.kind,
      morph: reading ? 0 : scene.morph,
      quiet: reading ? 0 : quiet,
      monthSel: scene.byDate && scene.morph > 0.8 ? scene.monthAt : -1,
      disp: sheet.u,
      glow: lamp,
      ropes: wool.ropes,
      balls: wool.balls,
      shadowSize: view.shadow,
      growth: scene.growth,
      since,
      dye:
        reading?.stage === 'dye'
          ? [reading.dye, 1]
          : reading?.stage === 'on' || reading?.stage === 'fall'
            ? [0, 1]
            : [1, 0],
      cast: reading ? reading.on - 1 : CELLS,
    });
    slow = slow * 0.96 + (dt > 0.024 ? 0.04 : 0);
    if (slow > 0.7 && scene.quality > 0.55 && scene.time > 3) {
      scene.quality *= 0.8;
      view.shadow = 1024;
      slow = 0;
      layout();
    }
  }
  function load() {
    const phase = scene.reading?.stage;
    scene.renderer.load(
      phase === 'dye' ? beforeOpening(cloth) : phase === 'on' || phase === 'fall' ? blank() : cloth,
    );
  }
  load();
  layout();
  view.turn = [...view.turnTo];
  camera.camera(1);
  window.addEventListener('resize', layout, { signal });
  calm.addEventListener('change', finish, { signal });
  requestAnimationFrame(frame);
  return {
    finish,
    layout,
    load,
    refreshLight() {
      illuminationMap = illumination(scene);
    },
  };
}
