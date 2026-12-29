import { letters, swatches } from '../cloth/fabric.ts';
import { CELLS, COLS, MAX_PARTS, ROWS } from '../cloth/pieces.ts';
import { type Frame, linear, mul } from '../cloth/render.ts';
import { ROPE_NODES, ROPE_ROWS } from '../cloth/shaders.ts';
import { yarn } from '../cloth/wool.ts';
import { headline as first, gb, units } from '../copy/words.ts';
import { finding } from '../core/finding.ts';
import type { Phone } from '../core/phone.ts';
import { h } from './dom.ts';
import { glow } from './glow.ts';
import { chartOf } from './knit.ts';
import { act, type Label } from './label.ts';
import { wordmarkPath } from './mark.ts';
import type { Scene } from './scene.ts';

const SWATCH = { wide: 14, tall: 12, across: 3, cell: [7, 4.6], sharp: 2.4 };
const INK = '#16245c';

// A yarn that has hung long enough to be at rest.
function hanging(from: number[], n: number, link: number, lean: number, floor: number) {
  const y = yarn(n, link);
  y.reset(from, [from[0] + 6, from[1] - n * link, from[2]]);
  for (let i = 0; i < 300; i++)
    y.step(1 / 120, [lean + Math.sin(i * 0.05) * 60, -1500, -60], [[0, from]], floor);
  return y;
}
function ropesOf(
  list: { yarn: ReturnType<typeof yarn>; color: string; radius: number; crimp: number; pale: number }[],
) {
  const r = {
    nodes: new Float32Array(ROPE_NODES * ROPE_ROWS * 4),
    info: new Float32Array(ROPE_ROWS * 4),
    color: new Float32Array(ROPE_ROWS * 4),
    count: Math.min(list.length, ROPE_ROWS),
  };
  list.slice(0, ROPE_ROWS).forEach(({ yarn, color, radius, crimp, pale }, row) => {
    yarn.p.forEach((a, i) => {
      r.nodes.set([a[0], a[1], a[2], 0], (row * ROPE_NODES + i) * 4);
    });
    r.info.set([yarn.n, radius, yarn.measure(), 0], row * 4);
    r.color.set([...linear(color).map((v) => v + (1 - v) * pale), crimp], row * 4);
  });
  return r;
}
const still = (
  more: Pick<Frame, 'cell' | 'mvp' | 'view' | 'kind' | 'glow' | 'ropes'> & Partial<Frame>,
): Frame => ({
  cast: CELLS,
  growth: new Float32Array(MAX_PARTS),
  light: new Float32Array([-0.52, 0.56, 0.64].map((v) => v / Math.hypot(0.52, 0.56, 0.64))),
  round: 0,
  framed: false,
  time: 1,
  alive: 0.6,
  morph: 0,
  quiet: 0,
  monthSel: -1,
  part: new Float32Array(MAX_PARTS * 4),
  disp: new Float32Array(26 * 65 * 4),
  balls: {
    place: new Float32Array(MAX_PARTS * 4),
    color: new Float32Array(MAX_PARTS * 4),
    turn: new Float32Array(MAX_PARTS),
  },
  shadowSize: 2048,
  ...more,
});

// ---- swatches: one hidden frame that holds them all -------------------------------------------
export function swatchSheet({ renderer: gl, cloth, kind }: Scene) {
  const { canvas } = gl;
  const { wide, tall, across, cell, sharp } = SWATCH,
    sheet = swatches(cloth, wide, tall, across),
    w = COLS * cell[0],
    hh = ROWS * cell[1];
  canvas.width = w * sharp;
  canvas.height = hh * sharp;
  const tails = cloth.parts
    .map((p, k) => ({ p, k }))
    .filter(({ p }) => p.fate === 'pour' && p.stitches)
    .map(({ k }) => {
      const s = sheet.seats[k],
        from = [(s.x0 + wide * 0.72 - COLS / 2) * cell[0], (ROWS / 2 - s.y0 - 1) * cell[1], 9];
      return {
        yarn: hanging(from, 6, 7.4, 40 - (k % 3) * 60, 8),
        color: cloth.yarn[k],
        radius: cell[0] * 0.4,
        crimp: 0.5,
        pale: 0.3,
      };
    });
  gl.load(sheet);
  gl.draw(
    still({
      mvp: new Float32Array([2 / w, 0, 0, 0, 0, 2 / hh, 0, 0, 0, 0, -1 / 900, 0, 0, 0, 0, 1]),
      cell,
      view: [w, hh],
      kind,
      glow: new Uint8Array(CELLS * 4),
      ropes: ropesOf(tails),
    }),
  );
  const all = document.createElement('canvas');
  all.width = canvas.width;
  all.height = canvas.height;
  all.getContext('2d')?.drawImage(canvas, 0, 0);
  return (k: number) => {
    const { x0, y0 } = sheet.seats[k],
      c = h('canvas.swatch', {
        'aria-hidden': 'true',
        width: Math.round(wide * cell[0] * sharp),
        height: Math.round(tall * cell[1] * sharp),
      });
    c.getContext('2d')?.drawImage(
      all,
      x0 * cell[0] * sharp,
      y0 * cell[1] * sharp,
      c.width,
      c.height,
      0,
      0,
      c.width,
      c.height,
    );
    return c;
  };
}

