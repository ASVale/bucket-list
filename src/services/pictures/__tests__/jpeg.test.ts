import { stripJpeg } from '../jpeg';
import { asText, SECRETS, tellingJpeg } from '../testing';

it('starts from a file that gives everything away', () => {
  for (const secret of SECRETS) expect(asText(tellingJpeg())).toContain(secret);
});

it('keeps the picture and its colours, and nothing about where it was taken', () => {
  const clean = stripJpeg(tellingJpeg());
  for (const secret of SECRETS) expect(asText(clean)).not.toContain(secret);
  expect(asText(clean)).toContain('JFIF');
  expect(asText(clean)).toContain('ICC_PROFILE');
  // The coded picture, to the byte, then the end.
  expect([...clean.slice(-9)]).toEqual([0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56, 0xff, 0xd9]);
  expect(stripJpeg(clean)).toEqual(clean);
});

it.each([
  ['nothing', []],
  ['a PNG', [0x89, 0x50, 0x4e, 0x47]],
  ['a JPEG with no picture in it', [0xff, 0xd8, 0xff, 0xd9]],
  ['one cut short', [...tellingJpeg().slice(0, 60)]],
  ['one with a length that lies', [0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff, 1, 2]],
])('refuses %s', (_name, bytes) => {
  expect(() => stripJpeg(new Uint8Array(bytes))).toThrow();
});
