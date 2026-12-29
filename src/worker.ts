import type { Phone } from './core/phone.ts';
import { type Progress, readSnapshot } from './core/read.ts';
import { type Sample, sampleSnapshot } from './demo/sample.ts';

export type ResponseMessage =
  | { type: 'progress'; progress: Progress }
  | { type: 'success'; phone: Phone }
  | { type: 'error'; message: string };

function send(message: ResponseMessage) {
  postMessage(message);
}

self.onmessage = async ({ data }: MessageEvent<Blob | Sample>) => {
  try {
    const blob = typeof data === 'string' ? sampleSnapshot(data) : data;
    const phone = await readSnapshot(blob, (progress) => send({ type: 'progress', progress }));
    send({ type: 'success', phone });
  } catch (error) {
    send({
      type: 'error',
      message: error instanceof Error ? error.message : 'Could not read the snapshot.',
    });
  }
};
