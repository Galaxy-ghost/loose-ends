import { size } from '../copy/words.ts';
import { compare } from '../core/compare.ts';
import type { Phone } from '../core/phone.ts';
import { type Summary, summarize, summaryId } from '../core/summary.ts';
import { h } from './dom.ts';
import type { Scene } from './scene.ts';

const WORTH_NAMING = 50e6;

export function since(scene: Scene, phone: Phone, older: Summary) {
  const changes = compare(older, summarize(phone));
  const titles = new Map(phone.deposits.map((d) => [summaryId(d.id), d.title]));
  const delta = new Map(changes.map((c) => [c.id, c.delta]));
  const colors = new Map<string, string>();
  scene.parts.forEach((p, k) => {
    for (const d of p.members) colors.set(summaryId(d.id), scene.cloth.yarn[k]);
    const added = p.members.reduce((n, d) => n + Math.max(0, delta.get(summaryId(d.id)) ?? 0), 0);
    scene.growth[k] = p.bytes ? Math.round((p.stitches * added) / p.bytes) : 0;
  });

  const total = (sign: number) => changes.reduce((s, c) => s + Math.max(0, sign * c.delta), 0);
  const top = Math.abs(changes[0]?.delta ?? 0);
  function ledger() {
    const panel = h('div.ledger');
    for (const [title, sign] of [
      ['Came in', 1],
      ['Went out', -1],
    ] as const) {
      const all = changes.filter((c) => Math.sign(c.delta) === sign);
      if (!all.length) continue;
      const named = all.filter((c) => Math.abs(c.delta) >= WORTH_NAMING);
      const list = h(
        'ul',
        null,
        named.map((c, i) =>
          h(
            'li',
            null,
            h(
              'span.name',
              null,
              titles.get(c.id) ?? c.older?.title,
              c.kind === 'arrived' ? h('em', null, ' new') : null,
            ),
            h('span.size', null, size(Math.abs(c.delta))),
            strand(Math.abs(c.delta) / top, colors.get(c.id) ?? '#8fa0c8', sign < 0, i),
          ),
        ),
      );
      const small = all.slice(named.length);
      if (small.length)
        list.append(
          h(
            'li',
            null,
            `${small.length} smaller ${small.length === 1 ? 'change' : 'changes'}`,
            h('span.size', null, size(small.reduce((sum, c) => sum + Math.abs(c.delta), 0))),
          ),
        );
      panel.append(h('section', null, h('h3', null, title), list));
    }
    if (!changes.length) panel.append(h('p', null, 'The listed sizes have not changed.'));
    return panel;
  }
  return { ledger, came: total(1), left: total(-1), older };
}
// A length of two-ply yarn. What went out leaves only the holes it was sewn through.
function strand(share: number, color: string, gone: boolean, i: number) {
  const id = `ply${i}`,
    bar = gone
      ? `<defs><pattern id="holes${i}" width="8" height="12" patternUnits="userSpaceOnUse"><circle cx="4" cy="6" r="1.7" fill="#16245c"/></pattern></defs><rect width="100%" height="12" fill="url(#holes${i})"/>`
      : `<defs><pattern id="${id}" width="8" height="12" patternUnits="userSpaceOnUse"><path d="M-1 10.5L9 1.5" stroke="#16245c" stroke-opacity=".55" stroke-width="1.3"/></pattern></defs><rect x=".7" y="1.7" width="calc(100% - 1.4px)" height="8.6" rx="4.3" fill="${color}"/><rect x=".7" y="1.7" width="calc(100% - 1.4px)" height="8.6" rx="4.3" fill="url(#${id})" stroke="#16245c" stroke-width="1.2"/>`;
  return h('i.strand', {
    style: `width:${Math.max(5, share * 100)}%`,
    html: `<svg width="100%" height="12" aria-hidden="true">${bar}</svg>`,
  });
}
