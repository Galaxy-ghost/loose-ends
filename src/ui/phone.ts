import type { Renderer } from '../cloth/render.ts';
import type { Cloth } from '../cloth/weave.ts';
import { day, description, fates, gb, headline, size, units } from '../copy/words.ts';
import type { Phone } from '../core/phone.ts';
import type { Summary } from '../core/summary.ts';
import { makeCamera } from './camera.ts';
import { button, byId, el } from './dom.ts';
import { guide } from './guide.ts';
import { hands } from './hands.ts';
import { forget, saved } from './history.ts';
import { knit } from './knit.ts';
import { type Action, type Label, show } from './label.ts';
import { details, list } from './list.ts';
import { reading } from './reading.ts';
import { recovered, sceneFor } from './scene.ts';
import { picture, share } from './share.ts';
import { since } from './since.ts';
import { animate } from './stage.ts';
import { steps } from './steps.ts';
import { makeStrands } from './strands.ts';
import { datePanel, monthWords, tapes } from './time.ts';

type Panel = 'kind' | 'date' | 'list' | 'since' | 'guide' | 'share' | 'error' | 'reading';
const rehearsal = 'This is a rehearsal. Nothing on the phone has changed.';
export function display(
  canvas: HTMLCanvasElement,
  gl: Renderer,
  phone: Phone,
  cloth: Cloth,
  example: boolean,
  older: Summary | null,
  choose: () => void,
) {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const scene = sceneFor(cloth, canvas, byId('label'));
  const { parts, loose, state, calm } = scene;
  const camera = makeCamera(scene),
    wool = makeStrands(scene, camera);
  const marks = tapes(scene, camera, byId('tapes'));
  const touch = hands(scene, camera, wool, speak, signal);
  let panel: Panel = 'kind',
    error = '',
    lastCount = '';
  const delays: number[] = [];
  const read: Action = [example ? 'Read my iPhone' : 'Read another file', () => open('guide')];
  const back: Action = ['Back', () => open('kind')];
  const pullRest: Action = ['Pull the rest', pullAll];
  const first = headline(phone);
  const scale = units(phone.capacity);
  byId('phone').textContent = `${example ? 'Example · ' : ''}${phone.model ?? 'iPhone'}`;
  byId('scale').textContent = scale;
  byId('date').hidden = !cloth.calendar.length;
  for (const id of ['kind', 'date', 'list', 'since'] as const) byId(id).onclick = () => open(id);
  const stage = animate(scene, gl, camera, wool, touch, update, signal);
  function update() {
    if (panel === 'date' || scene.morph > 0) marks();
    const bytes = Math.min(phone.capacity, phone.free + recovered(scene));
    const n = gb(bytes);
    if (lastCount === n) return;
    lastCount = n;
    knit(byId('free'), n);
    byId('mini').textContent = `${example ? 'Example · ' : ''}${n} GB free · ${scale}`;
    byId('percent').textContent = String(
      bytes > 0 ? Math.min(99, Math.round(100 * (1 - bytes / phone.capacity))) : 100,
    );
  }
  function pick(k: number | null) {
    scene.chosen = k;
    scene.pinned = k !== null;
    open('kind', true);
  }
  function stopQueue() {
    for (const id of delays) clearTimeout(id);
    delays.length = 0;
  }
  function pullAll() {
    stopQueue();
    const left = loose.filter((k) => !pulled(k));
    left.forEach((k, i) => {
      if (!i || calm.matches) wool.run(k);
      else
        delays.push(
          window.setTimeout(() => {
            if (!pulled(k)) wool.run(k);
            scene.dirty = 3;
          }, i * 260),
        );
    });
    pick(null);
  }
  function pulled(k: number) {
    return state[k].mode === 'running' || state[k].mode === 'out' || state[k].mode === 'held';
  }
  function knitAll() {
    stopQueue();
    wool.knitBack(loose);
    pick(null);
  }
  function pull(k: number): Action {
    return [
      'Pull it out',
      () => {
        wool.run(k);
        pick(k);
      },
    ];
  }
  function kind(): Label {
    const k = scene.chosen;
    const out = loose.filter(pulled);
    if (k === null && out.length) {
      const all = delays.length > 0 || out.length === loose.length;
      const bytes = (all ? loose : out).reduce((n, i) => n + parts[i].bytes, 0);
      const actions: Action[] = [['Knit it all back', knitAll]];
      if (!all) actions.push(pullRest);
      actions.push(read);
      return {
        big: gb(bytes),
        title: 'GB back at most',
        facts: rehearsal,
        fate: 'Tap a gap for the steps on your iPhone.',
        actions,
      };
    }
    if (k === null) {
      const f = cloth.finding;
      const primary: Action = loose.includes(f)
        ? pull(f)
        : f >= 0
          ? ['See the knot', () => pick(f)]
          : ['See the list', () => open('list')];
      return { ...first, actions: [primary, read] };
    }
    const p = parts[k];
    const title =
      p.bytes >= 5e7
        ? { big: gb(p.bytes), title: `GB in ${p.title}` }
        : { title: `${size(p.bytes)} · ${p.title}` };
    if (p.fate === 'free')
      return {
        big: gb(phone.free),
        title: 'GB free in this snapshot',
        facts: description(p),
        actions: [back, read],
      };
    const info = details(p);
    if (pulled(k)) {
      const body = steps(p);
      body.append(info);
      const actions: Action[] = [
        [
          'Knit it back',
          () => {
            stopQueue();
            wool.knitBack([k]);
            pick(null);
          },
        ],
        read,
      ];
      if (loose.some((i) => !pulled(i))) actions.push(pullRest);
      if (out.length > 1) actions.push(['Knit it all back', knitAll]);
      return { title: `Up to ${size(p.bytes)} back · ${p.title}`, facts: rehearsal, body, actions };
    }
    if (!loose.includes(k)) info.append(steps(p));
    const actions: Action[] = loose.includes(k) ? [pull(k), back] : [back, read];
    return {
      ...title,
      facts: description(p),
      fate:
        p.id === 'unexplained'
          ? ''
          : p.fate === 'pour' && !p.stitches
            ? 'Smaller than one stitch. See the steps below.'
            : fates[p.fate],
      body: info,
      actions,
    };
  }
  function content(): Label {
    switch (panel) {
      case 'share': {
        try {
          const image = picture(scene, gl);
          return { title: 'Share the knitting', body: share(phone, image, example), actions: [back] };
        } catch {
          return {
            title: 'Could not make a picture',
            facts: 'Try again in a browser that supports canvas export.',
            actions: [back],
          };
        } finally {
          stage.refreshLight();
        }
      }
      case 'guide':
        return { title: 'Get the file', body: guide(), actions: [['Choose the file', choose], back] };
      case 'error':
        return {
          title: 'Couldn’t read the snapshot',
          facts: error,
          actions: [['Choose the file', choose], back],
        };
      case 'list': {
        const body = el('div');
        body.append(button('Share picture', () => open('share')));
        if (saved())
          body.append(
            button('Forget saved summary', () => {
              forget();
              if (!example) older = null;
              open('list');
              byId('status').textContent = 'Saved summary forgotten.';
            }),
          );
        body.append(list(parts, pick));
        const actions: Action[] = [read, back];
        if (loose.length)
          actions.push(loose.some(pulled) ? ['Knit it all back', knitAll] : ['Pull all', pullAll]);
        return {
          title: example ? 'Example iPhone' : (phone.model ?? 'Your iPhone'),
          facts: `${phone.system ?? 'iOS'} · ${phone.fileCount.toLocaleString('en-US')} entries. ${scale}. Sizes can overlap when files share data.`,
          body,
          actions,
        };
      }
      case 'since':
        if (older)
          return {
            title: `Since ${day(older.takenAt)}`,
            body: since(scene, phone, older),
            actions: [back, read],
          };
        break;
      case 'date':
        return {
          ...monthWords(scene),
          body: datePanel(scene, (m) => {
            scene.monthAt = m;
            speak();
            byId('body').querySelector('select')?.focus();
          }),
          actions: [back, read],
        };
    }
    return kind();
  }
  function speak(quick = false) {
    if (panel === 'reading' || (quick && panel !== 'kind' && panel !== 'date')) return;
    const label = content();
    if (loose.some(pulled) && !label.facts?.includes(rehearsal))
      label.fate = [label.fate, rehearsal].filter(Boolean).join(' ');
    show(panel, label, !quick);
    if (!quick) camera.aim();
    scene.dirty = 3;
  }
  function open(next: Panel, keepChoice = false) {
    panel = next;
    const date = panel === 'date';
    if (date !== scene.byDate || panel === 'since' || panel === 'reading') {
      stopQueue();
      stage.finish();
      scene.byDate = date;
      scene.monthAt = cloth.last;
      if (calm.matches) scene.morph = Number(date);
      if (panel === 'since' || panel === 'reading') {
        wool.knitBack(loose);
        stage.finish();
      }
      if (!date) wool.reset();
    }
    if (!keepChoice) {
      scene.chosen = null;
      scene.pinned = false;
    }
    scene.grab = null;
    wool.tug.on = 0;
    canvas.classList.remove('holding');
    canvas.inert = panel !== 'kind' && !date;
    scene.growth.fill(-1);
    byId('since').hidden = !older;
    byId('since').textContent = older ? `Since ${day(older.takenAt)}` : '';
    for (const id of ['kind', 'date', 'list', 'since'])
      byId(id).setAttribute('aria-pressed', String(panel === id));
    for (const id of ['views', 'top', 'mini', 'tapes']) byId(id).hidden = panel === 'reading';
    speak();
    marks();
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && panel !== 'reading') open('kind');
    },
    { signal },
  );
  open('kind');
  update();
  stage.layout();
  document.fonts.ready.then(() => {
    if (!signal.aborted) stage.layout();
  });
  return {
    start(size: number) {
      open('reading');
      const update = reading(size, stage.cast);
      stage.layout();
      return update;
    },
    failed(message: string) {
      stage.cast(null);
      error = message;
      open('error');
      stage.layout();
    },
    dispose() {
      stopQueue();
      lifetime.abort();
    },
  };
}
