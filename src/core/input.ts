// Zero is the undated band. Some exports use the Unix epoch for missing dates.
export function timestamp(seconds: number) {
  return new Date(seconds * 1000).getUTCFullYear() > 1970 ? seconds : 0;
}
