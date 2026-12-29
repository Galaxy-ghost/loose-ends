import { type Cloth, weave } from './cloth/weave.ts';
import { SnapshotError } from './core/input.ts';
import type { Phone } from './core/phone.ts';
import { type Progress, readSnapshot } from './core/read.ts';

export type ResponseMessage =
  | { type: 'progress'; progress: Progress }
  | { type: 'success'; phone: Phone; cloth: Cloth }
  | { type: 'error'; message: SnapshotError['code'] };

function send(message: ResponseMessage) {
  postMessage(message);
}

self.onmessage = async ({ data }: MessageEvent<Blob | Phone>) => {
  try {
    const phone =
      data instanceof Blob
        ? await readSnapshot(data, (progress) => send({ type: 'progress', progress }))
        : data;
    send({ type: 'success', phone, cloth: weave(phone) });
  } catch (error) {
    send({ type: 'error', message: error instanceof SnapshotError ? error.code : 'reader' });
  }
};
