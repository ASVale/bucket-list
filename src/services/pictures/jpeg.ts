/**
 * What a kept picture is allowed to say about itself: nothing. Encoding a
 * picture again already leaves its metadata behind; this goes through what came
 * out and drops every part of the file that is not needed to draw it, so that
 * where and when it was taken cannot get through whatever the encoder does.
 */

const SOI = 0xd8;
const EOI = 0xd9;
const SOS = 0xda;
const COMMENT = 0xfe;

const startsWith = (bytes: Uint8Array, at: number, text: string) =>
  [...text].every((letter, i) => bytes[at + i] === letter.charCodeAt(0));

/** Kept: how its colours are meant (JFIF, a colour profile, Adobe's note of the colour space). */
function describesColour(marker: number, bytes: Uint8Array, at: number): boolean {
  if (marker === 0xe0) return startsWith(bytes, at, 'JFIF\0');
  if (marker === 0xe2) return startsWith(bytes, at, 'ICC_PROFILE\0');
  if (marker === 0xee) return startsWith(bytes, at, 'Adobe');
  return false;
}

/** The end of the coded picture that starts here: the next marker that is not part of it. */
function endOfScan(bytes: Uint8Array, from: number): number {
  for (let at = from; at + 1 < bytes.length; at++) {
    if (bytes[at] !== 0xff) continue;
    const next = bytes[at + 1]!;
    if (next === 0x00 || next === 0xff || (next >= 0xd0 && next <= 0xd7)) continue;
    return at;
  }
  return bytes.length;
}

/**
 * The same JPEG with no EXIF, GPS, XMP, IPTC, maker's notes, thumbnail or
 * comment in it, and nothing after its end. Throws if it is not a JPEG.
 */
export function stripJpeg(bytes: Uint8Array): Uint8Array {
  if (bytes[0] !== 0xff || bytes[1] !== SOI) throw new Error('Not a JPEG');
  const kept: Uint8Array[] = [bytes.subarray(0, 2)];
  let at = 2;
  let drawn = false;
  while (at + 1 < bytes.length) {
    if (bytes[at] !== 0xff) throw new Error('Damaged JPEG');
    const marker = bytes[at + 1]!;
    if (marker === 0xff) {
      at += 1; // padding before a marker
      continue;
    }
    if (marker === EOI) break;
    const length = ((bytes[at + 2] ?? 0) << 8) | (bytes[at + 3] ?? 0);
    const end = at + 2 + length;
    if (length < 2 || end > bytes.length) throw new Error('Damaged JPEG');
    const tells = (marker >= 0xe0 && marker <= 0xef) || marker === COMMENT;
    if (!tells || describesColour(marker, bytes, at + 4)) kept.push(bytes.subarray(at, end));
    at = end;
    if (marker === SOS) {
      drawn = true;
      const over = endOfScan(bytes, at);
      kept.push(bytes.subarray(at, over));
      at = over;
    }
  }
  if (!drawn) throw new Error('Damaged JPEG');
  kept.push(new Uint8Array([0xff, EOI]));

  const out = new Uint8Array(kept.reduce((sum, part) => sum + part.length, 0));
  let to = 0;
  for (const part of kept) {
    out.set(part, to);
    to += part.length;
  }
  return out;
}
