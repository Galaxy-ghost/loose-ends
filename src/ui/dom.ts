export function byId(id: string) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element ${id}`);
  return el;
}
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

type Child = Node | string | null | undefined | false;
type Props = Record<string, string | number | boolean | (() => void) | undefined>;
type Tag<S extends string> = S extends `${infer T}.${string}` ? T : S;
export function h<S extends string>(
  name: S,
  props?: Props | null,
  ...kids: (Child | Child[])[]
): HTMLElementTagNameMap[Tag<S> & keyof HTMLElementTagNameMap] {
  const [tag, ...classes] = name.split('.');
  const e = document.createElement(tag as Tag<S> & keyof HTMLElementTagNameMap);
  if (classes.length) e.className = classes.join(' ');
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === false) continue;
    if (typeof value === 'function') e.onclick = value;
    else if (key === 'html') e.innerHTML = String(value);
    else e.setAttribute(key, value === true ? '' : String(value));
  }
  e.append(...kids.flat().filter((x): x is Node | string => x != null && x !== false));
  return e;
}
export const repo = 'https://github.com/Galaxy-ghost/loose-ends';
export function link(text: string, url: string) {
  return h('a', { href: url, target: '_blank', rel: 'noreferrer' }, text);
}
export function button(text: string, run: () => void) {
  return h('button', { type: 'button', onclick: run }, text);
}
// Words that stand on the phone's own screen are printed bold, so the eye can match them while switching apps.
const ON_SCREEN = [
  'Settings',
  'Bluetooth',
  'Forget This Device',
  'General',
  'Software Update',
  'Download and Install',
  'Transfer or Reset iPhone',
  'Erase All Content and Settings',
  'Apps',
  'Messages',
  'Keep Messages',
  '1 Year',
  '30 Days',
  'Safari',
  'Clear History and Website Data',
  'Clear History',
  'iPhone Storage',
  'Delete App',
  'Offload App',
  'App Store',
  'Siri',
  'Turn Off Siri',
  'Apple Intelligence & Siri',
  'Apple Intelligence',
  'Delete This Wallpaper',
  'Downloaded Music',
  'Edit',
  'All Songs',
  'Delete Update',
  'Accessibility',
  'Read & Speak',
  'Voices',
  'Spoken Content',
  'Delete',
  'Offline Maps',
  'Library',
  'Downloaded',
  'Remove All Downloads',
  'Remove Played Downloads',
  'Recently Deleted',
  'Utilities',
  'Select',
  'Delete All',
  'Remove App',
  'Gather iOS Storage Logs',
  'Share',
  'Save to Files',
  'Privacy & Security',
  'Analytics & Improvements',
  'Analytics Data',
  'Snapshot filesystem metadata',
  'FilesystemMeta',
  'Disk Space Diagnostics',
].sort((a, b) => b.length - a.length);
const screenWords = new RegExp(`(${ON_SCREEN.join('|')})(?![a-z])`, 'g');
export const printed = (text: string) =>
  text.split(screenWords).map((t, i) => (i % 2 ? h('b', null, t) : t));

// A long path breaks after a slash and nowhere else.
export const path = (text: string) => text.split(/(?<=\/)/).flatMap((t) => [t, h('wbr')]);
