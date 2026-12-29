import example from 'virtual:example';
import { reader } from './analyze.ts';
import { create } from './cloth/render.ts';
import { summarize } from './core/summary.ts';
import { byId } from './ui/dom.ts';
import { remember } from './ui/history.ts';
import { show } from './ui/label.ts';
import { display } from './ui/phone.ts';

function problem(message: string) {
  for (const id of ['top', 'views', 'mini', 'tapes']) byId(id).hidden = true;
  show('error', { title: 'Loose Ends', facts: message, actions: [['Reload', () => location.reload()]] });
}
async function start() {
  const input = byId('file'),
    canvas = byId('cloth');
  if (!(input instanceof HTMLInputElement) || !(canvas instanceof HTMLCanvasElement)) return;
  const analyze = reader();
  const gl = create(canvas, { ground: '#ffe94d', lamp: '#fff7ae' });
  if (!gl) {
    problem('The knitting needs WebGL 2. Try a browser with hardware acceleration turned on.');
    return;
  }
  let view: ReturnType<typeof display> | undefined;
  let pending: File | undefined;
  let busy = false,
    lost = false;
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    lost = true;
    view?.dispose();
    problem(
      'The browser lost its graphics connection. Reload to knit again, then choose the file again.',
    );
  });
  const read = async (file?: File) => {
    if (lost) return;
    if (busy) {
      pending = file;
      return;
    }
    busy = true;
    const progress = file ? view?.start(file.size) : undefined;
    try {
      const { phone, cloth } = await analyze(file ?? example.phone, (p) => progress?.(p));
      if (lost) return;
      const older = file ? remember(summarize(phone)) : example.older;
      view?.dispose();
      view = display(canvas, gl, phone, cloth, !file, older, () => input.click());
    } catch (e) {
      if (lost) return;
      const message = e instanceof Error ? e.message : 'Choose a complete FilesystemMeta snapshot.';
      if (view) view.failed(message);
      else problem(message);
    } finally {
      busy = false;
      if (pending) {
        const next = pending;
        pending = undefined;
        void read(next);
      }
    }
  };
  input.onchange = () => {
    const file = input.files?.[0];
    if (file) read(file);
    input.value = '';
  };
  document.ondragover = (e) => e.preventDefault();
  document.ondrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files[0];
    if (file) read(file);
  };
  await read();
}
start().catch(() => problem('This browser could not start the knitting. Check WebGL 2 and try again.'));
