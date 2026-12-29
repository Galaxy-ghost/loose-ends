import type { Deposit, Phone } from './phone.ts';

export type Finding = {
  readonly deposit: Deposit;
  readonly reason:
    | { kind: 'copies'; count: number }
    | { kind: 'recent'; month: number; bytes: number }
    | { kind: 'large'; threshold: number };
};

// These are editorial thresholds, not iOS limits. Prefer repetition to age or size.
// A single snapshot shows modification dates, not net growth.
export function finding(phone: Phone): Finding | null {
  const candidates = phone.deposits.filter((d) => d.fate === 'pour' || d.fate === 'stuck');
  for (const deposit of candidates) {
    if (deposit.copies && deposit.copies >= 3 && deposit.bytes >= 200_000_000)
      return { deposit, reason: { kind: 'copies', count: deposit.copies } };
  }
  if (phone.takenAt) {
    const date = new Date(phone.takenAt * 1000);
    const month = date.getUTCFullYear() * 12 + date.getUTCMonth();
    for (const deposit of candidates) {
      const bytes = deposit.months.find((m) => m.month === month)?.bytes ?? 0;
      if (bytes >= 2_000_000_000 && bytes >= deposit.bytes * 0.75)
        return { deposit, reason: { kind: 'recent', month, bytes } };
    }
  }
  for (const deposit of candidates) {
    const threshold = deposit.bar === 'system-data' ? 2_000_000_000 : 8_000_000_000;
    if (deposit.bytes >= threshold) return { deposit, reason: { kind: 'large', threshold } };
  }
  return null;
}
