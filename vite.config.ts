import { defineConfig } from 'vite';
import { readSnapshot } from './src/core/read.ts';
import { summarize } from './src/core/summary.ts';
import { sampleSnapshot } from './src/demo/sample.ts';

export default defineConfig({
  // GitHub Pages serves the site from a folder.
  base: './',
  // Combining font-stretch percentages into the font shorthand drops Instrument Sans in Chromium.
  build: {
    cssMinify: false,
    rolldownOptions: {
      output: {
        codeSplitting: { groups: [{ name: 'reader', test: /worker\.ts\?worker/ }] },
      },
    },
  },
  plugins: [
    {
      name: 'example-phone',
      transformIndexHtml: {
        order: 'post',
        handler(html, ctx) {
          if (ctx.bundle)
            return html.replace(
              '<head>',
              `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; worker-src 'self' blob:; manifest-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">`,
            );
        },
      },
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
