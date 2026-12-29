import type { Piece } from '../cloth/pieces.ts';
import { remedies } from '../copy/remedies.ts';
import { el, link } from './dom.ts';

export function steps(piece: Piece) {
  const panel = el('div');
  panel.className = 'steps';
  for (const id of new Set(piece.members.map((d) => d.remedy))) {
    if (!id) continue;
    const r = remedies[id];
    const list = el('ol');
    for (const step of r.steps) list.append(el('li', step));
    const sources = el('p');
    for (const source of r.sources) sources.append(link(source.label, source.url), ' ');
    panel.append(
      el('h3', r.title),
      list,
      el('h4', 'What it costs'),
      el('p', r.cost),
      el('h4', 'What to expect'),
      el('p', r.expect),
      el('h4', 'How sure are we?'),
      el('p', r.evidence),
      sources,
    );
  }
  return panel;
}
