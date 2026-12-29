import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CELLS } from '../src/cloth/pieces.ts';
import { Reading } from '../src/ui/reading.ts';

test('The needles wait for the file and the worker, even when the animation is skipped', () => {
  const r = new Reading();
  r.share = 0.25;
  for (let i = 0; i < 150; i++) r.step(1 / 60, false);
  assert.equal(r.on, CELLS / 4);
  r.skip = true;
  r.share = 1;
  r.step(0.01, false);
  assert.equal(r.stage, 'on');
  r.ready = true;
  r.step(0.01, false);
  r.step(0.01, false);
  assert.equal(r.stage, 'done');
  assert.equal(r.open, 1);
});
test('Fast files finish in about four seconds. Stop restores the old cloth.', () => {
  for (const failed of [false, true]) {
    const r = new Reading();
    r.ready = true;
    r.share = 1;
    const phases = new Set<string>();
    for (let i = 0; i < 270 && r.stage !== 'done'; i++) {
      phases.add(r.stage);
      if (failed && i === 80) r.failed = true;
      r.step(1 / 60, false);
      if (!failed && i < 225) assert.notEqual(r.stage, 'done');
    }
    assert.deepEqual([...phases], failed ? ['off', 'on', 'fall', 'back'] : ['off', 'on', 'dye']);
    assert.equal(r.stage, 'done');
    assert.equal(r.on, CELLS);
  }
});
