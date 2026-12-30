import { BlendMode, BlurStyle, ClipOp, Skia, TileMode, type SkCanvas } from '@shopify/react-native-skia';

import { C } from '../palette';
import { seededFrom } from '../seed';
import { wetRing } from './mats';
import { drawSheet, noise, paintOf, pathOf, type Sheet } from './sheet';

const colours = (list: string[]) => list.map((c) => Skia.Color(c));

function down(h: number, list: string[], at: number[]) {
  const paint = paintOf('#000000');
  paint.setShader(Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, { x: 0, y: h }, colours(list), at, TileMode.Clamp));
  return paint;
}

const blurred = (colour: string, alpha: number, sigma: number) => {
  const paint = paintOf(colour, alpha);
  paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true));
  return paint;
};

/** A slotted brass screw. */
function screw(canvas: SkCanvas, x: number, y: number, r: number, turn: number) {
  canvas.drawCircle(x + 0.3, y + 0.6, r + 0.5, paintOf('#4E390C', 0.75));
  const head = paintOf('#000000');
  head.setShader(
    Skia.Shader.MakeRadialGradient({ x: x - r * 0.4, y: y - r * 0.5 }, r * 1.7, colours(['#FFF0B8', '#C99F3E', '#8C6A20']), [0, 0.55, 1], TileMode.Clamp),
  );
  canvas.drawCircle(x, y, r, head);
  canvas.save();
  canvas.rotate(turn, x, y);
  canvas.drawLine(x - r * 0.72, y, x + r * 0.72, y, paintOf('#4E390C', 0.9, Math.max(0.8, r * 0.3)));
  canvas.restore();
}

export type BrassTone = 'polished' | 'tarnished';

/** An engraved brass plate, screwed on. Words go over it as text. */
export function brassSheet(width: number, height: number, tone: BrassTone, screws: boolean): Sheet {
  const w = Math.round(width);
  const h = Math.round(height);
  return drawSheet(
    `brass-${w}-${h}-${tone}-${screws}`,
    w,
    h,
    (canvas) => {
      const r = Math.min(5, h * 0.16);
      const plate = Skia.RRectXY(Skia.XYWHRect(0, 0, w, h), r, r);
      canvas.save();
      canvas.translate(1, 3);
      canvas.drawRRect(plate, blurred('#100500', 0.7, 2.4));
      canvas.restore();
      canvas.save();
      canvas.translate(0, 1.5);
      canvas.drawRRect(plate, paintOf(tone === 'polished' ? C.brassEdge : '#3D2C0E'));
      canvas.restore();
      canvas.drawRRect(
        plate,
        tone === 'polished'
          ? down(h, ['#FBE9AE', '#E7C873', '#CDA445', '#B8902F'], [0, 0.32, 0.72, 1])
          : down(h, ['#A18543', '#846A33', '#6C5526', '#5C4720'], [0, 0.35, 0.75, 1]),
      );
      canvas.save();
      canvas.clipRRect(plate, ClipOp.Intersect, true);
      noise(canvas, w, h, 0.012, 1.1, tone === 'polished' ? 0.5 : 0.75, { seed: w % 40 });
      noise(canvas, w, h, 0.05, 0.06, tone === 'polished' ? 0.3 : 0.6, { octaves: 2, seed: (h % 9) + 2 });
      // The reflection of a window somewhere behind you.
      const glare = paintOf('#000000');
      glare.setShader(
        Skia.Shader.MakeLinearGradient({ x: w * 0.12, y: 0 }, { x: w * 0.42, y: h }, colours(['rgba(255,255,255,0)', `rgba(255,255,255,${tone === 'polished' ? 0.34 : 0.1})`, 'rgba(255,255,255,0)']), [0.15, 0.5, 0.85], TileMode.Clamp),
      );
      canvas.drawRect(Skia.XYWHRect(0, 0, w, h), glare);
      canvas.restore();
      const inset = h > 40 ? 3.5 : 2.4;
      canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(inset, inset, w - inset * 2, h - inset * 2), r * 0.6, r * 0.6), paintOf('#FFF6D2', tone === 'polished' ? 0.6 : 0.2, 0.9));
      canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(inset - 0.9, inset - 0.9, w - inset * 2 + 1.8, h - inset * 2 + 1.8), r * 0.7, r * 0.7), paintOf('#6B4E12', 0.5, 0.7));
      if (screws) {
        const at = 9.5;
        screw(canvas, at, h / 2, 2.9, 24);
        screw(canvas, w - at, h / 2, 2.9, -38);
      }
    },
    { pad: 8, rank: 0, stand: { colour: tone === 'polished' ? '#D9B65C' : '#7D6430', radius: Math.min(5, h * 0.16) } },
  );
}

