export function shares(total: number, weights: number[]) {
  const sum = weights.reduce((n, value) => n + value, 0);
  const exact = weights.map((w) => (sum ? (total * w) / sum : 0));
  const counts = exact.map(Math.floor);
  const ranked = weights.map((_, k) => k).sort((a, b) => exact[b] - counts[b] - (exact[a] - counts[a]));
  const remainder = total - counts.reduce((n, x) => n + x, 0);
  for (const k of ranked.slice(0, remainder)) counts[k]++;
  return counts;
}
