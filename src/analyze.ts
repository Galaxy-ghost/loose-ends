import type { Phone } from './core/phone.ts';
import type { Progress } from './core/read.ts';
import type { Sample } from './demo/sample.ts';
import type { ResponseMessage } from './worker.ts';

export function analyze(file: Blob | Sample, onProgress: (progress: Progress) => void): Promise<Phone> {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  return new Promise<Phone>((resolve, reject) => {
    worker.onerror = (event) =>
      reject(new Error(event.message || 'Could not start the snapshot reader.'));
    worker.onmessageerror = () => reject(new Error('Could not receive the storage report.'));
    worker.onmessage = ({ data }: MessageEvent<ResponseMessage>) => {
      if (data.type === 'success') resolve(data.phone);
      else if (data.type === 'error') reject(new Error(data.message));
      else onProgress(data.progress);
    };
    worker.postMessage(file);
  }).finally(() => worker.terminate());
}
