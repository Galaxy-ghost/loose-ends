import { CELLS, MAX_PARTS } from '../cloth/pieces.ts';
import type { Frame } from '../cloth/render.ts';
import { yarn } from '../cloth/wool.ts';
import { ropeBuffer } from './strands.ts';

// A yarn that has hung long enough to be at rest.
export function hanging(from: number[], n: number, link: number, lean: number, floor: number) {
  const y = yarn(n, link);
  y.reset(from, [from[0] + 6, from[1] - n * link, from[2]]);
  for (let i = 0; i < 300; i++)
    y.step(1 / 120, [lean + Math.sin(i * 0.05) * 60, -1500, -60], [[0, from]], floor);
  return y;
}
export function ropesOf(
  list: { yarn: ReturnType<typeof yarn>; color: string; radius: number; crimp: number; pale: number }[],
) {
  const ropes = ropeBuffer();
  for (const { yarn, color, radius, crimp, pale } of list)
    ropes.add(yarn, color, radius, 0, crimp, pale);
  return ropes;
}
export const still = (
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
