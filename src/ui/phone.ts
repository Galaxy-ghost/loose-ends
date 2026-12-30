import type { Report } from '../analyze.ts';
import { COLS, ROWS } from '../cloth/pieces.ts';
import type { Renderer } from '../cloth/render.ts';
import { day, description, fates, gb, headline, size, units } from '../copy/words.ts';
import type { Summary } from '../core/summary.ts';
import { makeCamera } from './camera.ts';
import { byId, h, link, repo } from './dom.ts';
import { hands } from './hands.ts';
import { forget, saved } from './history.ts';
import { knit } from './knit.ts';
import { act, type Label, labelFor } from './label.ts';
import { sampler } from './list.ts';
import { needle, type Place } from './needle.ts';
import { guide, leaflet, steps } from './pattern.ts';
import { picture } from './picture.ts';
import type { Reading } from './reading.ts';
import { recovered, sceneFor } from './scene.ts';
import { share } from './share.ts';
import { since } from './since.ts';
import { animate } from './stage.ts';
import { makeStrands } from './strands.ts';
import { swatchSheet } from './swatches.ts';
import { months, tapes } from './time.ts';

function amountOf(bytes: number) {
  if (bytes >= 100e6) return { big: gb(bytes), unit: 'GB' };
  return { big: undefined, unit: bytes >= 1e6 ? `${Math.round(bytes / 1e6)} MB` : size(bytes) };
}

