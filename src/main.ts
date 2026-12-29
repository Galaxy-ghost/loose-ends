import example from 'virtual:example';
import { analyze, type Report } from './analyze.ts';
import { printedChart } from './cloth/flat.ts';
import { create } from './cloth/render.ts';
import { summarize } from './core/summary.ts';
import { byId, h } from './ui/dom.ts';
import { remember } from './ui/history.ts';
import { brand } from './ui/mark.ts';
import { display } from './ui/phone.ts';
import { Reading } from './ui/reading.ts';
import { turn } from './ui/sound.ts';

function problem(title: string, facts: string) {
  document.body.classList.remove('papered');
  byId('paper').replaceChildren();
  for (const id of ['all', 'room', 'tapes', 'top']) byId(id).hidden = true;
  const label = byId('label');
  label.inert = false;
  label.dataset.size = 'rest';
  label.replaceChildren(
    h('div.body', { role: 'alert' }, h('h2', null, title), h('p', null, facts)),
    h('div.acts', null, h('button.do', { onclick: () => location.reload() }, 'Reload')),
  );
}

async function start() {
  const label = byId('label');
  label.classList.remove('starting');
  if (typeof DecompressionStream !== 'function') {
    label.querySelector('h2')?.replaceChildren('Loose Ends needs a newer browser');
    return;
  }
  label.replaceChildren();
  byId('top').hidden = false;
  const canvas = byId('cloth'),
    input = byId('file');
  if (!(canvas instanceof HTMLCanvasElement) || !(input instanceof HTMLInputElement)) return;
  const colors = { ground: '#ffe94d', lamp: '#fff7ae' };
  // A canvas that has acquired WebGL cannot also take a 2D context.
  const chart = h('canvas', { id: 'chart', 'aria-hidden': 'true' });
  canvas.after(chart);
  const notice = h('p', { id: 'notice', role: 'status' });
  chart.after(notice);
  let gl = create(canvas, colors) ?? printedChart(chart, colors);
  chart.hidden = !gl.flat;
  const sound = byId('sound');
  brand(byId('brand'), matchMedia('(prefers-reduced-motion: reduce)'));
  sound.onclick = () => {
    const on = sound.getAttribute('aria-pressed') !== 'true';
    turn(on);
    sound.textContent = on ? 'Sound on' : 'Sound off';
    sound.setAttribute('aria-pressed', String(on));
  };
  let view: ReturnType<typeof display> | undefined;
  let task = new AbortController();
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    notice.textContent = 'The picture went away. Here is the chart.';
    gl = printedChart(chart, colors);
    chart.hidden = false;
    view?.redraw(gl);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    const restored = create(canvas, colors);
    if (!restored) return;
    gl = restored;
    view?.redraw(gl);
    chart.hidden = true;
    chart.width = chart.height = 0;
    notice.textContent = '';
  });
  const pick = () => input.click();
  const initial = await analyze(example.phone, () => {}, task.signal);
  view = display(canvas, gl, initial, true, example.older, pick, null);
  const take = async (file: File) => {
    if (!view) return;
    task.abort();
    task = new AbortController();
    const { signal } = task,
      r = new Reading();
    let report: Report | undefined;
    const stop = () => {
      task.abort();
      r.failed = true;
    };
    view.begin(r, stop, () => {
      if (!report || signal.aborted) return;
      view?.dispose();
      view = display(canvas, gl, report, false, remember(summarize(report.phone)), pick, r);
    });
    try {
      report = await analyze(
        file,
        (p) => {
          r.share = Math.min(1, p.bytes / Math.max(file.size, 1));
          r.entries = p.rows;
        },
        signal,
      );
      if (signal.aborted) return;
      r.entries = report.phone.fileCount;
      r.share = 1;
      r.ready = true;
    } catch (error) {
      if (signal.aborted) return;
      r.failed = true;
      view.failed(error instanceof Error ? error.message : 'wrong', file.name, r.entries);
    }
  };
  input.onchange = () => {
    const file = input.files?.[0];
    input.value = '';
    if (file) void take(file);
  };
  document.ondragover = (e) => {
    e.preventDefault();
    document.body.classList.add('dropping');
  };
  document.ondragleave = (e) => {
    if (!e.relatedTarget) document.body.classList.remove('dropping');
  };
  document.ondrop = (e) => {
    e.preventDefault();
    document.body.classList.remove('dropping');
    const file = e.dataTransfer?.files[0];
    if (file) void take(file);
  };
}
start().catch(() => problem('Could not start the knitting', 'Reload this page and try again.'));
