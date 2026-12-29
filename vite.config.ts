import { defineConfig } from 'vite';
import { readSnapshot } from './src/core/read.ts';
import { summarize } from './src/core/summary.ts';
import { sampleSnapshot } from './src/demo/sample.ts';

export default defineConfig({
  plugins: [
    {
      name: 'example-phone',
      resolveId(id) {
        if (id === 'virtual:example') return '\0example';
      },
      async load(id) {
        if (id !== '\0example') return;
        const read = (which: 'older' | 'newer') => readSnapshot(sampleSnapshot(which), () => {});
        const older = summarize(await read('older'));
        const phone = await read('newer');
        return `export default JSON.parse(${JSON.stringify(JSON.stringify({ older, phone }))})`;
      },
    },
  ],
});
