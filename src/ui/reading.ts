import { CELLS } from '../cloth/pieces.ts';

export type Phase = 'off' | 'on' | 'fall' | 'back' | 'dye' | 'done';

// Reading all input bytes does not mean that validation and weaving have finished.
export class Reading {
  stage: Phase = 'off';
  t = 0;
  share = 0;
  entries = 0;
  on = CELLS;
  dye = 0;
  open = 0;
  ready = false;
  skip = false;
  failed = false;

  private enter(phase: Phase) {
    this.stage = phase;
    this.t = 0;
  }

  step(dt: number, still: boolean) {
    this.t += dt;
    const instant = still || this.skip;
    switch (this.stage) {
      case 'off': {
        const k = Math.min(1, this.t / 0.85);
        this.on = CELLS * (1 - k ** 3);
        if (k === 1 || instant || this.failed) {
          this.on = 0;
          this.enter(this.failed ? 'back' : 'on');
        }
        break;
      }
      case 'on': {
        this.on = Math.min(this.share * CELLS, instant ? CELLS : this.on + (CELLS * dt) / 0.9);
        if (this.failed) this.enter('fall');
        else if (this.ready && this.on >= CELLS) this.enter('dye');
        break;
      }
      case 'fall':
        this.on *= Math.exp(-dt * 7);
        if (this.on < 30 || instant) {
          this.on = 0;
          this.enter('back');
        }
        break;
      case 'back':
        this.on = Math.min(CELLS, this.on + (CELLS * dt) / 0.8);
        if (this.on >= CELLS || instant) this.enter('done');
        break;
      case 'dye': {
        const k = instant ? 1 : Math.min(1, this.t / 2.1);
        this.dye = 1 - (1 - k) ** 1.6;
        const o = instant ? 1 : Math.max(0, Math.min(1, (this.t - 2.1 * 0.62) / 0.75));
        this.open = o * o * (3 - 2 * o);
        if (k === 1) this.enter('done');
        break;
      }
    }
  }
}
