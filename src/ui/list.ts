import type { Piece } from '../cloth/pieces.ts';
import { facts, fateNames, size } from '../copy/words.ts';
import { button, el } from './dom.ts';

export function list(parts: Piece[], choose: (k: number) => void) {
  const nav = el('nav');
  nav.setAttribute('aria-label', 'Everything on this phone');
  const order = parts.map((_, k) => k).sort((a, b) => parts[b].bytes - parts[a].bytes);
  for (const k of order) {
    const p = parts[k];
    const b = button(p.title, () => choose(k));
    b.append(el('small', `${size(p.bytes)}${p.fate === 'free' ? '' : ` · ${fateNames[p.fate]}`}`));
    nav.append(b);
  }
  return nav;
}

export function details(p: Piece) {
  const content = el('div');
  if (p.members.length > 1) {
    const group = el('details');
    group.append(el('summary', 'What’s in this piece'));
    group.addEventListener(
      'toggle',
      () => {
        for (const d of p.members)
          group.append(el('h4', `${d.title} · ${size(d.bytes)}`), el('p', facts(d)));
      },
      { once: true },
    );
    content.append(group);
  }
  const files = p.members
    .flatMap((d) => d.largest)
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 8);
  if (files.length) {
    const paths = el('details');
    paths.append(el('summary', 'Largest files'));
    for (const file of files) paths.append(el('small', size(file.bytes)), el('code', file.path));
    content.append(paths);
  }
  return content;
}
