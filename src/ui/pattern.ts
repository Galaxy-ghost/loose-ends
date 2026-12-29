import type { Piece } from '../cloth/pieces.ts';
import { dateTrick, type Proof, remedies } from '../copy/remedies.ts';
import type { Remedy } from '../core/phone.ts';
import { h, link, printed, repo } from './dom.ts';
// Word for word from copy/guide.md.
export const guide = {
  lead: 'Your iPhone can list every file it holds. Apple built the tool, it is free, and it is already on your phone.',
  phone: [
    "Open Safari and type applefeedback:// in the address bar. Apple's Feedback app opens. It may ask you to sign in.",
    'Start a new report about iOS.',
    'For the area, choose Settings, then iPhone Storage.',
    'Tap Gather iOS Storage Logs and wait a few minutes.',
    'Tap the result, then the file that starts with FilesystemMeta. Tap Share, then Save to Files.',
    'Leave without sending the report.',
    'Come back here and choose the file.',
  ],
  noShare:
    'Open Settings, Privacy & Security, Analytics & Improvements, Analytics Data. Find the file that starts with FilesystemMeta, tap it, then Share.',
  profile: 'Apple also offers a profile called Disk Space Diagnostics.',
  profileUrl: 'https://developer.apple.com/feedback-assistant/profiles-and-logs/?name=FSMetadata',
  profileSteps:
    'Sign in, install it, then open Settings, Privacy & Security, Analytics & Improvements and tap Snapshot filesystem metadata. Remove the profile when you are done.',
  honest: 'Menus differ between iOS versions. If a step looks different on your phone, tell us.',
  privacy:
    'The file lists the names of your apps and files, and sometimes phone numbers. It does not hold your photos or messages. Loose Ends reads it on this device and sends nothing. Do not post the file or give it to a chatbot.',
  sizes:
    'Sizes are "up to". Some files on an iPhone share the same data, so deleting them can give back less than the list says.',
};
const HOLE = 11;

// What was ticked survives a trip to Settings, also when the browser drops the page meanwhile.
const KEY = 'loose-ends:steps';
const saved = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') || {};
  } catch {
    return {};
  }
};
const remember = (id: string, done: Set<number>) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...saved(), [id]: [...done] }));
  } catch {
    /* private window */
  }
};

function sewingSteps(id: string, steps: readonly string[]) {
  const ticks: unknown = saved()[id];
  const done = new Set<number>(Array.isArray(ticks) ? ticks : []);
  const thread = h('div.thread', { 'aria-hidden': 'true' });
  const items = steps.map((text, i) => {
    const b = h(
      'button',
      {
        type: 'button',
        onclick: () => {
          done.has(i) ? done.delete(i) : done.add(i);
          remember(id, done);
          draw();
        },
      },
      h('span.n', { 'aria-hidden': 'true' }, String(i + 1)),
      h('span.t', null, printed(text)),
    );
    return h('li', null, b);
  });
  const list = h('ol.sew', null, items),
    el = h('div.card', null, thread, list);

  function draw() {
    const next = steps.findIndex((_, i) => !done.has(i));
    items.forEach((li, i) => {
      li.className = done.has(i) ? 'done' : i === next ? 'next' : '';
      li.children[0].setAttribute('aria-pressed', String(done.has(i)));
    });
    const tall = list.offsetHeight;
    if (!tall) return;
    const y = items.map((li) => li.offsetTop + 23);
    const holes = y.map((v) => `<circle class="hole" cx="${HOLE}" cy="${v}" r="3.4"/>`).join('');
    let sewn = '';
    y.forEach((v, i) => {
      if (!done.has(i)) return;
      sewn += `<path class="yarn" d="M${HOLE - 6} ${v - 6}l12 12M${HOLE + 6} ${v - 6}l-12 12"/>`;
      const to = y[i + 1];
      if (to === undefined) return;
      const gap = to - v;
      sewn += `<path class="yarn" d="M${HOLE} ${v + 4}c-5 ${gap * 0.3} 5 ${gap * 0.6} 0 ${gap - 8}"/>`;
    });
    // The needle waits in the hole of the step that is next.
    const n = next < 0 ? null : y[next];
    const needle =
      n === null
        ? ''
        : `<g class="pin" transform="translate(${HOLE} ${n}) rotate(${next ? 0 : 14})"><path class="steel" d="M0 3L-1.7 -3L-1.7 -20Q0 -25 1.7 -20L1.7 -3Z"/><path class="eye" d="M0 -20.5v4"/></g>`;
    thread.innerHTML = `<svg width="24" height="${tall}" viewBox="0 0 24 ${tall}">${holes}${sewn}${needle}</svg>`;
  }
  new ResizeObserver(draw).observe(list);
  return el;
}

// How sure we are, as sewing: a line sewn solid, sewn, one stitch, stitches at odds, and only the holes.
const PROOF = {
  apple: ['Apple documents this step', '<path d="M2 7H70"/>'],
  several: ['Several people say it worked', '<path d="M2 7h11m4 0h11m4 0h11m4 0h11m4 0h8"/>'],
  one: ['One person says it worked', '<path d="M2 7h12"/>'],
  disputed: ['People disagree', '<path d="M2 11l10-8m5 0l10 8m5 0l10-8m5 0l10 8m5 0l6-5"/>'],
  unproven: ['Nobody has measured it', ''],
};
function proof(kind: Proof) {
  const [says, d] = PROOF[kind],
    holes = [2, 15, 28, 41, 54, 70]
      .map((x) => `<circle class="hole" cx="${x}" cy="7" r="1.8"/>`)
      .join('');
  return h(
    'p.proof',
    null,
    h('span', {
      'aria-hidden': 'true',
      html: `<svg width="72" height="14" viewBox="0 0 72 14">${holes}<g class="yarn">${d}</g></svg>`,
    }),
    says,
  );
}

