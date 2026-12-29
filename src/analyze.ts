import type { Phone } from './core/phone.ts';
import type { Progress } from './core/read.ts';
import type { ResponseMessage } from './worker.ts';
import SnapshotWorker from './worker.ts?worker&inline';

export type Report = Extract<ResponseMessage, { type: 'success' }>;

// The worker ships in the page bundle so Stop can terminate it even when the next read is offline.
export function analyze(source: Blob | Phone, onProgress: (p: Progress) => void, signal: AbortSignal) {
  const worker = new SnapshotWorker();
  const stop = () => worker.terminate();
  return new Promise<Report>((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    worker.onerror = () => reject(new Error('reader'));
    worker.onmessageerror = () => reject(new Error('reader'));
    worker.onmessage = ({ data }: MessageEvent<ResponseMessage>) => {
      switch (data.type) {
        case 'progress':
          onProgress(data.progress);
          break;
        case 'error':
          reject(new Error(data.message));
          break;
        case 'success':
          resolve(data);
          break;
      }
    };
    worker.postMessage(source);
  }).finally(stop);
}
