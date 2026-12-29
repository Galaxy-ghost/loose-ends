import { button, byId } from './dom.ts';
import { knit } from './knit.ts';

export type Action = [string, () => void];
export interface Label {
  big?: string;
  title: string;
  facts?: string;
  fate?: string;
  body?: HTMLElement;
  actions?: Action[];
}

export function show(panel: string, w: Label, announce = true) {
  const heading = byId('heading');
  const moveFocus =
    byId('paper').contains(document.activeElement) || byId('actions').contains(document.activeElement);
  byId('label').dataset.panel = panel;
  byId('paper').scrollTop = 0;
  if (w.big) knit(byId('big'), w.big);
  else byId('big').replaceChildren();
  byId('title').textContent = w.title;
  byId('facts').textContent = w.facts ?? '';
  byId('fate').textContent = w.fate ?? '';
  byId('body').replaceChildren(...(w.body ? [w.body] : []));
  byId('actions').replaceChildren(...(w.actions ?? []).map(([name, doIt]) => button(name, doIt)));
  if (announce && moveFocus) heading.focus({ preventScroll: true });
  else if (announce) byId('status').textContent = [w.big, w.title].filter(Boolean).join(' ');
}
