import { size } from '../copy/words.ts';
import { compare } from '../core/compare.ts';
import type { Phone } from '../core/phone.ts';
import { type Summary, summarize, summaryId } from '../core/summary.ts';
import { el } from './dom.ts';
import type { Scene } from './scene.ts';

export function since(scene: Scene, phone: Phone, older: Summary) {
  const changes = compare(older, summarize(phone));
  const titles = new Map(phone.deposits.map((d) => [summaryId(d.id), d.title]));
  const delta = new Map(changes.map((c) => [c.id, c.delta]));
  scene.parts.forEach((p, k) => {
    const added = p.members.reduce((n, d) => n + Math.max(0, delta.get(summaryId(d.id)) ?? 0), 0);
    scene.growth[k] = p.bytes ? Math.round((p.stitches * added) / p.bytes) : 0;
  });
  const panel = el('div');
  panel.append(
    el('p', 'Bright stitches show how much each group grew. Some files can share the same data.'),
  );
  for (const [name, sign] of [
    ['New or larger', 1],
    ['Smaller or gone', -1],
  ] as const) {
    const items = changes.filter((c) => Math.sign(c.delta) === sign);
    if (!items.length) continue;
    panel.append(el('h3', name));
    for (const c of items)
      panel.append(
        el(
          'p',
          `${titles.get(c.id) ?? c.older?.title} · ${size(Math.abs(c.delta))} ${c.kind === 'left' ? 'gone' : sign > 0 ? 'more' : 'less'}`,
        ),
      );
  }
  if (!changes.length) panel.append(el('p', 'The listed sizes have not changed.'));
  return panel;
}
