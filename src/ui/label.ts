import { h } from './dom.ts';
import { knit } from './knit.ts';

export function act(label: string, run: () => void, kind = 'ask') {
  return { label, run, kind };
}
export interface Label {
  key: string;
  title: string;
  big?: string;
  facts?: string | HTMLElement;
  size?: 'rest' | 'steps' | 'peek' | 'tall' | 'reading';
  more?: () => (HTMLElement | null)[];
  acts?: ReturnType<typeof act>[];
  fold?: { open: boolean; run: () => void };
}

export function labelFor(el: HTMLElement, needle: HTMLElement, calm: MediaQueryList) {
  const tag = h('p.tag'),
    big = h('span.big'),
    title = h('span.title'),
    facts = h('p.facts'),
    more = h('div.more'),
    acts = h('div.acts'),
    spoken = h('p.spoken', { 'aria-live': 'polite' });
  const fold = h('button.fold', { type: 'button' }),
    heading = h('h2', { tabindex: -1 }, big, title);
  const body = h('div.body', null, h('div.head', null, heading, fold), facts, more);
  el.replaceChildren(tag, needle, body, acts, spoken);
  let last: Label | undefined,
    timer = 0,
    moving: Animation | undefined,
    buttons = '',
    height = 0;
  function show(v: Label, tape: string) {
    const changed = last?.key !== v.key;
    const grown = changed || last?.size !== v.size;
    const before = el.offsetHeight;
    const focus =
      (changed && body.contains(document.activeElement)) || acts.contains(document.activeElement);
    if (last?.big !== v.big) {
      if (v.big) knit(big, v.big);
      else big.replaceChildren();
    }
    if (tag.textContent !== tape) tag.textContent = tape;
    if (last?.title !== v.title) title.textContent = v.title;
    if (last?.facts !== v.facts) facts.replaceChildren(v.facts ?? '');
    if (changed) {
      more.replaceChildren(...(v.more?.() ?? []).filter((e): e is HTMLElement => !!e));
      body.scrollTop = 0;
    }
    const actions = v.acts ?? [];
    const key = JSON.stringify(actions.map((a) => [a.label, a.kind]));
    if (buttons !== key) {
      buttons = key;
      acts.replaceChildren(...actions.map((a) => h(`button.${a.kind}`, { type: 'button' }, a.label)));
    }
    actions.forEach((a, i) => {
      (acts.children[i] as HTMLButtonElement).onclick = a.run;
    });
    fold.hidden = !v.fold;
    if (v.fold) {
      fold.textContent = v.fold.open ? 'Fold away' : 'Unfold';
      fold.onclick = v.fold.run;
      fold.setAttribute('aria-expanded', String(v.fold.open));
      if (last?.size !== v.size) body.scrollTop = 0;
    }
    last = v;
    if (grown) {
      moving?.cancel();
      el.dataset.size = v.size ?? 'rest';
      height = el.offsetHeight;
      if (!calm.matches && before && Math.abs(before - height) > 4)
        moving = el.animate([{ height: `${before}px` }, { height: `${height}px` }], {
          duration: 340,
          easing: 'cubic-bezier(.2,.8,.2,1)',
        });
    } else if (moving?.playState !== 'running') height = el.offsetHeight;
    if (focus && !el.contains(document.activeElement)) heading.focus({ preventScroll: true });
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      spoken.textContent = [v.big, v.title, facts.textContent].filter(Boolean).join(' ');
    }, 500);
    return height;
  }
  return show;
}
