import { COLS, ROWS } from '../cloth/pieces.ts';
import type { Renderer } from '../cloth/render.ts';
import { fateNames, size } from '../copy/words.ts';
import type { Phone } from '../core/phone.ts';
import { makeCamera } from './camera.ts';
import { el } from './dom.ts';
import { illumination } from './glow.ts';
import { type Scene, sceneFor } from './scene.ts';
import { makeStrands } from './strands.ts';

// Draw the original cloth, even in the middle of a rehearsal. Never capture the DOM.
export function picture(scene: Scene, renderer: Renderer) {
  const { canvas } = scene;
  const still = sceneFor(scene.cloth, canvas, scene.label);
  const camera = makeCamera(still);
  const { view } = still;
  view.w = 450;
  view.h = 900;
  view.round = 46;
  view.framed = true;
  view.cell = [390 / COLS, 838 / ROWS];
  camera.camera(1);
  const wool = makeStrands(still, camera);
  wool.reset();
  wool.packRopes();
  const light = illumination(still);
  const image = el('canvas');
  image.width = 900;
  image.height = 1800;
  const ctx = image.getContext('2d');
  if (!ctx) throw new Error('Cannot draw a picture in this browser.');
  const { width, height } = canvas;
  try {
    canvas.width = image.width;
    canvas.height = image.height;
    renderer.draw({
      mvp: view.mvp,
      light: light.light3(),
      cell: view.cell,
      round: view.round,
      framed: true,
      view: [view.w, view.h],
      time: 0,
      alive: 0,
      part: still.part,
      kind: still.kind,
      morph: 0,
      quiet: 0,
      monthSel: -1,
      disp: still.sheet.u,
      glow: light.shine(),
      ropes: wool.ropes,
      balls: wool.balls,
      shadowSize: view.shadow,
      growth: still.growth,
      cast: COLS * ROWS,
    });
    ctx.drawImage(canvas, 0, 0);
  } finally {
    canvas.width = width;
    canvas.height = height;
    scene.dirty = 3;
  }
  return image;
}

export function share(phone: Phone, image: HTMLCanvasElement, example: boolean) {
  const panel = el('div'),
    result = el('canvas'),
    label = el('label'),
    check = el('input'),
    link = el('a', 'Save picture');
  result.width = 1200;
  result.height = 1350;
  result.className = 'picture';
  result.setAttribute('aria-label', 'The knitted phone and storage totals');
  check.type = 'checkbox';
  label.append(check, ' Include top app names');
  link.download = 'Loose Ends.png';
  const names = new Set<string>();
  for (const d of phone.deposits) if (d.owner.kind === 'app') names.add(d.owner.name);
  function draw() {
    const ctx = result.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffe94d';
    ctx.fillRect(0, 0, result.width, result.height);
    ctx.drawImage(image, 0, 75, 600, 1200);
    ctx.fillStyle = '#16245c';
    ctx.font = '80px Jacquard, serif';
    ctx.fillText('Loose Ends', 635, 185);
    ctx.font = '600 52px Instrument, sans-serif';
    ctx.fillText(example ? 'Example iPhone' : 'My iPhone', 635, 285);
    ctx.font = '700 78px Instrument, sans-serif';
    ctx.fillText(`${size(phone.free)} free`, 635, 420, 525);
    ctx.font = '500 38px Instrument, sans-serif';
    let y = 560;
    for (const fate of ['keep', 'pour', 'stuck', 'melt'] as const) {
      const total = phone.deposits.reduce((n, d) => n + (d.fate === fate ? d.bytes : 0), 0);
      ctx.fillText(fateNames[fate], 635, y);
      ctx.textAlign = 'right';
      ctx.fillText((fate === 'pour' ? 'Up to ' : '') + size(total), 1150, y, 250);
      ctx.textAlign = 'left';
      y += 82;
    }
    if (phone.unexplained) ctx.fillText(`Unidentified · ${size(phone.unexplained)}`, 635, y, 515);
    ctx.font = '500 30px Instrument, sans-serif';
    ctx.fillText('Listed sizes can overlap.', 635, y + 68);
    if (check.checked)
      for (const [i, name] of [...names].slice(0, 4).entries())
        ctx.fillText(name, 635, 1060 + i * 48, 510);
    link.href = result.toDataURL('image/png');
  }
  check.onchange = draw;
  draw();
  if (names.size) panel.append(label);
  panel.append(link, result);
  return panel;
}