// ---- the poster --------------------------------------------------------------------------------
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

type Shape = 'tall' | 'wide';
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
  const D = 1700,
    n = D - 900,
    f = D + 900,
    P = new Float32Array([
      (2 * D) / S.w,
      0,
      0,
      0,
      0,
      (2 * D) / S.h,
      0,
      0,
      0,
      0,
      -(f + n) / (f - n),
      -1,
      0,
      0,
      (-2 * f * n) / (f - n),
      0,
    ]);
  const at = (x: number, y: number, roll: number, yaw: number, pitch: number) => {
    const [cx, sx, cy, sy, cz, sz] = [
      Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw),
      Math.sin(yaw),
      Math.cos(roll),
      Math.sin(roll),
    ];
    const T = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, -D, 1]),
      Z = new Float32Array([cz, sz, 0, 0, -sz, cz, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const X = new Float32Array([1, 0, 0, 0, 0, cx, sx, 0, 0, -sx, cx, 0, 0, 0, 0, 1]),
      Y = new Float32Array([cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1]);
    return mul(P, mul(T, mul(Z, mul(X, Y))));
  };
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
  const both = y.getImageData(0, 0, S.w, S.h),
    a = both.data,
    b = phoneOnly.data;
  for (let i = 0; i < a.length; i += 4)
    a[i + 3] = Math.min(
      255,
      (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) * 9,
    );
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

export function share(
  own: boolean,
  make: (shape: Shape, names: boolean) => HTMLCanvasElement,
  close: () => void,
  refresh: () => void,
) {
  let shape: Shape = 'tall',
    names = false;
  let shot: HTMLCanvasElement;
  async function save() {
    const format = shape;
    const blob = await new Promise<Blob | null>((resolve) => shot.toBlob(resolve, 'image/png'));
    if (!blob) return;
    const file = new File([blob], `loose-ends-${format}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === 'AbortError') return;
      }
    }
    const a = h('a', { href: URL.createObjectURL(blob), download: file.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  const choice = (label: string, on: boolean, run: () => void) =>
    h(
      'button',
      {
        type: 'button',
        'aria-pressed': String(on),
        onclick: () => {
          run();
          refresh();
          const controls = shot.nextElementSibling?.querySelectorAll('button');
          if (controls)
            Array.from(controls)
              .find((b) => b.textContent === label)
              ?.focus();
        },
      },
      label,
    );
  return (): Label => ({
    size: 'steps',
    title: own ? 'Your phone, as a picture' : 'The example, as a picture',
    facts: names
      ? 'It names the piece on top. It never shows a path.'
      : 'No app names and no paths, only sizes.',
    key: `share${shape}${names}`,
    more: () => {
      shot = make(shape, names);
      shot.className = `shot ${shape}`;
      shot.setAttribute('role', 'img');
      shot.setAttribute('aria-label', 'The picture you are about to save');
      return [
        shot,
        h(
          'div.choices',
          null,
          choice('Tall', shape === 'tall', () => {
            shape = 'tall';
          }),
          choice('Wide', shape === 'wide', () => {
            shape = 'wide';
          }),
          choice('With names', names, () => {
            names = !names;
          }),
        ),
      ];
    },
    acts: [act('Save it', save, 'do'), act('Back to the cloth', close)],
  });
}
