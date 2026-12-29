import { clean, SnapshotError, timestamp } from './input.ts';

export type AddEntry = (path: string, bytes: number, writtenAt: number, purgeable: boolean) => void;

async function readLines(chunks: AsyncIterable<Uint8Array>, visit: (line: string) => void) {
  const decoder = new TextDecoder();
  let tail = '';
  for await (const chunk of chunks) {
    const text = tail + decoder.decode(chunk, { stream: true });
    let start = 0;
    for (let end = text.indexOf('\n'); end >= 0; end = text.indexOf('\n', start)) {
      if (end - start > 65536) throw new SnapshotError('version');
      visit(text.slice(start, text[end - 1] === '\r' ? end - 1 : end));
      start = end + 1;
    }
    tail = text.slice(start);
    if (tail.length > 65536) throw new SnapshotError('version');
  }
  if (tail) visit((tail + decoder.decode()).trimEnd());
}

export async function readListing(
  name: string,
  chunks: AsyncIterable<Uint8Array>,
  add: AddEntry,
  progress: (rows: number) => void,
) {
  let capacity = NaN,
    used = NaN,
    free = NaN;
  let columns: string[] = [];
  let rows = 0,
    skipped = 0,
    bytes = 0;
  let path = -1,
    size = -1,
    time = -1,
    flags = -1;
  let started = false,
    ended = false;
  function visit(line: string) {
    if (!started) {
      if (line.startsWith('Total:')) capacity = Number(line.slice(6).trim());
      else if (line.startsWith('Used:')) used = Number(line.slice(5).trim());
      else if (line.startsWith('Free:')) free = Number(line.slice(5).trim());
      else if (line === '<BEGIN>') {
        path = columns.indexOf('Path');
        size = columns.indexOf('Size-On-Disk');
        time = columns.indexOf('mtime');
        flags = columns.indexOf('FS-Purgeable-Flags');
        if (path < 0 || size < 0 || time < 0) throw new SnapshotError('version');
        started = true;
      } else if (line.split('\t').includes('Path')) columns = line.split('\t');
      return;
    }
    if (line === '<END>') {
      ended = true;
      return;
    }
    if (!line) return;
    const fields = line.split('\t');
    const disk = Number(fields[size]);
    const writtenAt = Number(fields[time]);
    const filePath = clean(
      fields.length > columns.length && path === columns.length - 1
        ? fields.slice(path).join('\t')
        : (fields[path] ?? ''),
    );
    if (
      ended ||
      !filePath ||
      !fields[size]?.trim() ||
      !fields[time]?.trim() ||
      !Number.isSafeInteger(disk) ||
      disk < 0 ||
      !Number.isFinite(writtenAt)
    ) {
      skipped++;
      return;
    }
    add(filePath, disk, timestamp(writtenAt), Number(fields[flags]) > 0);
    bytes += disk;
    rows++;
    if (rows % 8192 === 0) progress(rows);
  }
  try {
    await readLines(chunks, visit);
  } finally {
    progress(rows);
  }
  if (!started && !columns.length && Number.isNaN(capacity)) throw new SnapshotError('wrong');
  if (!ended) throw new SnapshotError('broken');
  return { name, rows, skipped, bytes, capacity, used, free };
}