const rehearsal = 'That was a rehearsal. Nothing on the phone has changed.';
export function display(
  canvas: HTMLCanvasElement,
  gl: Renderer,
  { phone, cloth }: Report,
  example: boolean,
  older: Summary | null,
  pick: () => void,
  reading: Reading | null,
) {
  const lifetime = new AbortController(),
    { signal } = lifetime;
  const scene = sceneFor(cloth, canvas, gl, byId('label'));
  scene.reading = reading;
  const { parts, loose, state, calm } = scene;
  const camera = makeCamera(scene),
    wool = makeStrands(scene, camera);
  const marks = tapes(scene, camera, byId('tapes'));
  const datePanel = months(scene, speak);
  const nav = needle(go);
  const show = labelFor(scene.label, nav.el, calm);
  const touch = hands(
    scene,
    camera,
    wool,
    (quick) => {
      folded = false;
      speak(quick);
    },
    signal,
  );
  const stage = animate(scene, camera, wool, touch, update, signal);
  const name = phone.model || 'iPhone',
    scale = units(phone.capacity);
  const tag = `${example ? 'Example' : 'Your'} ${name}. One row is ${scale}.`;
  const first = headline(phone);
  let comparison = older ? since(scene, phone, older) : null;
  if (older) nav.rename(`Since ${day(older.takenAt).replace(/([a-zA-Z]{3})[a-zA-Z]+$/, '$1')}`);
  let place: Place = 'kind',
    panel: 'share' | 'about' | 'stuck' | null = null;
  let problem: Label | null = null,
    folded = false,
    lastCount = '',
    readLabel = '';
  let swatches: ReturnType<typeof swatchSheet> | undefined;
  let stop: () => void,
    swap: (() => void) | null = null;
  const delays: number[] = [];
  const read = act(example ? 'Read my iPhone' : 'Read another file', openGuide, example ? 'cut' : 'ask');
  const make = act('Make a picture', () => open('share'), 'do');
  const back = act('Back to the cloth', close, 'do');
  const sharePanel = share(
    !example,
    (shape, names) => capture(() => picture(scene, phone, shape, !example, names)),
    close,
    speak,
  );
  const all = byId('all');
  all.replaceChildren(
    ...parts.map((p, k) =>
      h('button', { type: 'button', onclick: () => go('kind', k) }, `${p.title}, ${size(p.bytes)}`),
    ),
  );
  function capture<T>(draw: () => T) {
    const { canvas } = scene.renderer;
    const { width, height } = canvas;
    try {
      return draw();
    } finally {
      scene.renderer.load(cloth);
      canvas.width = width;
      canvas.height = height;
      stage.refreshLight();
      scene.dirty = 3;
    }
  }
  function stopQueue() {
    for (const id of delays) clearTimeout(id);
    delays.length = 0;
  }
  function pulled(k: number) {
    return state[k].mode === 'running' || state[k].mode === 'out';
  }
  function pull(k: number) {
    return act(
      'Pull it out',
      () => {
        wool.run(k);
        go('kind', k);
      },
      'do',
    );
  }
  function pullAll() {
    stopQueue();
    loose
      .filter((k) => !pulled(k))
      .forEach((k, i) => {
        if (!i || calm.matches) wool.run(k);
        else
          delays.push(
            window.setTimeout(() => {
              if (!pulled(k)) wool.run(k);
              scene.dirty = 3;
            }, i * 260),
          );
      });
    go('kind');
  }
  function knitBack(ks: number[]) {
    stopQueue();
    wool.knitBack(ks);
    go('kind');
  }
  function kind(): Label {
    const k = scene.chosen,
      out = loose.filter(pulled);
    if (k === null && out.length)
      return {
        key: 'pulled',
        big: gb(recovered(scene)),
        title: 'GB would come free, at most',
        facts: `${rehearsal} Tap a gap to see how to do it for real.`,
        acts: [example ? { ...read, kind: 'do' } : make, act('Knit it all back', () => knitBack(loose))],
      };
    if (k === null) {
      const f = cloth.finding;
      const main =
        f < 0
          ? make
          : loose.includes(f)
            ? pull(f)
            : act(
                parts[f].fate === 'stuck' ? 'See the knot' : 'See the steps',
                () => go('kind', f),
                'do',
              );
      return {
        ...first,
        key: 'home',
        facts:
          first.facts +
          (scene.renderer.flat ? ' This browser cannot draw wool, so you see the chart.' : ''),
        acts: example ? [main, read] : f < 0 ? [main, read] : [main, { ...make, kind: 'cut' }],
      };
    }
    const p = parts[k];
    if (p.fate === 'free')
      return {
        key: 'free',
        big: gb(Math.min(phone.capacity, phone.free + recovered(scene))),
        title: 'GB of empty space',
        facts: out.length ? rehearsal : description(p),
      };
    const amount = amountOf(p.bytes);
    if (pulled(k)) {
      const actions = [
        example ? { ...read, kind: 'do' } : act('Knit it back', () => knitBack([k]), 'do'),
      ];
      if (loose.some((q) => !pulled(q))) actions.push(act('Pull the rest', pullAll));
      if (example) actions.push(act('Knit back', () => knitBack([k])));
      return {
        key: `steps${k}`,
        size: folded ? 'peek' : 'steps',
        big: amount.big,
        title: `${amount.unit} back, at most`,
        facts: `${rehearsal} To do it for real, follow these steps.`,
        more: () => steps(p),
        fold: {
          open: !folded,
          run: () => {
            folded = !folded;
            speak();
          },
        },
        acts: actions,
      };
    }
    const unknown = p.id === 'unexplained';
    const info: Label = {
      key: `piece${k}`,
      big: amount.big,
      title: unknown ? `${amount.unit} without a name` : `${amount.unit} in ${p.title}`,
      facts:
        description(p) +
        (unknown
          ? ''
          : p.fate === 'pour' && !p.stitches
            ? ' This is smaller than one stitch.'
            : ` ${fates[p.fate]}`),
    };
    if (loose.includes(k)) info.acts = [pull(k)];
    else if (p.fate === 'stuck' || p.members.some((d) => d.remedy))
      info.acts = [act('What may work', () => open('stuck'), 'cut')];
    return info;
  }
  function forgetAction() {
    return h(
      'button.find',
      {
        type: 'button',
        onclick: () => {
          forget();
          if (!example) comparison = null;
          go('kind');
        },
      },
      'Forget saved summary',
    );
  }
  function content(): Label {
    const r = scene.reading;
    if (r && r.stage !== 'back') {
      const dye = r.stage === 'dye';
      return {
        key: 'reading',
        size: 'reading',
        big: r.entries.toLocaleString('en-US'),
        title: 'entries read',
        facts: dye
          ? 'That is all of it. Now the colours go in.'
          : `${Math.floor(r.share * 100)}% of the file is read. It stays on this device.`,
        acts: dye || r.failed ? [] : [act('Stop', stop)],
      };
    }
    if (problem) return problem;
    if (panel === 'share') return sharePanel();
    if (panel === 'about')
      return {
        size: 'steps',
        key: 'about',
        title: 'What this page is',
        facts:
          'It reads the list of files your iPhone can write about itself, and knits it. There is one row for each gigabyte on a 128 GB phone, one colour for each thing.',
        more: () => [
          h(
            'div.notes',
            null,
            h('h4', null, 'It cannot touch your phone'),
            h(
              'p',
              null,
              'Pulling is a rehearsal. The page shows what would come free and which steps do it for real.',
            ),
            h('h4', null, 'It keeps your file to itself'),
            h(
              'p',
              null,
              'The file is read on this device and sent nowhere. Once the page is open it also works in Airplane Mode.',
            ),
            h('h4', null, 'About the sizes'),
            h('p', null, guide.sizes),
            h('ul.sources', null, h('li', null, link('Read the code', repo))),
          ),
        ],
        acts: [back, { ...make, kind: 'ask' }],
      };
    if (panel === 'stuck' && scene.chosen !== null) {
      const p = parts[scene.chosen];
      const { big, unit } = amountOf(p.bytes);
      return {
        key: `stuck${scene.chosen}`,
        size: 'steps',
        big,
        title: p.fate === 'stuck' ? `${unit}, knotted` : `${unit} in ${p.title}`,
        more: () => steps(p),
        acts: [back],
      };
    }
    if (place === 'list') {
      const bytes = parts.reduce((n, p) => (p.fate === 'free' ? n : n + p.bytes), 0),
        count = parts.length - 1;
      return {
        key: 'list',
        size: 'tall',
        big: gb(bytes),
        title: `GB in ${count} ${count === 1 ? 'piece' : 'pieces'}`,
        more: () => {
          swatches ??= capture(() => swatchSheet(scene));
          return [
            sampler(parts, swatches, (k) => go('kind', k)),
            h(
              'div.list-links',
              null,
              h('button.find', { onclick: openGuide }, read.label),
              h('button.find', { onclick: make.run }, make.label),
              saved().length ? forgetAction() : null,
            ),
          ];
        },
      };
    }
    if (place === 'date') return datePanel();
    if (place === 'since' && comparison) {
      const { came, left, older, ledger } = comparison;
      return {
        key: 'since',
        size: 'steps',
        big: gb(came),
        title: `GB came in since ${day(older.takenAt)}`,
        facts: `${size(left)} went out. ${example ? 'This phone' : `This ${name}`} had ${size(older.free)} free then and ${size(phone.free)} now.`,
        more: () => [
          ledger(),
          example
            ? null
            : h(
                'div.notes',
                null,
                h(
                  'p',
                  null,
                  `The file does not say whose phone it is. If the earlier ${name} was another one, forget the saved summary.`,
                ),
                forgetAction(),
              ),
        ],
        acts: [act('Watch it again', play, 'do')],
      };
    }
    return kind();
  }
  function speak(quick = false) {
    const r = scene.reading;
    scene.showRoom = !panel && place !== 'list' && !r && !problem && !scene.guide;
    all.inert = !!r || scene.guide;
    canvas.inert = !!r || !!panel || place === 'list' || place === 'since' || !!problem || scene.guide;
    if (r && r.stage !== 'back') nav.progress(r.share);
    else {
      const available: Place[] = ['kind'];
      if (cloth.calendar.length) available.push('date');
      available.push('list');
      if (comparison) available.push('since');
      nav.show(place, available);
    }
    const v = content();
    scene.labelHeight = show(v, r && r.stage !== 'back' ? 'Your iPhone, going onto the needle.' : tag);

    if (!quick) camera.aim();
    scene.dirty = 3;
  }
  function play() {
    scene.replay = calm.matches ? 0 : 2.8 + scene.morph * 0.34;
    scene.dirty = 3;
  }
  function go(next: Place, k: number | null = null) {
    panel = null;
    problem = null;
    folded = false;
    const date = next === 'date';
    if (scene.since || next === 'since' || scene.reading) {
      stopQueue();
      wool.strands.length = 0;
      for (const s of state) {
        s.mode = 'rest';
        s.out = 0;
        s.speed = 0;
      }
      scene.replay = 0;
    }
    if (scene.byDate !== date) {
      stage.finish();
      scene.byDate = date;
      scene.monthAt = cloth.last;
      if (calm.matches) scene.morph = +date;
      if (!date) wool.reset();
    }
    scene.since = next === 'since';
    if (scene.since) play();
    place = next;
    scene.chosen = k;
    scene.pinned = k !== null;
    scene.grab = null;
    wool.tug.on = 0;
    canvas.classList.remove('holding');
    speak();
    marks();
  }
  function open(which: NonNullable<typeof panel>) {
    panel = which;
    speak();
  }
  function removeGuide() {
    scene.guide = false;
    document.body.classList.remove('papered');
    byId('paper').replaceChildren();
    byId('top').inert = false;
    scene.label.inert = false;
  }
  function openGuide() {
    scene.guide = true;
    problem = null;
    document.body.classList.add('papered');
    byId('paper').replaceChildren(leaflet(pick, close));
    byId('top').inert = true;
    scene.label.inert = true;
    all.inert = true;
    canvas.inert = true;
    byId('paper').querySelector<HTMLElement>('.leaves')?.focus({ preventScroll: true });
    camera.aim();
    scene.dirty = 3;
  }
  function close() {
    removeGuide();
    panel = null;
    problem = null;
    speak();
    scene.label.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }
  function update() {
    const r = scene.reading;
    if (r?.stage === 'dye' && swap) {
      swap();
      return;
    }
    if (r?.stage === 'done') {
      scene.reading = null;
      swap = null;
      speak();
      stage.layout();
    } else if (r) {
      const text = [r.stage, r.entries, Math.floor(r.share * 100), r.failed].join();
      if (text !== readLabel) {
        readLabel = text;
        speak();
      }
    }
    if (scene.byDate || scene.morph > 0) marks();
    let bytes = Math.min(phone.capacity, phone.free + recovered(scene));
    if (scene.since && comparison)
      bytes = phone.free + (comparison.older.free - phone.free) * Math.min(1, scene.replay / 1.7);
    const text = scene.reading ? String(Math.floor(scene.reading.on / COLS)) : gb(bytes);
    const key = text + !!scene.reading;
    if (key === lastCount) return;
    lastCount = key;
    knit(byId('free'), text);
    byId('unit').textContent = scene.reading ? `of ${ROWS} rows` : 'GB free';
    byId('of').textContent = scene.reading
      ? 'It goes on from the hem, one row for each part of the file that is read.'
      : `${example ? 'An example' : 'Your'} ${name}, ${Math.round((1 - bytes / phone.capacity) * 100)}% full. One row of knitting is ${scale === '1 GB' ? 'one gigabyte' : scale}. The hole is all the room that is left.`;
    byId('room').textContent = `${text} GB free`;
    if (
      !scene.reading &&
      !panel &&
      !scene.guide &&
      place === 'kind' &&
      (scene.chosen === null || scene.chosen === cloth.free)
    )
      speak(true);
  }
  byId('brand').onclick = () => {
    if (!scene.reading) {
      problem = null;
      if (panel === 'about') close();
      else open('about');
    }
  };
  document.addEventListener(
    'click',
    (e) => {
      if (scene.reading) {
        if (e.target instanceof Element && !e.target.closest('button,a')) scene.reading.skip = true;
      } else if ((e.target === canvas || e.target === document.body) && panel) close();
    },
    { signal },
  );
  window.addEventListener(
    'keydown',
    (e) => {
      if (scene.reading) {
        if (e.key === 'Escape' && scene.reading.stage !== 'dye') stop();
        if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) scene.reading.skip = true;
        return;
      }
      if (e.key === 'Escape') {
        if (panel || scene.guide || problem) close();
        else go('kind');
      }
      if (e.target instanceof HTMLInputElement) return;
      if (scene.byDate && !panel && !scene.guide && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
        const index = cloth.calendar.findIndex((b) => b.month === scene.monthAt);
        const band = cloth.calendar[index + (e.key === 'ArrowDown' ? 1 : -1)];
        if (band) {
          e.preventDefault();
          scene.monthAt = band.month;
          speak();
        }
      }
    },
    { signal },
  );
  speak();
  stage.layout();
  document.fonts.ready.then(() => {
    if (!signal.aborted) {
      speak();
      stage.layout();
    }
  });
  return {
    redraw(renderer: Renderer) {
      scene.renderer = renderer;
      swatches = undefined;
      stage.load();
      stage.refreshLight();
      if (!renderer.flat) speak();
      camera.layout();
    },
    begin(r: Reading, cancel: () => void, ready: () => void) {
      removeGuide();
      scene.renderer.load(cloth);
      scene.reading = r;
      swap = ready;
      stop = cancel;
      readLabel = '';
      go('kind');
      scene.morph = 0;
    },
    failed(kind: string, file: string, entries: number) {
      const words: Record<string, [string, NonNullable<Label['facts']>]> = {
        wrong: [
          'This is not the storage list',
          `You chose "${file}". Look for a name that starts with FilesystemMeta.`,
        ],
        broken: [
          'The file stops halfway',
          `We read ${entries.toLocaleString('en-US')} ${entries === 1 ? 'entry' : 'entries'} before the file stopped. Save it to Files again and wait until it is all there.`,
        ],
        several: ['There are several snapshots in there', 'Choose one at a time.'],
        version: [
          'We cannot read this version yet',
          h(
            'span',
            null,
            'This is the right file. It is written in a way this page does not know. ',
            link('Tell us on GitHub', `${repo}/issues`),
            '. Do not attach the file. It lists names.',
          ),
        ],
        reader: ['Could not start the reader', 'Reload this page and try again.'],
      };
      const [title, facts] = words[kind] ?? words.wrong;
      problem = {
        key: 'error',
        big: '?',
        title,
        facts,
        acts: [act('Choose another file', pick, 'do'), act('How to get it', openGuide)],
      };
      if (kind === 'wrong' && scene.reading) scene.reading.skip = true;
    },
    dispose() {
      stopQueue();
      nav.dispose();
      lifetime.abort();
    },
  };
}
