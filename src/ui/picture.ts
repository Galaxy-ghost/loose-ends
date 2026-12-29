import { letters } from '../cloth/fabric.ts';
import { CELLS, COLS, MAX_PARTS, ROWS } from '../cloth/pieces.ts';
import { headline as first, gb, units } from '../copy/words.ts';
import { finding } from '../core/finding.ts';
import type { Phone } from '../core/phone.ts';
import { perspective } from './camera.ts';
import { glow } from './glow.ts';
import { chartOf } from './knit.ts';
import { wordmarkPath } from './mark.ts';
import type { Scene } from './scene.ts';
import { hanging, ropesOf, still } from './still.ts';

const INK = '#16245c';

// `lift` raises a mostly empty phone, whose only wool is at the hem.
const SHAPES = {
  tall: {
    w: 1200,
    h: 1500,
    lift: 170,
    phone: { x: 300, y: -112, tall: 1500, roll: -0.12, yaw: -0.24, pitch: 0.06 },
    number: { x: 64, y: 206, wide: 980, most: 330 },
    text: { x: 72, y: 668, size: 78, wide: 480 },
    totals: { x: 72, y: 842, size: 42, step: 62 },
    name: { x: 72, y: 74, tall: 58 },
    who: { x: 72, y: 1392, size: 34, step: 44 },
  },
  wide: {
    w: 1200,
    h: 630,
    lift: 640,
    phone: { x: 338, y: -330, tall: 1330, roll: -0.16, yaw: -0.22, pitch: 0.05 },
    number: { x: 56, y: 116, wide: 590, most: 270 },
    text: { x: 60, y: 452, size: 58, wide: 560 },
    totals: null,
    name: { x: 60, y: 40, tall: 48 },
    who: { x: 60, y: 556, size: 27, step: 34 },
  },
};
const SAYS = [
  ['pour', 'has a loose end'],
  ['melt', 'goes by itself'],
  ['stuck', 'is knotted'],
  ['keep', 'is bound off'],
  ['unnamed', 'has no name'],
];

