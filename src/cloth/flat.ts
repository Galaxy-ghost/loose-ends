import { COLS, ROWS } from './pieces.ts';
import type { Fabric, Frame, Renderer } from './render.ts';
import { UNDYED } from './shaders.ts';
export function printedChart(
  canvas: HTMLCanvasElement,
  { ground, lamp }: { ground: string; lamp: string },
): Renderer {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  const x = ctx;
  let stitches: Fabric['stitches'] = [],
    nubs: Fabric['bobbles'] = [],
    drawn = '';
  const castAt = (i: number) => {
    const r = ROWS - 1 - Math.floor(i / COLS),
      c = i % COLS;
    return r * COLS + (r % 2 ? COLS - 1 - c : c);
  };

  function draw(s: Frame) {
    const key =
      JSON.stringify(
        [
          canvas.width,
          canvas.height,
          s.cast,
          s.dye,
          s.since,
          s.morph,
          s.quiet,
          s.monthSel,
          ...s.mvp,
        ].map((v) => (typeof v === 'number' ? Math.round(v * 1e3) : v)),
      ) + Array.from(s.part, (v) => Math.round(v * 20)).join();
    if (key === drawn && !s.ropes.count && !s.over) return;
    drawn = key;
    const m = s.mvp,
      W = canvas.width,
      H = canvas.height,
      d = W / s.view[0],
      [cw, ch] = s.cell;
    const at = (px: number, py: number): [number, number] => {
      const w = m[3] * px + m[7] * py + m[15];
      return [
        (((m[0] * px + m[4] * py + m[12]) / w) * 0.5 + 0.5) * W,
        (0.5 - ((m[1] * px + m[5] * py + m[13]) / w) * 0.5) * H,
      ];
    };
    const corner = at((-COLS * cw) / 2, (ROWS * ch) / 2),
      end = at((COLS * cw) / 2, (-ROWS * ch) / 2);
    if (!s.over) {
      x.fillStyle = s.framed ? ground : '#16245c';
      x.fillRect(0, 0, W, H);
      x.fillStyle = lamp;
      x.fillRect(corner[0], corner[1], end[0] - corner[0], end[1] - corner[1]);
    }
    const w = ((end[0] - corner[0]) / COLS) * 0.5,
      h = (end[1] - corner[1]) / ROWS,
      time = s.morph > 0.5,
      byColour = new Map<string, number[]>();
    for (const t of stitches) {
      if (t.order < s.part[t.part * 4] || castAt(t.cell) > s.cast) continue;
      const i = time ? t.timeCell : t.cell,
        dim = time
          ? s.monthSel >= 0 && t.month !== s.monthSel
          : s.quiet * (1 - s.part[t.part * 4 + 1]) > 0.4 ||
            ((s.since ?? 0) > 0.5 && t.order >= (s.growth[t.part] || 0));
      const wet =
          !s.dye || s.dye[1] < 0.5 || s.dye[0] * 1.22 - 0.08 > 1 - Math.floor(t.cell / COLS) / ROWS,
        colour = `${wet ? t.color : UNDYED}${dim ? '55' : ''}`;
      const bucket = byColour.get(colour) ?? [];
      bucket.push(i);
      byColour.set(colour, bucket);
    }
    for (const [colour, cells] of byColour) {
      x.fillStyle = colour;
      x.beginPath();
      for (const i of cells) {
        const X = corner[0] + ((i % COLS) * 2 + 1) * w,
          Y = corner[1] + Math.floor(i / COLS) * h;
        x.moveTo(X, Y + h * 1.45);
        x.lineTo(X - w * 0.95, Y + h * 0.72);
        x.lineTo(X - w * 0.95, Y);
        x.lineTo(X, Y + h * 0.72);
        x.lineTo(X + w * 0.95, Y);
        x.lineTo(X + w * 0.95, Y + h * 0.72);
      }
      x.fill();
    }
    x.fillStyle = '#ffffff';
    x.strokeStyle = '#16245c';
    x.lineWidth = d * 0.5;
    for (const b of nubs) {
      if (b.order < s.part[b.part * 4] || s.cast < 6399) continue;
      x.beginPath();
      x.arc(
        corner[0] + ((time ? b.timeCol : b.col) + 0.5) * 2 * w,
        corner[1] + ((time ? b.timeRow : b.row) + 0.6) * h,
        w * 0.62,
        0,
        7,
      );
      x.fill();
      x.stroke();
    }
    const { nodes, info, color } = s.ropes,
      wide = nodes.length / 4 / (info.length / 4);
    x.lineCap = 'round';
    for (let r = 0; r < s.ropes.count; r++) {
      x.beginPath();
      for (let i = 0; i < info[r * 4]; i++) {
        const j = (r * wide + i) * 4;
        x.lineTo(...at(nodes[j], nodes[j + 1]));
      }
      const c = [0, 1, 2].map((q) => Math.round(color[r * 4 + q] ** (1 / 2.2) * 255));
      x.strokeStyle = '#16245c';
      x.lineWidth = info[r * 4 + 1] * 2.6 * d;
      x.stroke();
      x.strokeStyle = `rgb(${c})`;
      x.lineWidth = info[r * 4 + 1] * 1.8 * d;
      x.stroke();
    }
  }
  return {
    canvas,
    draw,
    flat: true,
    load: (c) => {
      stitches = c.stitches;
      nubs = c.bobbles;
      drawn = '';
    },
  };
}
