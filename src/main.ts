import { analyze } from './analyze.ts';
import { finding } from './core/finding.ts';
import type { Sample } from './demo/sample.ts';

const input = document.querySelector('input');
const output = document.querySelector('pre');
const status = document.querySelector('p');
if (!input || !output || !status) throw new Error('Missing file reader controls.');
let busy = false;

async function show(source: Blob | Sample) {
  if (busy || !output || !status) return;
  busy = true;
  output.textContent = '';
  status.textContent = 'Reading…';
  for (const control of document.querySelectorAll('input,button')) control.setAttribute('disabled', '');
  try {
    const phone = await analyze(source, ({ rows }) => {
      status.textContent = `Read ${rows.toLocaleString()} entries…`;
    });
    status.textContent = `Read ${phone.fileCount.toLocaleString()} entries.`;
    const first = finding(phone);
    output.textContent = JSON.stringify(
      { finding: first && { id: first.deposit.id, reason: first.reason }, ...phone },
      null,
      2,
    );
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : 'Cannot read the snapshot.';
  } finally {
    busy = false;
    for (const control of document.querySelectorAll('input,button')) control.removeAttribute('disabled');
  }
}

input.onchange = () => {
  const file = input.files?.[0];
  if (file) show(file);
  input.value = '';
};
document.ondragover = (event) => event.preventDefault();
document.ondrop = (event) => {
  event.preventDefault();
  const file = event.dataTransfer?.files[0];
  if (file) show(file);
};
for (const which of ['newer', 'older'] as const) {
  document.getElementById(which)?.addEventListener('click', () => show(which));
}
