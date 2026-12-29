import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beforeOpening, swatches } from '../src/cloth/fabric.ts';
import { pattern } from '../src/cloth/patterns.ts';
import { CELLS, MAX_PARTS } from '../src/cloth/pieces.ts';
import { weave } from '../src/cloth/weave.ts';
import { readSnapshot } from '../src/core/read.ts';
import { maskWool } from '../src/ui/picture.ts';

function snapshot(rows: string[], free: number) {
  return readSnapshot(
    new Blob([
      [
        'Version: 27',
        'Total: 126824997119',
        `Free: ${free}`,
        'Size-On-Disk\tmtime\tPath',
        '<BEGIN>',
        ...rows,
        '<END>',
      ].join('\n'),
    ]),
    () => {},
  );
}
test('Odd capacities and shared bytes leave exactly the reported hole, even without an iOS volume', async () => {
  const phone = await snapshot(
    [
      '25000000000\t1798320000\t/var/mobile/Media/DCIM/a',
      '125000000000\t1798320000\t/var/mobile/Library/SMS/Attachments/a',
    ],
    2191340593,
  );
  const c = weave(phone);
  assert.equal(c.lists[c.free].length, Math.round((CELLS * phone.free) / phone.capacity));
  assert.equal(new Set(c.lists.flat()).size, CELLS);
  assert.equal(c.calendar.length, 1);
  assert.equal(c.calendar[0].month, 2026 * 12 + 11);
  assert.equal(c.stitches.length, c.calendar[0].stitches);
  for (const [k, p] of c.parts.entries()) assert.equal(c.lists[k].length, p.stitches);
  assert.equal(c.parts[c.finding].id, 'messages');
});
test('Many deposits keep their bytes and owners in at most 24 pieces, including the hem and unexplained wool', async () => {
  const phone = await snapshot(
    [
      '8100000000\t1798320000\t/System/foo',
      ...Array.from(
        { length: 90 },
        (_, i) => `1000000000\t1798320000\t/var/mobile/Library/Group${i}/item`,
      ),
    ],
    15000000000,
  );
  const c = weave(phone);
  assert.equal(c.parts.length, MAX_PARTS);
  const sheet = swatches(c, 14, 12, 3);
  assert.equal(sheet.stitches.length, (c.parts.length - 1) * 14 * 12);
  assert.equal(new Set(sheet.stitches.map((s) => s.cell)).size, sheet.stitches.length);
  assert.ok(sheet.stitches.every((s) => s.cell < CELLS));
  assert.equal(c.parts.flatMap((p) => p.members).length, phone.deposits.length);
  assert.equal(c.parts[c.owner[CELLS - 1]].id, 'ios');
  assert.equal(c.parts.find((p) => p.id === 'unexplained')?.bytes, phone.unexplained);
  assert.deepEqual(
    c.lists.map((l) => l.length),
    c.parts.map((p) => p.stitches),
  );
});
test('The same app wears the same wool whatever else is on the phone', () => {
  const wool = () => pattern({ id: 'applications:org.example.quill:cache', fate: 'pour' });
  const swatch = () => Array.from({ length: 100 }, (_, i) => wool().knit?.(i % 10, Math.floor(i / 10)));
  const before = swatch();
  pattern({ id: 'other', fate: 'keep' });
  assert.deepEqual(before, swatch());
  assert.ok(before.some(Boolean));
  assert.equal(wool().base, wool().base);
});

test('An empty phone and a full phone need no placeholder stitches', async () => {
  const empty = weave(await snapshot([], 126824997119));
  assert.equal(empty.stitches.length, 0);
  const cast = beforeOpening(empty);
  assert.equal(new Set(cast.stitches.map((s) => s.cell)).size, CELLS);
  assert.equal(new Set(cast.stitches.map((s) => s.timeCell)).size, CELLS);
  assert.equal(empty.lists[empty.free].length, CELLS);
  const full = weave(await snapshot(['126824997119\t1798320000\t/System/foo'], 0));
  assert.equal(full.stitches.length, CELLS);
  assert.equal(full.lists[full.free].length, 0);
});

test('Dates follow actual writes and skip the gap between them', async () => {
  const phone = await snapshot(
    [
      '1000000000\t1704067200\t/var/mobile/Media/DCIM/one',
      '3000000000\t1798320000\t/var/mobile/Media/DCIM/two',
    ],
    122824997119,
  );
  const c = weave(phone);
  assert.deepEqual(
    c.calendar.map((b) => b.month),
    [2026 * 12 + 11, 2024 * 12],
  );
  assert.equal(c.calendar[0].stitches, Math.round(c.stitches.length * 0.75));
  assert.equal(new Set(c.stitches.map((s) => s.timeCell)).size, c.stitches.length);
});

test('Tiny streaming fragments never inherit the update and erase steps of another knot', async () => {
  const phone = await snapshot(
    [
      '1200000\t1798320000\t/private/var/mobile/Media/AppleMusic/Streaming/file',
      '2300000\t1798320000\t/private/var/containers/Shared/SystemGroup/systemgroup.com.apple.lsd.iconscache/file',
    ],
    12e9,
  );
  const knots = weave(phone).parts.filter((p) => p.fate === 'stuck');
  assert.equal(knots.length, 2);
  const music = knots.find((p) => p.id === 'music-fragments');
  assert.deepEqual(
    music?.members.map((d) => d.remedy),
    [null],
  );
});

test('Canvas noise leaves the background transparent under the knitted number', () => {
  const phone = new Uint8ClampedArray([198, 120, 42, 255]);
  for (let r = -4; r <= 4; r++)
    for (let g = -4; g <= 4; g++)
      for (let b = -4; b <= 4; b++) {
        const background = new Uint8ClampedArray([198 + r, 120 + g, 42 + b, 255]);
        maskWool(background, phone);
        assert.equal(background[3], 0);
      }
  const wool = new Uint8ClampedArray([240, 58, 31, 255]);
  maskWool(wool, phone);
  assert.equal(wool[3], 255);
});
