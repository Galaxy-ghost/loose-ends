import type { Deposit, Phone } from './phone.ts';

export interface Change {
  readonly id: string;
  readonly kind: 'grew' | 'shrank' | 'arrived' | 'left';
  readonly delta: number;
  readonly older: Deposit | null;
  readonly newer: Deposit | null;
}

export function compare(older: Phone, newer: Phone): Change[] {
  const before = new Map(older.deposits.map((d) => [d.id, d]));
  const after = new Map(newer.deposits.map((d) => [d.id, d]));
  const changes: Change[] = [];
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    const a = before.get(id) ?? null;
    const b = after.get(id) ?? null;
    const delta = (b?.bytes ?? 0) - (a?.bytes ?? 0);
    if (!delta) continue;
    const kind = !a ? 'arrived' : !b ? 'left' : delta > 0 ? 'grew' : 'shrank';
    changes.push({ id, kind, delta, older: a, newer: b });
  }
  return changes.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}
