import type { Phone } from './core/phone.ts';
import type { Progress } from './core/read.ts';
import type { ResponseMessage } from './worker.ts';

type Report = Extract<ResponseMessage, { type: 'success' }>;

export function reader() {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  return function analyze(source: Blob | Phone, onProgress: (progress: Progress) => void) {
    return new Promise<Report>((resolve, reject) => {
      worker.onerror = () =>
        reject(new Error('Could not start the snapshot reader. Reload this page and try again.'));
      worker.onmessageerror = () => reject(new Error('Could not receive the storage report.'));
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
    }).finally(() => {
      worker.onmessage = null;
      worker.onmessageerror = null;
      worker.onerror = null;
    });
  };
}
