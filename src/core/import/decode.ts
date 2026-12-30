/** Bytes to text: UTF-8, UTF-16 or, failing those, Windows-1252. */
import { strFromU8 } from 'fflate';

/** What the bytes 0x80 to 0x9F stand for in Windows-1252. */
const WINDOWS_1252 =
  '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';

/** True when the bytes are well-formed UTF-8. */
export function isUtf8(bytes: Uint8Array): boolean {
  for (let at = 0; at < bytes.length; at++) {
    const byte = bytes[at];
    if (byte < 0x80) continue;
    const more = byte >= 0xc2 && byte <= 0xdf ? 1 : byte >= 0xe0 && byte <= 0xef ? 2 : byte >= 0xf0 && byte <= 0xf4 ? 3 : 0;
    if (more === 0 || at + more >= bytes.length) return false;
    for (let k = 1; k <= more; k++) if ((bytes[at + k] & 0xc0) !== 0x80) return false;
    // Longer than it need be, or half of a character.
    const second = bytes[at + 1];
    if ((byte === 0xe0 && second < 0xa0) || (byte === 0xed && second > 0x9f)) return false;
    if ((byte === 0xf0 && second < 0x90) || (byte === 0xf4 && second > 0x8f)) return false;
    at += more;
  }
  return true;
}

/** One character a byte or two, joined in runs short enough to pass as arguments. */
function join(length: number, codeAt: (index: number) => number): string {
  const RUN = 8192;
  const runs: string[] = [];
  for (let from = 0; from < length; from += RUN) {
    const codes: number[] = [];
    for (let at = from; at < Math.min(length, from + RUN); at++) codes.push(codeAt(at));
    runs.push(String.fromCharCode(...codes));
  }
  return runs.join('');
}

function fromUtf16(bytes: Uint8Array, littleEndian: boolean): string {
  const [low, high] = littleEndian ? [0, 1] : [1, 0];
  return join(bytes.length >> 1, (at) => bytes[at * 2 + low] | (bytes[at * 2 + high] << 8));
}

export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return fromUtf16(bytes.subarray(2), true);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return fromUtf16(bytes.subarray(2), false);
  const body = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? bytes.subarray(3) : bytes;
  if (isUtf8(body)) return strFromU8(body);
  return join(body.length, (at) => {
    const byte = body[at];
    return byte >= 0x80 && byte <= 0x9f ? WINDOWS_1252.charCodeAt(byte - 0x80) : byte;
  });
}
