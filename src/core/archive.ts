import { BlobReader, type FileEntry, ZipReader } from '@zip.js/zip.js/index-native.js';
import { clean, SnapshotError } from './input.ts';

const blockSize = 512;
const decoder = new TextDecoder();

async function nextChunk(reader: ReadableStreamDefaultReader<Uint8Array<ArrayBuffer>>) {
  try {
    return await reader.read();
  } catch {
    throw new SnapshotError('broken');
  }
}

class Input {
  started = false;
  private reader: ReadableStreamDefaultReader<Uint8Array<ArrayBuffer>>;
  private buffer: Uint8Array<ArrayBuffer> = new Uint8Array();

  constructor(stream: ReadableStream<Uint8Array<ArrayBuffer>>) {
    this.reader = stream.getReader();
  }

  async *chunks(size: number) {
    while (size > 0) {
      if (!this.buffer.length) {
        const { value, done } = await nextChunk(this.reader);
        if (done) throw new SnapshotError(this.started ? 'broken' : 'wrong');
        this.buffer = value;
      }
      const part = this.buffer.subarray(0, size);
      this.buffer = this.buffer.subarray(part.length);
      size -= part.length;
      yield part;
    }
  }

  async bytes(size: number) {
    const bytes = new Uint8Array(size);
    let offset = 0;
    for await (const part of this.chunks(size)) {
      bytes.set(part, offset);
      offset += part.length;
    }
    return bytes;
  }

  // Put the signature back without teeing the entire stream into an unread branch.
  async unwrap() {
    const prefix = await this.bytes(2);
    if (prefix[0] !== 31 || prefix[1] !== 139) {
      const start = new Uint8Array(this.buffer.length + 2);
      start.set(prefix);
      start.set(this.buffer, 2);
      this.buffer = start;
      return false;
    }
    if (typeof DecompressionStream === 'undefined') throw new SnapshotError('reader');
    const reader = this.reader;
    const rest = this.buffer;
    this.buffer = new Uint8Array();
    const gzip = new ReadableStream<Uint8Array<ArrayBuffer>>({
      start(controller) {
        controller.enqueue(prefix);
        if (rest.length) controller.enqueue(rest);
      },
      async pull(controller) {
        const { value, done } = await reader.read();
        if (done) controller.close();
        else controller.enqueue(value);
      },
      cancel: () => reader.cancel(),
    });
    this.reader = gzip.pipeThrough(new DecompressionStream('gzip')).getReader();
    return true;
  }

  async end() {
    // Consume tar padding so a corrupt gzip footer cannot pass as a complete snapshot.
    while (!(await nextChunk(this.reader)).done) {}
  }

  cancel() {
    return this.reader.cancel().catch(() => {});
  }
}

function field(header: Uint8Array, start: number, length: number) {
  return decoder
    .decode(header.subarray(start, start + length))
    .split('\0', 1)[0]
    .trim();
}

type Count = (bytes: number) => void;
function counted(blob: Blob, count: Count) {
  let bytes = 0;
  return blob.stream().pipeThrough(
    new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform(chunk, controller) {
        bytes += chunk.length;
        count(bytes);
        controller.enqueue(chunk);
      },
    }),
  );
}

async function* tarEntries(stream: ReadableStream<Uint8Array<ArrayBuffer>>) {
  const input = new Input(stream);
  try {
    if (await input.unwrap()) await input.unwrap();
    while (true) {
      const header = await input.bytes(blockSize);
      if (header.every((byte) => byte === 0)) {
        await input.end();
        return;
      }
      const checksum = Number.parseInt(field(header, 148, 8), 8);
      header.fill(32, 148, 156);
      if (checksum !== header.reduce((a, b) => a + b, 0))
        throw new SnapshotError(input.started ? 'broken' : 'wrong');
      input.started = true;
      const size = Number.parseInt(field(header, 124, 12), 8);
      if (!Number.isSafeInteger(size) || size < 0) throw new SnapshotError('broken');
      const name = clean(field(header, 0, 100).split('/').pop() ?? '');
      const chunks = input.chunks(size);
      if (!name.startsWith('._') && (header[156] === 48 || header[156] === 0))
        yield { name, size, chunks };
      for await (const _ of chunks) {
        /* skip unrelated members */
      }
      await input.bytes((blockSize - (size % blockSize)) % blockSize);
    }
  } finally {
    await input.cancel();
  }
}

async function* streamChunks(stream: ReadableStream<Uint8Array<ArrayBuffer>>) {
  const reader = stream.getReader();
  try {
    while (true) {
      const { value, done } = await nextChunk(reader);
      if (done) return;
      yield value;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

function unzip(entry: FileEntry) {
  if (entry.encrypted) throw new SnapshotError('version');
  const { readable, writable } = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>();
  // Only signal EOF after zip.js checks the entry's CRC.
  entry
    .getData(writable, { preventClose: true })
    .then(
      () => writable.close(),
      (error) => writable.abort(error),
    )
    .catch(() => {});
  return readable;
}

// ZIP seeks backwards to its directory. Count the union of ranges read, excluding rereads.
async function* zipEntries(blob: Blob, count: Count) {
  if (typeof DecompressionStream === 'undefined') throw new SnapshotError('reader');
  class CountingReader extends BlobReader {
    ranges: { start: number; end: number }[] = [];
    async readUint8Array(offset: number, length: number) {
      const data = await super.readUint8Array(offset, length);
      let start = offset,
        end = start + data.byteLength;
      this.ranges = this.ranges.filter((r) => {
        if (r.end < start || r.start > end) return true;
        start = Math.min(start, r.start);
        end = Math.max(end, r.end);
        return false;
      });
      this.ranges.push({ start, end });
      count(this.ranges.reduce((n, r) => n + r.end - r.start, 0));
      return data;
    }
  }
  const zip = new ZipReader(new CountingReader(blob), { useWebWorkers: false, checkSignature: true });
  try {
    let nested = false;
    for await (const entry of zip.getEntriesGenerator()) {
      const name = clean(entry.filename.split('/').pop() ?? '');
      if (entry.directory || name.startsWith('._')) continue;
      if (name.endsWith('.fsmeta.tgz')) {
        if (nested) throw new SnapshotError('several');
        nested = true;
        yield* tarEntries(unzip(entry));
      } else if (name === 'metadata.plist' || name.endsWith('.fslisting')) {
        yield { name, size: entry.uncompressedSize, chunks: streamChunks(unzip(entry)) };
      }
    }
  } catch (error) {
    if (error instanceof SnapshotError) throw error;
    throw new SnapshotError('broken');
  } finally {
    await zip.close();
  }
}

export async function* archive(blob: Blob, count: Count) {
  const prefix = decoder.decode(await blob.slice(0, 32).arrayBuffer());
  const listing = blob instanceof File && blob.name.endsWith('.fslisting') ? clean(blob.name) : null;
  if (prefix.startsWith('PK\x03\x04')) yield* zipEntries(blob, count);
  else if (listing || prefix.startsWith('Version:')) {
    yield {
      name: listing ?? 'device.fslisting',
      size: blob.size,
      chunks: streamChunks(counted(blob, count)),
    };
  } else yield* tarEntries(counted(blob, count));
}
