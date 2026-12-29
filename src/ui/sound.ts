type Voice = { from: number; to: number; peak: number; attack: number; decay: number };

let ctx: AudioContext | null = null,
  bus: DynamicsCompressorNode | null = null,
  lastTick = 0,
  lastRow = 0; // a quick file puts on more rows than an ear can count
const noises = new WeakMap<BaseAudioContext, AudioBuffer>();
function noise(ac: BaseAudioContext) {
  const cached = noises.get(ac);
  if (cached) return cached;
  const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate),
    d = b.getChannelData(0);
  let s = 9;
  for (let i = 0; i < d.length; i++) {
    s = Math.imul(s, 48271) % 2147483647;
    d[i] = s / 1073741824 - 1;
  }
  noises.set(ac, b);
  return b;
}
function env(
  ac: BaseAudioContext,
  out: AudioNode,
  t: number,
  peak: number,
  attack: number,
  decay: number,
) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(1e-4, t + attack + decay);
  g.connect(out);
  return g;
}
function brush(
  ac: BaseAudioContext,
  out: AudioNode,
  t: number,
  { from, to, q, peak, attack, decay, type }: Voice & { q: number; type: BiquadFilterType },
) {
  const n = ac.createBufferSource(),
    f = ac.createBiquadFilter();
  n.buffer = noise(ac);
  n.loop = true;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
  n.connect(f).connect(env(ac, out, t, peak, attack, decay));
  n.start(t, (t * 7) % 1);
  n.stop(t + attack + decay + 0.02);
}
function tone(
  ac: BaseAudioContext,
  out: AudioNode,
  t: number,
  { from, to, peak, attack, decay, type }: Voice & { type: OscillatorType },
) {
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
  o.connect(env(ac, out, t, peak, attack, decay));
  o.start(t);
  o.stop(t + attack + decay + 0.02);
}

// One stitch lets go: a dry tick with a small woolly pluck. `speed` is stitches a second, and faster is higher and lighter.
function stitch(ac: BaseAudioContext, out: AudioNode, t: number, speed: number) {
  const v = Math.min(1, speed / 900),
    pitch = 210 * 2 ** (v * 1.7) * (1 + 0.05 * Math.sin(t * 91));
  brush(ac, out, t, {
    from: 2600 + v * 2200,
    to: 1500 + v * 1500,
    q: 2.2,
    peak: 0.34 - v * 0.17,
    attack: 0.001,
    decay: 0.028 - v * 0.012,
    type: 'bandpass',
  });
  tone(ac, out, t, {
    from: pitch * 1.5,
    to: pitch,
    peak: 0.15 - v * 0.07,
    attack: 0.001,
    decay: 0.055 - v * 0.025,
    type: 'triangle',
  });
}
// A knot holds, creaks, and slips back.
function slip(ac: BaseAudioContext, out: AudioNode, t: number) {
  for (let i = 0; i < 4; i++)
    brush(ac, out, t + i * 0.028, {
      from: 420 + i * 130,
      to: 300,
      q: 9,
      peak: 0.22,
      attack: 0.002,
      decay: 0.022,
      type: 'bandpass',
    });
  tone(ac, out, t + 0.11, { from: 236, to: 74, peak: 0.42, attack: 0.002, decay: 0.17, type: 'sine' });
  brush(ac, out, t + 0.11, {
    from: 900,
    to: 200,
    q: 0.8,
    peak: 0.16,
    attack: 0.002,
    decay: 0.09,
    type: 'lowpass',
  });
}
// A row goes on: two metal needles touch, then the yarn is drawn through.
function row(ac: BaseAudioContext, out: AudioNode, t: number, n: number) {
  const up = 1 + (n % 5) * 0.018;
  [
    [0, 2350, 0.055],
    [0.004, 3720, 0.03],
    [0.062, 2060, 0.045],
    [0.066, 3280, 0.024],
  ].forEach(([at, f, peak]) => {
    tone(ac, out, t + at, {
      from: f * up,
      to: f * up * 0.995,
      peak,
      attack: 0.001,
      decay: 0.05,
      type: 'sine',
    });
  });
  brush(ac, out, t + 0.02, {
    from: 900,
    to: 2600,
    q: 1.1,
    peak: 0.05,
    attack: 0.03,
    decay: 0.07,
    type: 'bandpass',
  });
}
// The last yarn whips out of the phone.
function whip(ac: BaseAudioContext, out: AudioNode, t: number) {
  brush(ac, out, t, {
    from: 700,
    to: 5200,
    q: 1.4,
    peak: 0.2,
    attack: 0.1,
    decay: 0.1,
    type: 'bandpass',
  });
}

export function turn(on: boolean) {
  if (on && !ctx) {
    ctx = new AudioContext();
    bus = ctx.createDynamicsCompressor();
    const g = ctx.createGain();
    g.gain.value = 0.8;
    bus.connect(g).connect(ctx.destination);
  }
  if (ctx) {
    if (on) void ctx.resume();
    else void ctx.suspend();
  }
}

// `stitches` let go since the last frame. Above about 45 ticks a second the ear hears a run, so the rest stay silent.
export function letGo(stitches: number, speed: number) {
  if (!ctx || !bus || ctx.state !== 'running' || stitches <= 0) return;
  const gap = Math.max(0.021, 1 / Math.max(1, speed)),
    n = Math.min(3, stitches),
    now = Math.max(ctx.currentTime, lastTick + gap);
  if (now > ctx.currentTime + 0.06) return;
  for (let i = 0; i < n; i++) {
    lastTick = now + i * gap;
    stitch(ctx, bus, lastTick, speed);
  }
}

export function knot() {
  if (ctx?.state === 'running' && bus) slip(ctx, bus, ctx.currentTime);
}
export function end() {
  if (ctx?.state === 'running' && bus) whip(ctx, bus, ctx.currentTime);
}
export function castRow(n: number) {
  if (ctx?.state === 'running' && bus && ctx.currentTime > lastRow + 0.085) {
    lastRow = ctx.currentTime;
    row(ctx, bus, lastRow, n);
  }
}
