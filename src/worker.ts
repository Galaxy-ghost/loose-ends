import { type Cloth, weave } from './cloth/weave.ts';
import type { Phone } from './core/phone.ts';
import { type Progress, readSnapshot } from './core/read.ts';

export type ResponseMessage =
  | { type: 'progress'; progress: Progress }
  | { type: 'success'; phone: Phone; cloth: Cloth }
  | { type: 'error'; message: string };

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
    const message = error instanceof Error ? error.message : '';
    const incomplete =
      /incomplete|missing|ended early|decompress|invalid compressed|unexpected end/i.test(message);
    send({
      type: 'error',
      message: incomplete
        ? 'This file ended early or is missing part of the snapshot. Save a fresh copy from Files and try again.'
        : 'This file could not be read. Choose a complete FilesystemMeta .tgz, .tar, .zip or .fslisting file.',
    });
  }
};