/** A terry bar towel, hemmed and striped, hanging over the near edge. */
export function towelSheet(width: number, height: number, split: number | null): Sheet {
  const w = Math.round(width);
  const h = Math.round(height);
  return drawSheet(
    `towel-${w}-${h}-${split}`,
    w,
    h,
    (canvas) => {
      const random = seededFrom('towel');
      // The top hem is not quite straight.
      const steps = 9;
      const top = Array.from({ length: steps + 1 }, (_, i) => ({ x: (w * i) / steps, y: random() * 2.4 }));
      const line = (lift: number) =>
        top.map(({ x, y }, i) => {
          const before = top[i - 1];
          return before
            ? `C${(before.x + x) / 2} ${before.y + lift} ${(before.x + x) / 2} ${y + lift} ${x} ${y + lift}`
            : `M${x} ${y + lift}`;
        }).join('');
      const shape = pathOf(`${line(0)}V${h + 10}H0Z`);
      canvas.save();
      canvas.translate(0, -2);
      // Only what shows above the hem: the rest of the towel lies on its own shadow.
      canvas.drawPath(pathOf(`${line(0)}V20H0Z`), blurred('#0D0400', 0.85, 6));
      canvas.restore();
      const weave = () => {
      canvas.drawRect(Skia.XYWHRect(0, 0, w, h), paintOf(C.towel));
      // Two woven stripes framing the lettering, as on a brewery bar towel.
      const stripes = split === null ? [[9, 3.4], [15, 1.4]] : [[9, 3.4], [15, 1.4], [split, 3], [split + 6, 1.4]];
      stripes.forEach(([y, tall]) => canvas.drawRect(Skia.XYWHRect(0, y, w, tall), paintOf(C.cream, 0.94)));
      // Loops: rows of tiny bumps, lit from above.
      const row = paintOf('#04140E', 0.2, 0.8);
      for (let y = 0; y < h; y += 2.1) canvas.drawLine(0, y, w, y, row);
      noise(canvas, w, h, 0.42, 0.5, 0.7, { octaves: 2, seed: 5 });
      noise(canvas, w, h, 0.95, 0.95, 0.55, { octaves: 2, seed: 8, mode: BlendMode.Overlay });
      // Lazy folds.
      noise(canvas, w, h, 0.007, 0.016, 0.85, { octaves: 2, seed: 21 });
      canvas.drawPath(pathOf(line(5)), paintOf('#04140E', 0.4, 0.9));
      canvas.drawPath(pathOf(line(1)), paintOf('#CFE6D6', 0.3, 1));
      canvas.drawRect(Skia.XYWHRect(0, 0, w, h), down(h, ['rgba(255,240,200,0.10)', 'rgba(0,0,0,0)', 'rgba(0,10,5,0.42)'], [0, 0.35, 1]));
      };
      // Only the hem has a shape to cut round, and cutting round a shape is slow.
      const hem = 4;
      canvas.save();
      canvas.clipRect(Skia.XYWHRect(-20, -20, w + 40, 20 + hem), ClipOp.Intersect, false);
      canvas.clipPath(shape, ClipOp.Intersect, true);
      weave();
      canvas.restore();
      canvas.save();
      canvas.clipRect(Skia.XYWHRect(0, hem, w, h - hem), ClipOp.Intersect, false);
      weave();
      canvas.restore();
    },
    { pad: 16, density: 1.5, rank: 0, stand: { colour: C.towel } },
  );
}

