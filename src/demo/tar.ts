export function tar(files: Record<string, Uint8Array<ArrayBuffer> | Blob>) {
  const encoder = new TextEncoder();
  const parts: BlobPart[] = [];
  for (const [name, bytes] of Object.entries(files)) {
    const size = bytes instanceof Blob ? bytes.size : bytes.length;
    const header = new Uint8Array(512);
    const put = (offset: number, value: string) => header.set(encoder.encode(value), offset);
    put(0, `FilesystemMeta-demo.fsmeta/${name}`);
    put(100, '0000644\0' + '0000000\0' + '0000000\0');
    put(124, size.toString(8).padStart(11, '0'));
    put(136, '00000000000\0        0');
    put(257, 'ustar\0' + '00');
    const sum = header.reduce((a, b) => a + b, 0);
    put(148, `${sum.toString(8).padStart(6, '0')}\0 `);
    parts.push(header, bytes, new Uint8Array((512 - (size % 512)) % 512));
  }
  return new Blob([...parts, new Uint8Array(1024)], { type: 'application/x-tar' });
}