export type Shape = 'tall' | 'wide';
function headline(phone: Phone, names: boolean) {
  const lead = finding(phone);
  const { big } = first(phone);
  if (!lead) return { big, says: 'GB of empty space' };
  const { deposit: d, reason } = lead;
  if (reason.kind === 'copies')
    return {
      big,
      says: !names
        ? d.id === 'airpods-firmware'
          ? 'copies of one file'
          : 'copies of one cache'
        : d.id === 'airpods-firmware'
          ? 'copies of one AirPods update'
          : `copies of ${d.title}`,
    };
  return {
    big,
    says: names
      ? reason.kind === 'recent'
        ? `GB written in one month in ${d.title}`
        : `GB in ${d.title}`
      : reason.kind === 'recent'
        ? 'GB written in one month'
        : d.fate === 'pour'
          ? 'GB on one loose end'
          : 'GB in one knot',
  };
}
// Draws at one and a half times the size and scales down, so the hairs stay fine.
export function picture(
  { renderer: gl, cloth, kind }: Scene,
  phone: Phone,
  shape: Shape,
  own: boolean,
  names: boolean,
) {
  const { canvas } = gl;
  const S = SHAPES[shape],
    sharp = 1.5,
    { parts, lists, free } = cloth;
  canvas.width = S.w * sharp;
  canvas.height = S.h * sharp;
  const at = (x: number, y: number, roll: number, yaw: number, pitch: number) =>
    perspective(S, 900, [x, y], [pitch, yaw], roll, null);
  const ph = S.phone.tall / ROWS,
    cell = [ph / 0.845, ph],
    open = new Float32Array(CELLS);
  lists[free].forEach((i) => {
    open[i] = 1;
  });
  const part = new Float32Array(MAX_PARTS * 4);
  part[free * 4] = 1e6;
  const tails = parts
    .map((p, k) => ({ p, k }))
    .filter(({ p }) => p.fate === 'pour' && p.stitches)
    .map(({ k }) => {
      const i = lists[k][0],
        from = [
          ((i % COLS) + 0.5 - COLS / 2) * cell[0],
          (ROWS / 2 - Math.floor(i / COLS) - 0.5) * cell[1],
          12,
        ];
      return {
        yarn: hanging(from, parts[k].copies ? 16 : 12, ph * 1.25, 60, 12),
        color: cloth.yarn[k],
        radius: cell[0] * 0.36,
        crimp: 0.5,
        pale: 0.2,
      };
    });
  gl.load(cloth);
  gl.draw(
    still({
      mvp: at(
        S.phone.x,
        S.phone.y + (lists[free].length > CELLS * 0.6 ? S.lift : 0),
        S.phone.roll,
        S.phone.yaw,
        S.phone.pitch,
      ),
      cell,
      round: (46 * S.phone.tall) / 810,
      framed: true,
      view: [S.w, S.h],
      kind,
      part,
      glow: glow(open, 1),
      ropes: ropesOf(tails),
      shadowSize: 3072,
    }),
  );

  const out = document.createElement('canvas'),
    x = out.getContext('2d', { willReadFrequently: true });
  if (!x) throw new Error('Canvas unavailable');
  out.width = S.w;
  out.height = S.h;
  x.imageSmoothingQuality = 'high';
  x.drawImage(canvas, 0, 0, S.w, S.h);
  const phoneOnly = x.getImageData(0, 0, S.w, S.h);

  // The number is knitted in red wool and laid on top, with one end hanging.
  const head = headline(phone, names),
    chart = chartOf(head.big),
    word = letters(chart, '#f03a1f'),
    one = new Float32Array(MAX_PARTS * 4);
  one.set([0.23, 0.55, 0.02, 0]);
  const nw = Math.min(S.number.wide / word.wide, S.number.most / (word.tall * 0.84)),
    nc = [nw, nw * 0.84];
  const left = S.number.x - S.w / 2 - (word.x0 - COLS / 2) * nc[0],
    top = S.h / 2 - S.number.y - (ROWS / 2 - word.y0) * nc[1];
  const last = [
    (word.x0 + word.wide - 0.6 - COLS / 2) * nc[0],
    (ROWS / 2 - word.y0 - word.tall + 0.4) * nc[1],
    nw * 0.3,
  ];
  gl.load(word);
  gl.draw(
    still({
      over: true,
      mvp: at(left, top, 0, 0, 0),
      cell: nc,
      view: [S.w, S.h],
      kind: one,
      glow: new Uint8Array(CELLS * 4),
      ropes: ropesOf([
        {
          yarn: hanging(last, 15, nw * 0.5, 420, nw * 0.3),
          color: '#f03a1f',
          radius: nw * 0.25,
          crimp: 0.6,
          pale: 0,
        },
      ]),
      shadowSize: 3072,
    }),
  );
  const layer = document.createElement('canvas'),
    y = layer.getContext('2d', { willReadFrequently: true });
  if (!y) throw new Error('Canvas unavailable');
  layer.width = S.w;
  layer.height = S.h;
  y.imageSmoothingQuality = 'high';
  y.drawImage(canvas, 0, 0, S.w, S.h);
  const both = y.getImageData(0, 0, S.w, S.h);
  maskWool(both.data, phoneOnly.data);
  y.putImageData(both, 0, 0);
  x.save();
  x.shadowColor = 'rgb(22 20 60 / .5)';
  x.shadowBlur = nw * 0.5;
  x.shadowOffsetX = nw * 0.22;
  x.shadowOffsetY = nw * 0.34;
  x.drawImage(layer, 0, 0);
  x.restore();

  // Words.
  x.fillStyle = INK;
  x.textBaseline = 'alphabetic';
  const type = (size: number, weight: number) => {
    x.font = `${weight} ${size}px Instrument, system-ui, sans-serif`;
    x.fontStretch = 'condensed';
  };

  let font = S.text.size;
  let lines: string[] = [];
  do {
    type(font, 700);
    lines = [''];
    for (const wd of head.says.split(' ')) {
      const line = lines[lines.length - 1];
      if (line && x.measureText(`${line} ${wd}`).width > S.text.wide) lines.push(wd);
      else lines[lines.length - 1] = line ? `${line} ${wd}` : wd;
    }
    if (lines.length <= 2) break;
    font -= 2;
  } while (font > 24);
  lines.slice(0, 2).forEach((line, i) => {
    x.fillText(line, S.text.x, S.text.y + i * font * 1.04, S.text.wide);
  });
  const totals = S.totals;
  if (totals) {
    let y = totals.y;
    for (const [fate, says] of SAYS) {
      const bytes = parts.reduce(
        (sum, p) => sum + ((p.id === 'unexplained' ? 'unnamed' : p.fate) === fate ? p.bytes : 0),
        0,
      );
      if (!bytes && fate === 'unnamed') continue;
      type(totals.size, 700);
      x.textAlign = 'right';
      x.fillText(gb(bytes), totals.x + 100, y, 100);
      x.textAlign = 'left';
      type(totals.size, 500);
      x.fillText(`GB ${says}`, totals.x + 112, y);
      y += totals.step;
    }
  }
  type(S.who.size, 500);
  [
    `${own ? 'My' : 'An example'} ${phone.model ?? 'iPhone'}, knitted.`,
    `One row is ${units(phone.capacity)}.`,
  ].forEach((t, i) => {
    x.fillText(t, S.who.x, S.who.y + i * S.who.step, 520);
  });
  const svg = wordmarkPath(),
    k = S.name.tall / 25;
  x.save();
  x.translate(S.name.x, S.name.y);
  x.scale(k, k);
  x.fill(new Path2D(svg));
  x.restore();
  return out;
}

export function maskWool(layer: Uint8ClampedArray, phone: Uint8ClampedArray) {
  // Two private browsing reads can each shift a channel by two in opposite directions.
  for (let i = 0; i < layer.length; i += 4) {
    const red = Math.abs(layer[i] - phone[i]),
      green = Math.abs(layer[i + 1] - phone[i + 1]),
      blue = Math.abs(layer[i + 2] - phone[i + 2]);
    layer[i + 3] = Math.max(red, green, blue) <= 4 ? 0 : (red + green + blue) * 9;
  }
}
