import { ClipOp, type SkCanvas } from '@shopify/react-native-skia';

import type { Look } from '../look';
import { C, mix } from '../palette';
import { box, ink, path, soft, wash } from './brush';
import type { Faces } from './faces';
import { print } from './writing';

/**
 * The sticky label, as it came out of the packet: the same print on the spine,
 * on the face and on the sleeve, so that the three are plainly one tape.
 * Returns how much of it is left to write on.
 */
export function labelPaper(
  canvas: SkCanvas, look: Look, faces: Faces | null, w: number, h: number, seed: number, plain: boolean,
): { left: number; right: number; top: number; foot: number } {
  const big = h > 50;
  const r = big ? 3.2 : 1.9;
  // Cut by a machine and put on by hand: one corner has begun to lift.
  const lift = 1 + (seed % 3) * 0.5;
  const shape = path(`M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r - lift}Q${w - 0.3} ${h - lift * 0.4} ${w - r - lift} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`);
  canvas.save();
  canvas.translate(0.4, 0.9);
  canvas.drawPath(shape, soft('#000000', 0.55, 0.9));
  canvas.restore();
  canvas.save();
  canvas.clipPath(shape, ClipOp.Intersect, true);
  canvas.drawRect(box(0, 0, w, h), wash(0, 0, w, h, plain ? ['#D9D3C2', '#CFC8B6'] : ['#F8F2E2', C.label, '#EAE2CB']));
  const { accent } = look;
  const deep = mix(accent, '#101820', 0.42);
  const pale = mix(accent, '#F3EDDB', 0.55);
  const bar = big ? h * 0.115 : h * 0.13;
  const edge = { left: big ? 12 : 8, right: big ? 12 : 7, top: 0, foot: 0 };
  if (!plain) {
    if (look.label === 0) {
      // A band along the top and a thinner one along the foot.
      canvas.drawRect(box(0, 0, w, bar), ink(accent));
      canvas.drawRect(box(0, h - bar * 0.55, w, bar * 0.55), ink(deep));
      edge.top = bar;
      edge.foot = bar * 0.55;
    } else if (look.label === 1) {
      // A block at the head, with its corner cut on the slant.
      const block = big ? 26 : 15;
      canvas.drawPath(path(`M0 0H${block + h * 0.16}L${block} ${h}H0Z`), ink(accent));
      canvas.drawPath(path(`M${block + h * 0.16 + 2} 0h${big ? 4 : 2.2}L${block + (big ? 6 : 4.2)} ${h}h${big ? -4 : -2.2}Z`), ink(deep, 0.85));
      canvas.drawRect(box(block + 6, h - (big ? 1.4 : 0.9), w, big ? 1.4 : 0.9), ink(accent));
      edge.left = block + (big ? 15 : 10);
    } else if (look.label === 2) {
      // Three stripes that run off the end, light to dark.
      const each = bar * 0.5;
      [pale, accent, deep].forEach((colour, at) => canvas.drawRect(box(0, h - each * (3 - at) * 1.18, w, each), ink(colour)));
      edge.foot = each * 3.54;
    } else {
      // Ruled, with a keyline all round and a coloured corner.
      const inset = big ? 4 : 2.2;
      canvas.drawRect(box(inset, inset, w - inset * 2, h - inset * 2), ink(accent, 0.95, big ? 1.3 : 0.8));
      canvas.drawPath(path(`M${w} 0V${h * 0.62}L${w - h * 0.62} 0Z`), ink(accent));
      edge.left += inset;
      edge.right += inset + h * 0.2;
      edge.top = inset * 0.7;
      edge.foot = inset * 0.7;
    }
    if (faces) {
      const size = big ? 8.6 : 6.4;
      const cut = look.label === 3;
      print(canvas, faces.print, look.length, w - (big ? 10 : 6), cut ? h - (big ? 12 : 6.4) : h - edge.foot - (big ? 7 : 3.4), size, C.printed, { track: 0.5, align: 'right', alpha: 0.8 });
    }
  }
  // Thumbed along the foot, and lit from the top left.
  canvas.drawRect(box(0, 0, w, h), wash(0, 0, 0, h, ['#FFFFFF2E', '#FFFFFF00', '#3A2A1026'], [0, 0.3, 1]));
  canvas.restore();
  return edge;
}
