import type { Summary } from '../core/summary.ts';

const key = 'loose-ends.summaries';

function valid(data: Summary) {
  return (
    typeof data?.model === 'string' &&
    Number.isFinite(data.capacity) &&
    Number.isFinite(data.free) &&
    data.free >= 0 &&
    data.free <= data.capacity &&
    Number.isFinite(data.takenAt) &&
    Array.isArray(data.deposits) &&
    data.deposits.every(
      (d: Summary['deposits'][number]) =>
        typeof d.id === 'string' && typeof d.title === 'string' && Number.isFinite(d.bytes),
    )
  );
}

export function saved(): Summary[] {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (Array.isArray(data) && data.every(valid)) return data;
  } catch {
    /* Storage may be unavailable in private browsing. */
  }
  return [];
}

export function remember(next: Summary) {
  if (!next.model || !next.takenAt) return null;
  const samePhone = (s: Summary) => s.model === next.model && s.capacity === next.capacity;
  const previous = saved().filter((s) => !samePhone(s) || s.takenAt !== next.takenAt);
  const latest = [next, ...previous].sort((a, b) => b.takenAt - a.takenAt).slice(0, 2);
  try {
    localStorage.setItem(key, JSON.stringify(latest));
  } catch {
    /* Comparing in memory still works. */
  }
  return previous.find((s) => samePhone(s) && s.takenAt < next.takenAt) ?? null;
}

export function forget() {
  localStorage.removeItem(key);
}
