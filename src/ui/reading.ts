import type { Progress } from '../core/read.ts';
import { byId, el } from './dom.ts';
import { show } from './label.ts';

export function reading(total: number, cast: (fraction: number) => void) {
  const progress = el('progress');
  progress.setAttribute('aria-label', 'File bytes read');
  progress.max = total || 1;
  byId('views').hidden = true;
  byId('mini').hidden = true;
  byId('top').hidden = true;
  byId('tapes').hidden = true;
  show('reading', { title: 'Reading your iPhone', body: progress });
  cast(0);
  return ({ rows, bytes }: Progress) => {
    const fraction = bytes / (total || 1);
    progress.value = bytes;
    byId('facts').textContent =
      `${Math.floor(fraction * 100)}% read · ${rows.toLocaleString('en-US')} entries counted`;
    cast(fraction);
  };
}
