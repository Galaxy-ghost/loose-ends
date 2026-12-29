import type { Summary } from '../core/summary.ts';

const key = 'loose-ends.previous';
export function saved(): Summary | null {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (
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
    )
      return data;
  } catch {
    /* Storage may be unavailable in private browsing. */
  }
  return null;
}

export function remember(next: Summary) {
  if (!next.model || !next.takenAt) return null;
  const last = saved();
  const same = last?.model === next.model && last.capacity === next.capacity;
  if (same && last.takenAt >= next.takenAt) return null;
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    /* Comparing in memory still works. */
  }
  return same ? last : null;
}

export function forget() {
  localStorage.removeItem(key);
}
