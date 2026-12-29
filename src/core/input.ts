// Each new group can retain eight file paths and a monthly history.
export const MAX_GROUPS = 4096;

// Zero is the undated band. Some exports use the Unix epoch for missing dates.
export function timestamp(seconds: number) {
  return new Date(seconds * 1000).getUTCFullYear() > 1970 ? seconds : 0;
}

export class SnapshotError extends Error {
  readonly code: 'wrong' | 'broken' | 'several' | 'version' | 'reader';

  constructor(code: SnapshotError['code']) {
    super(code);
    this.code = code;
  }
}

export function clean(text: string) {
  return text.replace(/[\p{Cc}\p{Bidi_Control}]/gu, '');
}
