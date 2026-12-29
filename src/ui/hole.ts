// `open` holds 1 for each empty cell. Returns the centre and size (in cells) of the biggest box of the wanted shape
// that is empty all over. `ratio` is columns for each row,
// `from` and `to` the rows that are in sight.
export function widest(
  open: Float32Array,
  cols: number,
  rows: number,
  ratio: number,
  from: number,
  to: number,
) {
  const sum = new Int32Array((cols + 1) * (rows + 1));
  for (let y = 0; y < rows; y++)
    for (let x = 0, line = 0; x < cols; x++) {
      line += open[y * cols + x] > 0.99 ? 1 : 0;
      sum[(y + 1) * (cols + 1) + x + 1] = sum[y * (cols + 1) + x + 1] + line;
    }
  const full = (x: number, y: number, w: number, h: number) =>
    sum[(y + h) * (cols + 1) + x + w] -
      sum[y * (cols + 1) + x + w] -
      sum[(y + h) * (cols + 1) + x] +
      sum[y * (cols + 1) + x] ===
    w * h;
  let best = null;
  for (let h = 2; h <= rows; h++) {
    const w = Math.round(h * ratio);
    if (w > cols) break;
    let x = 0,
      y = 0,
      n = 0;
    for (let b = from; b + h <= Math.min(rows, to); b++)
      for (let a = 0; a + w <= cols; a++)
        if (full(a, b, w, h)) {
          x += a;
          y += b;
          n++;
        }
    if (!n) break;
    // The middle of all the places that fit, or the nearest one that does.
    const mx = x / n,
      my = y / n;
    let near = Infinity,
      at = [0, 0];
    for (let b = from; b + h <= Math.min(rows, to); b++)
      for (let a = 0; a + w <= cols; a++) {
        const d = Math.hypot(a - mx, b - my);
        if (d < near && full(a, b, w, h)) {
          near = d;
          at = [a, b];
        }
      }
    best = { gx: at[0] + w / 2, gy: at[1] + h / 2, w, h };
  }
  return best;
}
