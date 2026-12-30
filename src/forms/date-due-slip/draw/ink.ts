import { BlendMode, ClipOp, ColorChannel, Skia, TileMode, type SkTypeface } from '@shopify/react-native-skia';

import { densityOf, grainShader } from '../../shared/noiseTile';
import { colour, INKS } from '../palette';
import { seedOf, wobble } from '../slip';
import { drawSheet, paintOf, specks, type Sheet } from './sheet';

/** Courier Prime's advance and capital height, in ems. */
const ADVANCE = 0.6;
const CAPS = 0.58;

interface Impression {
  text: string;
  size: number;
  ink: string;
  seed: number;
  /** 0 is a dry pad, 1 a good firm stamp, 2 leant on: darker, and spread. */
  weight?: 0 | 1 | 2;
  /** The frame round a word stamp, in points; 0 for none. */
  frame?: number;
  /** What the neighbouring faces of the date bands left behind. */
  bands?: boolean;
}

/**
 * What a rubber stamp leaves: letters with soft broken edges, ink thinner at
 * the side that was not pressed as hard, pinholes where none reached, and a
 * faint second image from the bounce.
 */
export function impression(typeface: SkTypeface, key: string, spec: Impression): Sheet {
  const { text, size, ink, seed, weight = 1, frame = 0, bands = false } = spec;
  const inset = frame ? size * 0.42 + frame : 0;
  const w = text.length * size * ADVANCE + inset * 2;
  const h = size * CAPS + inset * 2 + (frame ? 0 : 2);
  const pad = Math.ceil(size * 0.62);
  // The words themselves are set in type until the ink has been mixed: see `Impression.tsx`.
  const box = `M${frame / 2} ${frame / 2}H${w - frame / 2}V${h - frame / 2}H${frame / 2}Z`;
  return drawSheet(
    `ink-${key}-${size.toFixed(1)}-${weight}`,
    w,
    h,
    (canvas) => {
      const font = Skia.Font(typeface, size);
      font.setSubpixel(true);
      const baseline = inset + size * CAPS + (frame ? 0 : 1);
      const swell = [0, 0.3, 0.9][weight];
      const rough = Skia.ImageFilter.MakeDisplacementMap(
        ColorChannel.R,
        ColorChannel.G,
        weight === 2 ? 1.9 : 1.4,
        Skia.ImageFilter.MakeShader(grainShader({ freqX: 0.42, freqY: 0.42, octaves: 2, seed: seed % 97, coloured: true }, densityOf(canvas))),
      );
      const strike = (alpha: number, thick: number) => {
        const layer = Skia.Paint();
        layer.setImageFilter(rough);
        layer.setAlphaf(alpha);
        canvas.saveLayer(layer);
        canvas.drawText(text, inset, baseline, paintOf(ink), font);
        if (thick > 0) canvas.drawText(text, inset, baseline, paintOf(ink, 1, thick), font);
        if (frame) {
          const box = Skia.XYWHRect(frame / 2, frame / 2, w - frame, h - frame);
          canvas.drawRRect(Skia.RRectXY(box, frame * 1.6, frame * 1.6), paintOf(ink, 1, frame));
        }
        canvas.restore();
      };

      // The bounce: the same image a hair away, almost dry.
      canvas.save();
      canvas.translate(1.4 + (seed % 5) * 0.25, seed % 2 ? -2.1 : 2.2);
      strike(weight === 2 ? 0.2 : 0.13, 0);
      canvas.restore();

      canvas.saveLayer();
      strike([0.72, 0.97, 1][weight], swell);
      if (bands) {
        // Slivers of the numbers above and below on the rubber bands.
        const sliver = (dy: number, top: number) => {
          canvas.save();
          canvas.clipRect(Skia.XYWHRect(-pad, top, w + pad * 2, size * 0.13), ClipOp.Intersect, true);
          canvas.translate(0, dy);
          canvas.drawText(text.replace(/\d/g, (digit) => String((Number(digit) + 1) % 10)), inset, baseline, paintOf(ink, 0.5), font);
          canvas.restore();
        };
        if (seed % 3 !== 0) sliver(-size * 1.04, baseline - size * (CAPS + 0.32));
        if (seed % 3 !== 1) sliver(size * 1.04, baseline + size * 0.2);
      }
      // Uneven pressure: one end always takes less ink than the other.
      const lean = (seed % 360) * (Math.PI / 180);
      const reach = w * 0.62;
      const fade = Skia.Paint();
      const least = [0.45, 0.68, 0.92][weight];
      fade.setShader(
        Skia.Shader.MakeLinearGradient(
          { x: w / 2 - Math.cos(lean) * reach, y: h / 2 - Math.sin(lean) * reach * 0.3 },
          { x: w / 2 + Math.cos(lean) * reach, y: h / 2 + Math.sin(lean) * reach * 0.3 },
          [Skia.Color('rgba(0,0,0,1)'), Skia.Color('rgba(0,0,0,1)'), Skia.Color(`rgba(0,0,0,${least})`)],
          [0, 0.4, 1],
          TileMode.Clamp,
        ),
      );
      fade.setBlendMode(BlendMode.DstIn);
      const everything = Skia.XYWHRect(-pad, -pad, w + pad * 2, h + pad * 2);
      canvas.drawRect(everything, fade);
      // Blotches, then pinholes from the grain of the paper.
      const holes = { mode: BlendMode.DstIn, seed: seed % 83 };
      canvas.drawRect(everything, specks(canvas, '#000000', 0.09, 0.12, { gain: 1.7, level: [0, 0.18, 0.5][weight], octaves: 2, ...holes }));
      canvas.drawRect(everything, specks(canvas, '#000000', 0.55, 0.55, { gain: 3.4, level: [-0.85, -0.38, 0.05][weight], octaves: 2, ...holes }));
      canvas.restore();
    },
    { pad, density: 3, stand: frame ? { colour: ink, shape: { w, h, parts: [{ d: box, stroke: frame }] } } : undefined },
  );
}

export const inkFor = (id: string) => INKS[seedOf(id) % INKS.length];

export function dateSheet(typeface: SkTypeface, id: string, date: string, size: number, weight: 0 | 1 | 2): Sheet {
  const seed = seedOf(id);
  return impression(typeface, `${id}-${date}`, { text: date, size, ink: inkFor(id), seed, weight, bands: /\d/.test(date) });
}

export function loanSheet(typeface: SkTypeface, size: number, text = 'ON LOAN'): Sheet {
  return impression(typeface, text === 'ON LOAN' ? 'loan' : `loan-${text}`, { text, size, ink: colour.loan, seed: 40, frame: size * 0.15 });
}

export function finishedSheet(typeface: SkTypeface, size: number, text = 'ALL RETURNED'): Sheet {
  return impression(typeface, text === 'ALL RETURNED' ? 'finished' : `finished-${text}`, { text, size, ink: INKS[0], seed: 131, frame: size * 0.14 });
}

/** Where the date lands: never square to the rules, never quite on them. */
export function crooked(id: string, slack: number) {
  return { turn: wobble(id, 1) * 4.6, x: wobble(id, 2) * slack, y: wobble(id, 3) * slack * 0.9 + 1 };
}
