/** For tests only: a JPEG made by hand that says a good deal about where it was taken. */
const bytesOf = (text: string) => [...text].map((letter) => letter.charCodeAt(0));
const segment = (marker: number, body: number[]) => [0xff, marker, ((body.length + 2) >> 8) & 255, (body.length + 2) & 255, ...body];

/** 51°30'26"N 0°7'39"W, as a phone writes it: an EXIF block with a GPS directory. */
function exif(): number[] {
  const u16 = (n: number) => [n & 255, n >> 8];
  const u32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255];
  const field = (tag: number, type: number, count: number, value: number[]) => [...u16(tag), ...u16(type), ...u32(count), ...value];
  const ratios = (parts: number[]) => parts.flatMap((n) => [...u32(n), ...u32(1)]);
  // Offsets are from the start of "II*\0". One entry, then the GPS directory at 26.
  const gps = 26;
  const data = gps + 2 + 4 * 12 + 4;
  return [
    ...bytesOf('Exif\0\0'), ...bytesOf('II'), 0x2a, 0, ...u32(8),
    ...u16(1), ...field(0x8825, 4, 1, u32(gps)), ...u32(0),
    ...u16(4),
    ...field(1, 2, 2, [...bytesOf('N\0'), 0, 0]), ...field(2, 5, 3, u32(data)),
    ...field(3, 2, 2, [...bytesOf('W\0'), 0, 0]), ...field(4, 5, 3, u32(data + 24)),
    ...u32(0),
    ...ratios([51, 30, 26]), ...ratios([0, 7, 39]),
    ...bytesOf('GPS-HOME-ADDRESS'),
  ];
}

/** Every secret in the file, to look for afterwards. */
export const SECRETS = ['Exif', 'GPS-HOME-ADDRESS', 'http://ns.adobe.com/xap', 'geo:51.5', 'Photoshop 3.0', 'taken at home', 'hidden after the end', 'MPF'];

export function tellingJpeg(): Uint8Array {
  return new Uint8Array([
    0xff, 0xd8,
    ...segment(0xe0, [...bytesOf('JFIF\0'), 1, 1, 0, 0, 1, 0, 1, 0, 0]),
    ...segment(0xe1, exif()),
    ...segment(0xe1, bytesOf('http://ns.adobe.com/xap/1.0/\0<x>geo:51.5,-0.12</x>')),
    ...segment(0xe2, bytesOf('ICC_PROFILE\0\x01\x01colours')),
    ...segment(0xe2, bytesOf('MPF\0another picture')),
    ...segment(0xed, bytesOf('Photoshop 3.0\0 city: London')),
    ...segment(0xfe, bytesOf('taken at home')),
    ...segment(0xdb, [0, ...Array.from({ length: 64 }, () => 1)]),
    ...segment(0xc0, [8, 0, 8, 0, 8, 1, 1, 0x11, 0]),
    ...segment(0xda, [1, 1, 0, 0, 63, 0]),
    // The coded picture: an escaped 0xff and a restart marker are part of it.
    0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56,
    0xff, 0xd9,
    ...bytesOf('hidden after the end Exif'),
  ]);
}

export const asText = (bytes: Uint8Array) => [...bytes].map((byte) => String.fromCharCode(byte)).join('');
