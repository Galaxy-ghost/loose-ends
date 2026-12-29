import type { Piece } from '../cloth/pieces.ts';
import { description, size } from '../copy/words.ts';
import type { FileSample } from '../core/phone.ts';
import { h, path } from './dom.ts';

const groups = [
  ['pour', 'With a loose end', 'You can clear these yourself.'],
  ['melt', 'Goes by itself', 'iOS lets go of this when space runs low.'],
  ['stuck', 'Knotted', 'Nothing in Settings removes this.'],
  ['keep', 'Bound off', 'Yours, or the phone needs it.'],
  ['unnamed', 'Undyed', 'Your iPhone counts this as used, but the file does not say what it is.'],
];
function file(f: FileSample) {
  const cut = f.path.lastIndexOf('/') + 1;
  return h(
    'li',
    null,
    h('b', null, f.path.slice(cut)),
    h('span.size', null, size(f.bytes)),
    h('span.where', null, path(f.path.slice(0, cut))),
  );
}
function row(p: Piece, k: number, swatch: HTMLCanvasElement, onFind: () => void) {
  const id = `piece-${k}`,
    inside = h('div.inside', { id, hidden: true });
  function fill() {
    const files = p.members
      .flatMap((d) => d.largest)
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 8);
    const members = p.members.length > 1 ? p.members.slice(0, 8) : [];
    inside.append(
      h('p', null, description(p)),
      h(
        'button.find',
        { type: 'button', onclick: onFind },
        p.fate === 'pour' && p.stitches ? 'Go and pull it' : 'Show it in the cloth',
      ),
    );
    if (members.length)
      inside.append(
        h('h5', null, 'The biggest in here'),
        h(
          'ul.members',
          null,
          members.map((m) => h('li', null, m.title, h('span.size', null, size(m.bytes)))),
        ),
      );
    if (files.length)
      inside.append(h('h5', null, 'Largest files'), h('ol.files', null, files.map(file)));
  }
  const button = h(
    'button.piece',
    {
      type: 'button',
      'aria-expanded': 'false',
      'aria-controls': id,
      onclick: () => {
        if (!inside.firstChild) fill();
        inside.hidden = !inside.hidden;
        button.setAttribute('aria-expanded', String(!inside.hidden));
      },
    },
    swatch,
    h('span.name', null, p.title),
    h('span.size', null, size(p.bytes)),
  );
  return h('li', null, button, inside);
}
export function sampler(
  parts: Piece[],
  swatch: (k: number) => HTMLCanvasElement,
  choose: (k: number) => void,
) {
  const pieces = parts.map((p, k) => ({ p, k, fate: p.id === 'unexplained' ? 'unnamed' : p.fate }));
  return h(
    'div.sampler',
    null,
    groups.map(([fate, title, says]) => {
      const mine = pieces.filter((item) => item.fate === fate).sort((a, b) => b.p.bytes - a.p.bytes);
      if (!mine.length) return null;
      const total = mine.reduce((sum, { p }) => sum + p.bytes, 0);
      return h(
        'section',
        null,
        h('h3', null, title, h('span.size', null, size(total))),
        h('p', null, says),
        h(
          'ul.pieces',
          null,
          mine.map(({ p, k }) => row(p, k, swatch(k), () => choose(k))),
        ),
      );
    }),
  );
}
