import { COLS } from '../cloth/pieces.ts';
import { month, size } from '../copy/words.ts';
import type { Camera } from './camera.ts';
import { el } from './dom.ts';
import type { Scene } from './scene.ts';

export function tapes(scene: Scene, camera: Camera, root: HTMLElement) {
  const bands = scene.cloth.calendar.map((c) => ({
    c,
    node: el('i'),
    row: (c.start + c.stitches / 2) / COLS,
  }));
  root.replaceChildren(...bands.map((b) => b.node));
  function position(row: number) {
    return camera.project(...camera.place(COLS, row));
  }
  return () => {
    root.classList.toggle('on', scene.byDate && scene.morph > 0.8);
    if (!scene.byDate) return;
    const active = bands.find((b) => b.c.month === scene.monthAt);
    if (!active) return;
    const selected = position(active.row)[1];
    let low = -99,
      year = 0;
    for (const { c, node, row } of bands) {
      const [x, y] = position(row),
        now = c.month === scene.monthAt;
      const fits = now || (y - low > 20 && Math.abs(y - selected) > 20);
      node.hidden = !fits;
      if (!fits) continue;
      const yy = Math.floor(c.month / 12);
      const name = c.month ? month(c.month).slice(0, 3) + (year === yy ? '' : ` ${yy}`) : 'Undated';
      if (node.textContent !== name) node.textContent = name;
      node.classList.toggle('now', now);
      year = yy;
      if (!now) low = y;
      node.style.transform = `translate(${Math.min(x - 5, scene.view.w - 72)}px,${Math.max(12, y)}px) translateY(-50%)`;
    }
  };
}
export function datePanel(scene: Scene, choose: (m: number) => void) {
  const select = el('select');
  select.setAttribute('aria-label', 'Month written');
  const rows = scene.cloth.calendar;
  for (const band of rows) select.add(new Option(month(band.month), String(band.month)));
  select.value = String(scene.monthAt);
  select.onchange = () => choose(Number(select.value));
  return select;
}
export function monthWords(scene: Scene) {
  const band = scene.cloth.calendar.find((b) => b.month === scene.monthAt);
  if (!band) return { title: 'No dated files', facts: 'This snapshot has no dated stitches.' };
  const amounts = scene.parts
    .flatMap((p) =>
      p.members.map((d) => ({
        name: d.title,
        bytes: d.months.find((m) => m.month === band.month)?.bytes ?? 0,
      })),
    )
    .filter((d) => d.bytes)
    .sort((a, b) => b.bytes - a.bytes);
  const total = amounts.reduce((n, d) => n + d.bytes, 0);
  return {
    title: band.month ? `${size(total)} written in ${month(band.month)}` : 'Files without a date',
    facts: band.month
      ? `Mostly ${amounts
          .slice(0, 3)
          .map((d) => d.name)
          .join(', ')}. Newest on top. Slide down the rows to go back.`
      : 'The snapshot did not date this space.',
  };
}
