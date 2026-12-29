import type { Piece } from '../cloth/pieces.ts';
import { finding } from '../core/finding.ts';
import type { Deposit, Fate, Phone } from '../core/phone.ts';

export const gb = (bytes: number) => (bytes / 1e9).toFixed(bytes >= 100e9 ? 0 : 1);
export function size(bytes: number) {
  if (bytes >= 100e6) return `${gb(bytes)} GB`;
  if (bytes >= 1e6) return `${Math.round(bytes / 1e6)} MB`;
  if (bytes >= 1e3) return `${(bytes / 1e3).toFixed(1)} KB`;
  return `${Math.round(bytes)} B`;
}
export function units(capacity: number) {
  const sold = 2 ** Math.round(Math.log2(capacity / 1e9));
  return sold === 64 ? 'half a GB' : `${sold / 128} GB`;
}
export const day = (seconds: number) =>
  seconds
    ? new Date(seconds * 1000).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        timeZone: 'UTC',
      })
    : 'Unknown date';
export function month(m: number) {
  return m
    ? new Date(Date.UTC(Math.floor(m / 12), m % 12, 1)).toLocaleDateString('en-GB', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : 'Unknown date';
}

export const fates: Record<Fate, string> = {
  keep: 'Keep this. It belongs to you or helps the phone work.',
  pour: 'Pull the loose end to rehearse clearing it.',
  melt: 'iOS can let go of this by itself when space runs low.',
  stuck: 'This is knotted. There is no switch in Settings to remove it.',
};
export function facts(d: Deposit) {
  const whose =
    d.owner.kind === 'you'
      ? 'Yours'
      : d.owner.kind === 'ios'
        ? 'Stored by iOS'
        : `Stored by ${d.owner.name}`;
  const when = d.months[0]?.month;
  return `${whose}, ${d.files.toLocaleString('en-US')} ${d.files === 1 ? 'file' : 'files'}${when ? ` since ${month(when)}` : ''}.`;
}
export function description(p: Piece) {
  if (p.id === 'unexplained')
    return 'Your iPhone counts this as used, but the file does not say what it is.';
  if (p.fate === 'free') return 'The hole shows the space your iPhone reports as free.';
  if (p.members.length === 1) return facts(p.members[0]);
  const files = p.members.reduce((sum, m) => sum + m.files, 0);
  const first = Math.min(...p.members.map((m) => m.firstWrite));
  const from = new Date(first * 1000);
  const since = first ? `, since ${month(from.getUTCFullYear() * 12 + from.getUTCMonth())}` : '';
  return `From ${p.id === 'app-bundles' ? p.title : `${p.members.length} groups`}${since}, in ${files.toLocaleString('en-US')} files.`;
}
export function headline(phone: Phone) {
  const f = finding(phone);
  if (!f)
    return {
      big: gb(phone.free),
      title: 'GB free',
      facts: 'No unusually large or repeated caches stood out. Pick a patch to see what it holds.',
    };
  const { deposit: d, reason } = f;
  const hint = d.fate === 'pour' ? 'Pull its loose end.' : 'Pick the knot to see what can help.';
  switch (reason.kind) {
    case 'copies': {
      const airpods = d.id === 'airpods-firmware';
      return {
        big: String(reason.count),
        title: airpods
          ? 'copies of one AirPods update are in here'
          : `copies of a cache are in ${d.title}`,
        facts:
          airpods && d.largest.length
            ? `${size(d.bytes)} of the same ${Math.round(d.largest[0].bytes / 1e6)} MB update${d.firstWrite ? `, all since ${day(d.firstWrite)}` : ''}. ${hint}`
            : `${size(d.bytes)} in all. ${hint}`,
      };
    }
    case 'recent':
      return {
        big: gb(reason.bytes),
        title: `GB written in ${month(reason.month)}`,
        facts: `${d.title} holds ${size(d.bytes)} in all. ${hint}`,
      };
    case 'large':
      return { big: gb(d.bytes), title: `GB in ${d.title}`, facts: `${facts(d)} ${hint}` };
  }
}
