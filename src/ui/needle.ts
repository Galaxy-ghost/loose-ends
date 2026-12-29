import { h } from './dom.ts';
export type Place = 'kind' | 'date' | 'list' | 'since';
export function needle(onPick: (place: Place) => void) {
  const ring = h('i.ring'),
    loops = h('i.loops'),
    rod = h('div.rod', { 'aria-hidden': 'true' });
  const places: { id: Place; label: string }[] = [
    { id: 'kind', label: 'By kind' },
    { id: 'date', label: 'By date' },
    { id: 'list', label: 'List' },
    { id: 'since', label: 'Since' },
  ];
  const buttons = new Map(
    places.map((p) => [p.id, h('button', { type: 'button', onclick: () => onPick(p.id) }, p.label)]),
  );
  const words = h('div.places', { role: 'group', 'aria-label': 'Ways to look at the phone' }, [
    ...buttons.values(),
  ]);
  const el = h('div.needle', null, rod, loops, ring, words);
  let at: Place = 'kind';

  function move() {
    const b = buttons.get(at);
    if (!b || !el.offsetWidth) return;
    ring.style.transform = `translateX(${b.offsetLeft + b.offsetWidth / 2 - 10}px)`;
  }
  // `known` lists the places that exist for this phone. "Since" needs an earlier snapshot.
  function show(id: Place, known: Place[]) {
    at = id;
    el.classList.remove('casting');
    buttons.forEach((b, k) => {
      b.hidden = !known.includes(k);
      b.setAttribute('aria-pressed', String(k === id));
    });
    move();
  }
  function progress(share: number) {
    el.classList.add('casting');
    loops.style.width = `${share * 100}%`;
  }
  const observer = new ResizeObserver(move);
  observer.observe(el);
  return {
    el,
    show,
    progress,
    rename: (label: string) => {
      const since = buttons.get('since');
      if (since) since.textContent = label;
    },
    dispose: () => observer.disconnect(),
  };
}
