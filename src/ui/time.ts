import { COLS } from '../cloth/pieces.ts';
import { gb, month, size } from '../copy/words.ts';
import type { Camera } from './camera.ts';
import { el, h } from './dom.ts';
import type { Label } from './label.ts';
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
export function months(scene: Scene, refresh: () => void) {
  const { calendar } = scene.cloth;
  const last = calendar.length - 1;
  const slider = h('input.month', { type: 'range', min: 0, max: last, 'aria-label': 'Month' });
  slider.onfocus = () => slider.classList.add('shown');
  slider.oninput = () => {
    scene.monthAt = calendar[last - slider.valueAsNumber].month;
    refresh();
  };
  return (): Label => {
    const index = calendar.findIndex((b) => b.month === scene.monthAt);
    const band = calendar[index];
    if (!band)
      return { key: 'empty', title: 'No dated files', facts: 'This snapshot has no dated stitches.' };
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
    slider.valueAsNumber = last - index;
    slider.setAttribute('aria-valuetext', `${month(band.month)}, ${size(total)}`);
    const label = {
      key: 'date',
      more: () => {
        slider.classList.remove('shown');
        return [slider];
      },
    };
    if (!band.month)
      return { ...label, title: 'Files without a date', facts: 'The snapshot did not date this space.' };
    const share = total / scene.parts.reduce((n, p) => (p.fate === 'free' ? n : n + p.bytes), 0);
    const names = amounts.slice(0, 3).map((d) => `${d.name} ${size(d.bytes)}`);
    return {
      ...label,
      big: total >= 100e6 ? gb(total) : undefined,
      title: `${total >= 100e6 ? 'GB' : size(total)} written in ${month(band.month)}`,
      facts: `Mostly ${new Intl.ListFormat('en-GB').format(names)}.${share > 0.2 ? ` That is ${Math.round(share * 100)}% of everything here.` : ''}${scene.monthAt === scene.cloth.last ? ' Slide down the rows to go back.' : ''}`,
    };
  };
}