// One remedy: steps first, then what it costs, what to expect, how sure we are, and where it comes from.
function remedy(id: Remedy) {
  const r = remedies[id];
  return h(
    'article.pattern',
    null,
    h('h3', null, r.title),
    sewingSteps(id, r.steps),
    h(
      'div.notes',
      null,
      h('h4', null, 'What it costs'),
      h('p', null, r.cost),
      h('h4', null, 'What to expect'),
      h('p', null, r.expect),
      h('h4', null, 'How sure we are'),
      proof(r.proof),
      h('p', null, r.evidence),
      h(
        'ul.sources',
        null,
        r.sources.map((s) =>
          h('li', null, h('a', { href: s.url, target: '_blank', rel: 'noreferrer' }, s.label)),
        ),
      ),
    ),
  );
}

// A strip of knitting chart: one square is one stitch, as printed in every pattern book. Phones, some with a loose end.
const MOTIF = [
  '..............',
  '.xxxxxxx......',
  '.x.....x......',
  '.x.....x....x.',
  '.x.xx..x...x..',
  '.xxxxx.x..x...',
  '.xxxxxxx.x....',
  '.xxxxxxxx.....',
  '.xxxxxxx......',
  '..............',
];
function chartBand(squares: number, size: number) {
  let d = '';
  MOTIF.forEach((row, y) => {
    for (let x = 0; x < squares; x++) if (row[x % row.length] === 'x') d += `M${x} ${y}h1v1h-1z`;
  });
  const lines =
    [...Array(squares + 1).keys()].map((x) => `M${x} 0V${MOTIF.length}`).join('') +
    [...Array(MOTIF.length + 1).keys()].map((y) => `M0 ${y}H${squares}`).join('');
  return `<svg class="chart" aria-hidden="true" width="${squares * size}" height="${MOTIF.length * size}" viewBox="0 0 ${squares} ${MOTIF.length}"><path d="${d}"/><path class="grid" d="${lines}"/></svg>`;
}

// The leaflet. `onChoose` opens the file picker, `onClose` goes back to the cloth.
export function leaflet(onChoose: () => void, onClose: () => void) {
  const g = guide;
  const first = g.phone[0].split('applefeedback://');
  const steps = sewingSteps('guide', g.phone);
  // The one word a person has to type is a link they can tap.
  const t = steps.querySelector('.t');
  t?.replaceChildren(
    ...printed(first[0]),
    h('b.address', null, 'applefeedback://'),
    ...printed(first[1]),
  );
  const feedback = h('a.open', { href: 'applefeedback://' }, 'Open the Feedback app');
  const name = h(
    'p.filename',
    null,
    'The name looks like this: ',
    h('b', null, 'FilesystemMeta-2026-12-27-091500.fsmeta.tgz'),
  );
  return h(
    'section.leaflet',
    { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'How to read your iPhone' },
    h('div.band', { html: chartBand(120, 9) }),
    h('button.back', { type: 'button', onclick: onClose }, 'Back to the cloth'),
    h(
      'div.leaves',
      { tabindex: '0' },
      h(
        'div.leaf',
        null,
        h('h2', null, 'How to read your iPhone'),
        h('p.lead', null, g.lead),
        h('h3', null, 'On the iPhone'),
        feedback,
        steps,
        name,
      ),
      h(
        'div.leaf',
        null,
        h('h3', null, 'No Share button?'),
        h('p', null, printed(g.noShare)),
        h('h3', null, "Apple's profile"),
        h(
          'p',
          null,
          g.profile.split('Disk Space Diagnostics')[0],
          h('a', { href: g.profileUrl, target: '_blank', rel: 'noreferrer' }, 'Disk Space Diagnostics'),
          '.',
        ),
        h('p', null, printed(g.profileSteps)),
        h('h3', null, 'What is in the file'),
        h('p', null, g.privacy),
        h(
          'p',
          null,
          'This browser can keep a summary without paths for your next comparison. You can forget it in List.',
        ),
        h('h3', null, 'About the sizes'),
        h('p', null, g.sizes),
        h('p', null, g.honest.split('tell us')[0], link('tell us', `${repo}/issues`), '.'),
      ),
    ),
    h(
      'div.foot',
      null,
      h('button.do', { type: 'button', onclick: onChoose }, 'Choose the file'),
      h('p', null, 'It is read on this device and sent nowhere.'),
    ),
  );
}

export function steps(p: Piece) {
  const ids = new Set(p.members.map((d) => d.remedy));
  const cards: HTMLElement[] = [];
  if (p.fate === 'stuck' && ids.has(null)) {
    cards.push(
      h(
        'div.notes',
        null,
        h(
          'p',
          null,
          'Nothing in Settings clears this, and we found no step that works for everyone. Apple says iOS frees cached files when it needs the room.',
        ),
        h(
          'ul.sources',
          null,
          h('li', null, link('Apple, check iPhone storage', 'https://support.apple.com/en-us/108429')),
        ),
      ),
    );
  }
  if (ids.has('update-ios')) ids.add('erase-restore');
  for (const id of ids) {
    if (!id) continue;
    if (id === 'erase-restore') cards.push(h('p.warning', null, 'Try this only as a last resort.'));
    cards.push(remedy(id));
  }
  if (p.fate === 'stuck') cards.push(h('p.warning', null, dateTrick));
  return cards;
}