const disc = (c: number, r: number) => `M${c - r} ${c}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;

/** The bar bell from above: a black foot, a brass dome, the button on top. */
export function bellSheet(size: number, part: 'dome' | 'button'): Sheet {
  const s = Math.round(size);
  return drawSheet(
    `bell-${s}-${part}`,
    s,
    s,
    (canvas) => {
      const c = s / 2;
      const ball = (r: number, list: string[], at: number[], x = c - r * 0.35, y = c - r * 0.42) => {
        const paint = paintOf('#000000');
        paint.setShader(Skia.Shader.MakeRadialGradient({ x, y }, r * 1.55, colours(list), at, TileMode.Clamp));
        canvas.drawCircle(c, c, r, paint);
      };
      if (part === 'button') {
        const r = s * 0.115;
        canvas.drawCircle(c + 1, c + 2.4, r * 1.08, blurred('#3A2600', 0.75, 1.6));
        ball(r, ['#FFFDF0', '#EBCB74', '#9A701C', '#6E4D10'], [0, 0.35, 0.8, 1]);
        return;
      }
      canvas.drawCircle(c + s * 0.03, c + s * 0.07, s * 0.47, blurred('#020A06', 0.75, s * 0.045));
      ball(s * 0.48, ['#5B5048', '#241C17', '#0E0A08'], [0, 0.5, 1]);
      canvas.drawCircle(c, c, s * 0.465, paintOf('#C7B9A5', 0.4, 0.8));
      ball(s * 0.415, ['#FFF7D6', '#F0D07A', '#C2952F', '#7D5A17', '#5C400D'], [0, 0.26, 0.6, 0.88, 1]);
      // The room, bent round the dome.
      const box = (r: number) => Skia.XYWHRect(c - r, c - r, r * 2, r * 2);
      const arc = (r: number, from: number, sweep: number, colour: string, alpha: number, wide: number) => {
        const paint = paintOf(colour, alpha, wide);
        paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 0.8, true));
        canvas.drawPath(Skia.PathBuilder.Make().addArc(box(r), from, sweep).build(), paint);
      };
      arc(s * 0.33, 196, 74, '#FFFFFF', 0.85, s * 0.045);
      arc(s * 0.37, 20, 96, '#FFE9A8', 0.45, s * 0.02);
      arc(s * 0.255, 30, 130, '#6B4A0E', 0.35, s * 0.03);
      canvas.drawCircle(c, c, s * 0.405, paintOf('#4E390C', 0.6, 0.8));
    },
    {
      pad: 8,
      stand: {
        colour: '#E0BC62',
        shape: {
          w: s,
          h: s,
          parts: part === 'button' ? [{ d: disc(s / 2, s * 0.115) }] : [{ d: disc(s / 2, s * 0.48), colour: '#241C17' }, { d: disc(s / 2, s * 0.415), colour: '#D2A848' }],
        },
      },
    },
  );
}

const GLASS = 'M4 10C5 36 9 48 11 91Q31 100 51 91C53 48 57 36 58 10Z';
const BEER = 'M7 24C8 42 11 54 12.6 88Q31 96 49.4 88C51 54 54 42 55 24Z';
const HEAD = 'M4.4 9Q4 3 15 2.4Q31 -1 47 2.4Q58 3 57.6 9L55.6 25Q50 30 42 27.5Q31 31 21 27.6Q12 30 6.4 25Z';

/** A pint, seen from a bar stool. `full` false is the same glass, drained. */
export function pintSheet(height: number, full: boolean): Sheet {
  const h = Math.round(height);
  const w = Math.round(h * 0.62);
  return drawSheet(
    `pint-${h}-${full}`,
    w,
    h,
    (canvas) => {
      canvas.scale(w / 62, h / 100);
      canvas.save();
      canvas.translate(3, 2);
      canvas.drawOval(Skia.XYWHRect(8, 82, 58, 17), blurred('#050200', 0.6, 3.4));
      canvas.restore();
      const across = (list: string[], at: number[]) => {
        const paint = paintOf('#000000');
        paint.setShader(Skia.Shader.MakeLinearGradient({ x: 4, y: 0 }, { x: 58, y: 0 }, colours(list), at, TileMode.Clamp));
        return paint;
      };
      canvas.drawPath(pathOf(GLASS), paintOf('#E9F3EC', full ? 0.2 : 0.17));
      if (full) {
        canvas.drawPath(pathOf(BEER), across(['#C97A10', '#F2AC2C', '#F7C24A', '#E2921A', '#A85F08'], [0, 0.2, 0.42, 0.72, 1]));
        // Darker at the foot, glowing at the shoulder.
        canvas.save();
        canvas.clipPath(pathOf(BEER), ClipOp.Intersect, true);
        canvas.drawRect(Skia.XYWHRect(0, 20, 62, 80), down(96, ['rgba(255,226,130,0.35)', 'rgba(255,226,130,0)', 'rgba(110,50,0,0.38)'], [0.2, 0.5, 1]));
        const random = seededFrom('bubbles');
        for (let i = 0; i < 46; i++) {
          canvas.drawCircle(10 + random() * 42, 30 + random() * 60, 0.35 + random() * 0.7, paintOf('#FFF3C4', 0.35 + random() * 0.4));
        }
        canvas.restore();
        // The head: sits above the beer, creeps over the rim a little.
        canvas.drawPath(pathOf(HEAD), across(['#E8D9B4', '#FFF9EA', '#FFFDF4', '#F7EBCB', '#D9C595'], [0, 0.25, 0.5, 0.75, 1]));
        for (let i = 0; i < 40; i++) {
          canvas.drawCircle(8 + random() * 46, 9 + random() * 17, 0.4 + random() * 1, paintOf(random() > 0.5 ? '#CDB98A' : '#FFFFFF', 0.55));
        }
        canvas.drawOval(Skia.XYWHRect(6.5, 2.6, 49, 10), paintOf('#FFFFFF', 0.55));
      } else {
        // The last half inch, and the lacing left down the glass.
        canvas.drawPath(pathOf('M12 82Q31 88 50 82L49.4 88Q31 96 12.6 88Z'), across(['#B96F0C', '#F2AC2C', '#B96F0C'], [0, 0.45, 1]));
        const lace = paintOf('#FFF8E4', 0.55, 2);
        [30, 44, 57, 69].forEach((y, i) => canvas.drawPath(pathOf(`M${8 + i * 1.1} ${y}q7 ${4 - i} 14 1t13 2t12 -1t${8 - i * 1.6} 0`), lace));
      }
      // Glass: rim, thick foot, reflections.
      canvas.drawPath(pathOf(GLASS), paintOf('#FFFFFF', 0.5, 1.2));
      canvas.drawOval(Skia.XYWHRect(4, 4.6, 54, 11), paintOf('#FFFFFF', full ? 0.45 : 0.75, 1.3));
      canvas.drawPath(pathOf('M12 91Q31 99 50 91'), paintOf('#FFFFFF', 0.55, 2.2));
      const shine = blurred('#FFFFFF', 0.62, 0.7);
      canvas.drawPath(pathOf('M11.5 30C12.5 48 15 58 16.4 82L19.6 83C18 58 16.5 48 15.8 30Z'), shine);
      canvas.drawPath(pathOf('M50.5 32C49.6 48 48 56 47.4 72L48.8 72C49.8 56 51.4 48 52 32Z'), blurred('#FFFFFF', 0.4, 0.5));
    },
    {
      pad: 6,
      stand: {
        colour: 'rgba(233,243,236,0.25)',
        shape: { w: 62, h: 100, parts: full ? [{ d: GLASS }, { d: BEER, colour: '#E9A126' }, { d: HEAD, colour: '#FBF1D8' }] : [{ d: GLASS }] },
      },
    },
  );
}

/** Loose ring stains for the bare wood between the mats. */
export function stainSheet(size: number, variant: number): Sheet {
  const s = Math.round(size);
  return drawSheet(
    `stain-${s}-${variant}`,
    s,
    s,
    (canvas) => {
      wetRing(canvas, s / 2, s / 2, s * 0.42, 0.5, `stain${variant}`);
      const sheen = paintOf('#FFE0A8', 0.1, s * 0.012);
      canvas.drawCircle(s / 2 - 0.8, s / 2 - 1.2, s * 0.455, sheen);
    },
    { pad: 6, density: 1.5, rank: 3 },
  );
}
