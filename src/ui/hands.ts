import { COLS } from '../cloth/pieces.ts';
import type { Camera } from './camera.ts';
import type { Grab, Scene } from './scene.ts';
import { knot, letGo } from './sound.ts';
import type { Strands } from './strands.ts';
export function hands(
  scene: Scene,
  camera: Camera,
  wool: Strands,
  speak: (quick?: boolean) => void,
  signal: AbortSignal,
) {
  const { state, canvas, view, parts, lists, sheet, leanTo, calm } = scene;
  const { project, unproject, place, cellUnder, whatIsAt, aim } = camera;
  const { tails, tug, run, knitBack, strandFor } = wool;
  const TUG = 120;
  function select(k: number | null, quick: boolean) {
    scene.chosen = k;
    scene.pinned = k !== null;
    speak(quick);
  }
  function nearestTail(px: number, py: number) {
    let best = null,
      low = 30;
    for (const t of tails) {
      if (state[t.k].out || scene.byDate) continue;
      for (const q of t.yarn.p) {
        const [x, y] = project(q[0], q[1], q[2]),
          d = Math.hypot(x - px, y - py);
        if (d < low) {
          low = d;
          best = t.k;
        }
      }
    }
    return best;
  }
  function pointerDown(e: PointerEvent) {
    if (!e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    const under = cellUnder(e.clientX, e.clientY),
      tail = nearestTail(e.clientX, e.clientY);
    if (!under && tail === null) {
      scene.grab = null;
      if (!scene.byDate) choose(null);
      return;
    }
    const at = under ? whatIsAt(under.cell) : { k: scene.FREE, month: undefined };
    scene.grab = {
      id: e.pointerId,
      k: tail ?? at.k,
      month: at.month,
      under: under || { gx: 25, gy: 64 },
      x0: e.clientX,
      y0: e.clientY,
      x: e.clientX,
      y: e.clientY,
      moved: false,
      v: 0,
      t: performance.now(),
    };
    canvas.classList.add('holding');
    scene.dirty = 3;
  }
  function pointerMove(e: PointerEvent) {
    if (!e.isPrimary) return;
    if (view.framed) {
      leanTo[0] = (e.clientX / view.w) * 2 - 1;
      leanTo[1] = 1 - (e.clientY / view.h) * 2;
    }
    scene.dirty = 3;
    if (!scene.grab || scene.grab.id !== e.pointerId) {
      if (e.pointerType === 'mouse' && !scene.byDate) hover(e);
      return;
    }
    const step = Math.hypot(e.clientX - scene.grab.x, e.clientY - scene.grab.y),
      now = performance.now();
    scene.grab.v = scene.grab.v * 0.7 + (step / Math.max(1, now - scene.grab.t)) * 0.3;
    scene.grab.t = now;
    scene.grab.x = e.clientX;
    scene.grab.y = e.clientY;
    if (
      !scene.grab.moved &&
      Math.hypot(scene.grab.x - scene.grab.x0, scene.grab.y - scene.grab.y0) > 7
    ) {
      scene.grab.moved = true;
      if (scene.byDate) return;
      const s = state[scene.grab.k],
        fate = parts[scene.grab.k].fate;
      if (fate === 'pour' && s.out < parts[scene.grab.k].stitches && s.mode !== 'running') {
        s.mode = 'held';
        s.speed = 0;
        scene.grab.pulling = true;
        if (!calm.matches) strandFor(scene.grab.k);
      }
      if (fate === 'stuck' && !calm.matches) {
        tug.on = 1;
        tug.k = scene.grab.k;
      }
      select(scene.grab.k, true);
    }
    if (scene.byDate) {
      if (scene.grab.moved) scrub(e.clientX, e.clientY);
      return;
    }
    if (scene.grab.pulling && scene.grab.moved) {
      const s = state[scene.grab.k];
      const was = Math.floor(s.out);
      s.out = Math.min(parts[scene.grab.k].stitches, s.out + step * 0.42);
      letGo(Math.floor(s.out) - was, scene.grab.v * 420);
      if (s.out >= parts[scene.grab.k].stitches) {
        run(scene.grab.k);
        speak(true);
        scene.grab.pulling = false;
      }
    }
  }
  function pointerUp(e: PointerEvent) {
    if (!scene.grab || scene.grab.id !== e.pointerId) return;
    const g = scene.grab;
    scene.grab = null;
    canvas.classList.remove('holding');
    scene.dirty = 3;
    if (g.moved && !scene.byDate) aim();
    if (!g.moved) {
      if (scene.byDate) {
        if (g.month !== undefined) pickMonth(g.month);
      } else choose(g.k);
      return;
    }
    if (g.pulling) {
      const s = state[g.k];
      if (s.out / parts[g.k].stitches > 0.045 || g.v > 0.7) {
        s.speed = Math.min(700, g.v * 300);
        run(g.k);
      } else knitBack([g.k]);
      speak();
    }
    if (tug.on) slip(g);
  }
  function slip(g: Grab) {
    if (!tug.on) return;
    tug.on = 0;
    knot();
    const d = pullOf(g);
    sheet.kick(g.under.gx, g.under.gy, [-d[0] * 16, -d[1] * 16, 260], 4);
    if (!scene.calm.matches && navigator.vibrate) navigator.vibrate(12);
  }
  function pullOf(g: Grab) {
    const a = unproject(g.x0, g.y0),
      b = unproject(g.x, g.y);
    return [b[0] - a[0], b[1] - a[1]];
  }

  let hoverTimer = 0;
  function hover(e: PointerEvent) {
    clearTimeout(hoverTimer);
    const { clientX: x, clientY: y } = e;
    hoverTimer = window.setTimeout(() => {
      if (
        signal.aborted ||
        canvas.inert ||
        scene.grab ||
        scene.byDate ||
        scene.pinned ||
        scene.label.contains(document.activeElement)
      )
        return;
      const u = cellUnder(x, y),
        k = nearestTail(x, y) ?? (u ? whatIsAt(u.cell).k : null);
      if (k !== scene.chosen) {
        scene.chosen = k;
        speak(true);
      }
    }, 90);
  }
  function choose(k: number | null) {
    select(scene.pinned && k === scene.chosen ? null : k, false);
  }

  function scrub(x: number, y: number) {
    const u = cellUnder(Math.max(2, Math.min(view.w - 2, x)), y);
    if (!u) return;
    const at = whatIsAt(u.cell);
    if (at.month !== undefined && at.month !== scene.monthAt) {
      scene.monthAt = at.month;
      speak(true);
    }
  }
  function pickMonth(m: number) {
    scene.monthAt = m;
    speak();
  }

  // What the hands do to the cloth, once per physics step.
  function touch() {
    if (!scene.grab?.moved || scene.byDate) return;
    const d = pullOf(scene.grab),
      far = Math.hypot(...d) || 1,
      fate = parts[scene.grab.k].fate,
      { gx, gy } = scene.grab.under;
    const give = { keep: 26, stuck: 84, melt: 14, pour: 16, free: 0 }[fate],
      move = (give * (1 - Math.exp(-far / 90))) / far;
    if (fate === 'pour') {
      const live =
          lists[scene.grab.k][
            Math.min(parts[scene.grab.k].stitches - 1, Math.floor(state[scene.grab.k].out))
          ],
        a = place((live % COLS) + 0.5, Math.floor(live / COLS) + 0.5),
        b = unproject(scene.grab.x, scene.grab.y);
      const q = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      sheet.hold(
        live % COLS,
        live / COLS,
        [((b[0] - a[0]) / q) * give, ((b[1] - a[1]) / q) * give, 12],
        2.2,
        0.22,
      );
    } else if (fate !== 'free')
      sheet.hold(
        gx,
        gy,
        [d[0] * move, d[1] * move, fate === 'stuck' ? 26 * Math.min(1, far / 80) : 10],
        fate === 'stuck' ? 3.4 : 5,
        0.3,
      );
    if (tug.on && far > TUG + 60) {
      slip(scene.grab);
      scene.grab = null;
      canvas.classList.remove('holding');
    }
  }

  let rest: number[] | null = null;
  const tilt = (e: DeviceOrientationEvent) => {
    if (e.gamma === null || e.beta === null || view.framed) return;
    if (!rest) rest = [e.gamma, e.beta];
    leanTo[0] = Math.max(-1, Math.min(1, (e.gamma - rest[0]) / 28));
    leanTo[1] = Math.max(-1, Math.min(1, -(e.beta - rest[1]) / 28));
  };
  if (window.DeviceOrientationEvent) {
    // iOS only hands out the tilt sensor after a tap, so the first tap on the wool asks for it.
    const request = (
      DeviceOrientationEvent as typeof DeviceOrientationEvent & {
        requestPermission?: () => Promise<string>;
      }
    ).requestPermission?.bind(DeviceOrientationEvent);
    if (request)
      canvas.addEventListener(
        'click',
        () => {
          if (!calm.matches)
            request()
              .then((a) => {
                if (a === 'granted') window.addEventListener('deviceorientation', tilt, { signal });
              })
              .catch(() => {});
        },
        { once: true, signal },
      );
    else window.addEventListener('deviceorientation', tilt, { signal });
  }

  canvas.addEventListener('pointerdown', pointerDown, { signal });
  canvas.addEventListener('pointermove', pointerMove, { signal });
  canvas.addEventListener('pointerup', pointerUp, { signal });
  canvas.addEventListener('pointercancel', pointerUp, { signal });
  return touch;
}
