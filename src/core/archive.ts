const blockSize = 512;
const wrongFile = 'Choose a FilesystemMeta .fsmeta.tgz or its unpacked .tar archive.';
const decoder = new TextDecoder();

class Input {
  private reader: ReadableStreamDefaultReader<Uint8Array<ArrayBuffer>>;
  private buffer: Uint8Array<ArrayBuffer> = new Uint8Array();

  constructor(stream: ReadableStream<Uint8Array<ArrayBuffer>>) {
    this.reader = stream.getReader();
  }

  async *chunks(size: number) {
    while (size > 0) {
      if (!this.buffer.length) {
        const { value, done } = await this.reader.read();
        if (done) throw new Error('The archive ended early. Export the snapshot again.');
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
    while (!(await this.reader.read()).done) {}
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

export async function* archive(blob: Blob) {
  if (blob.size < 2) throw new Error(wrongFile);
  const input = new Input(blob.stream());
  try {
    if (await input.unwrap()) await input.unwrap();
    else if (blob.size < blockSize) throw new Error(wrongFile);
    while (true) {
      const header = await input.bytes(blockSize);
      if (header.every((byte) => byte === 0)) {
        await input.end();
        return;
      }
      const checksum = Number.parseInt(field(header, 148, 8), 8);
      header.fill(32, 148, 156);
      if (checksum !== header.reduce((a, b) => a + b, 0)) throw new Error(wrongFile);
      const size = Number.parseInt(field(header, 124, 12), 8);
      if (!Number.isSafeInteger(size) || size < 0) throw new Error('Invalid tar entry size.');
      const name = field(header, 0, 100).split('/').pop() ?? '';
      const chunks = input.chunks(size);
      if (header[156] === 48 || header[156] === 0) yield { name, size, chunks };
      for await (const _ of chunks) {
        /* skip unrelated members */
      }
      await input.bytes((blockSize - (size % blockSize)) % blockSize);
    }
  } finally {
    await input.cancel();
  }
}
