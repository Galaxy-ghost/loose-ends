import { COLS } from '../cloth/pieces.ts';
import { gb, month, size } from '../copy/words.ts';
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
      const fits = now || (y - low > 25 && Math.abs(y - selected) > 25);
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
  if (!band.month)
    return { title: 'Files without a date', facts: 'The snapshot did not date this space.' };
  const share = total / scene.parts.reduce((n, p) => (p.fate === 'free' ? n : n + p.bytes), 0);
  const names = amounts.slice(0, 3).map((d) => `${d.name} ${size(d.bytes)}`);
  return {
    big: total >= 5e7 ? gb(total) : undefined,
    title: `${total >= 5e7 ? 'GB' : size(total)} written in ${month(band.month)}`,
    facts: `Mostly ${new Intl.ListFormat('en-GB').format(names)}.${share > 0.2 ? ` That is ${Math.round(share * 100)}% of everything here.` : ''}${scene.monthAt === scene.cloth.last ? ' Slide down the rows to go back.' : ''}`,
  };
}
