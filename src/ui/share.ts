import { h } from './dom.ts';
import { act, type Label } from './label.ts';
import type { Shape } from './picture.ts';

export function share(
  own: boolean,
  make: (shape: Shape, names: boolean) => HTMLCanvasElement,
  close: () => void,
  refresh: () => void,
) {
  let shape: Shape = 'tall',
    names = false;
  let shot: HTMLCanvasElement;
  let saving = false;
  async function save() {
    if (saving) return;
    saving = true;
    try {
      await send();
    } finally {
      // A download may finish before the second tap.
      window.setTimeout(() => {
        saving = false;
      }, 400);
    }
  }
  async function send() {
    const format = shape;
    const blob = await new Promise<Blob | null>((resolve) => shot.toBlob(resolve, 'image/png'));
    if (!blob) return;
    const file = new File([blob], `loose-ends-${format}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return;
      }
    }
    const a = h('a', { href: URL.createObjectURL(blob), download: file.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  const choice = (label: string, on: boolean, run: () => void) =>
    h(
      'button',
      {
        type: 'button',
        'aria-pressed': String(on),
        onclick: () => {
          run();
          refresh();
          const controls = shot.nextElementSibling?.querySelectorAll('button');
          if (controls)
            Array.from(controls)
              .find((b) => b.textContent === label)
              ?.focus();
        },
      },
      label,
    );
  return (): Label => ({
    size: 'steps',
    title: own ? 'Your phone, as a picture' : 'The example, as a picture',
    facts: names
      ? 'It names the piece on top. It never shows a path.'
      : 'No app names and no paths, only sizes.',
    key: `share${shape}${names}`,
    more: () => {
      shot = make(shape, names);
      shot.className = `shot ${shape}`;
      shot.setAttribute('role', 'img');
      shot.setAttribute('aria-label', 'The picture you are about to save');
      return [
        shot,
        h(
          'div.choices',
          null,
          choice('Tall', shape === 'tall', () => {
            shape = 'tall';
          }),
          choice('Wide', shape === 'wide', () => {
            shape = 'wide';
          }),
          choice('With names', names, () => {
            names = !names;
          }),
        ),
      ];
    },
    acts: [act('Save it', save, 'do'), act('Back to the cloth', close)],
  });
}
