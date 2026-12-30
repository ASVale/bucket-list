import { BlendMode, ClipOp, Skia } from '@shopify/react-native-skia';

import type { SlipMetrics } from '../metrics';
import { colour } from '../palette';
import { blurred, drawSheet, linear, paintOf, pathOf, radial, specks, type Sheet } from './sheet';

const rect = (x: number, y: number, w: number, h: number) => Skia.XYWHRect(x, y, w, h);

/** The inside back cover the slip is pasted to: foxed, with the gutter at the left. */
export function endpaperSheet(w: number, h: number): Sheet {
  return drawSheet(
    `endpaper-${w}-${h}`,
    w,
    h,
    (canvas) => {
      const all = rect(0, 0, w, h);
      canvas.drawRect(all, paintOf(colour.endpaper));
      radial(canvas, w * 0.52, h * 0.36, w * 1.1, h * 0.66, ['#EADFC3', '#E2D4B2', '#D6C7A200'], [0, 0.45, 1]);
      const stain = (x: number, y: number, r: number, strength: number) =>
        radial(canvas, x, y, r, r * 0.86, [`rgba(140,90,30,${strength})`, `rgba(140,90,30,${strength * 0.8})`, 'rgba(140,90,30,0)'], [0, 0.55, 1]);
      stain(w * 0.79, h * 0.1, 26, 0.17);
      stain(w * 0.94, h * 0.045, 12, 0.14);
      stain(w * 0.05, h * 0.33, 15, 0.14);
      stain(w * 0.97, h * 0.55, 18, 0.13);
      stain(w * 0.3, h * 0.028, 7, 0.16);
      // Fibres, then blotches, pressed into the paper.
      canvas.drawRect(all, specks(canvas, '#6B4A1E', 1.25, 1.3, { gain: 0.62, level: -0.22, octaves: 2, mode: BlendMode.Multiply }));
      canvas.drawRect(all, specks(canvas, '#7A5524', 0.009, 0.013, { gain: 0.42, level: -0.18, octaves: 3, seed: 9, mode: BlendMode.Multiply }));
      canvas.drawRect(all, linear(['rgba(60,36,10,0.5)', 'rgba(70,45,15,0.16)', 'rgba(70,45,15,0)'], 0, 0, 30, 0, [0, 0.35, 1]));
      canvas.drawRect(rect(7, 0, 0.8, h), paintOf('#FFF6DA', 0.35));
    },
    { density: 2, opaque: true, rank: 2 },
  );
}

/** Height of one length of slip paper; it is repeated, every other one upside down. */
export const LENGTH = 420;

export function slipPaperSheet(w: number): Sheet {
  return drawSheet(
    `slip-paper-${w}`,
    w,
    LENGTH,
    (canvas) => {
      const all = rect(0, 0, w, LENGTH);
      canvas.drawRect(all, linear(['#F1E6C2', '#F6EDD0', '#F1E6C3'], 0, 0, 0, LENGTH));
      radial(canvas, w * 0.86, 300, 34, 26, ['rgba(150,100,40,0.10)', 'rgba(150,100,40,0.13)', 'rgba(150,100,40,0)'], [0, 0.72, 1]);
      radial(canvas, w * 0.2, 96, 9, 8, ['rgba(140,90,30,0.2)', 'rgba(140,90,30,0)'], [0, 1]);
      canvas.drawRect(all, specks(canvas, '#7A5A2A', 1.2, 1.3, { gain: 0.5, level: -0.18, octaves: 2, mode: BlendMode.Multiply }));
      canvas.drawRect(all, specks(canvas, '#8A6A34', 0.012, 0.02, { gain: 0.34, level: -0.145, seed: 6, mode: BlendMode.Multiply }));
      canvas.drawRect(all, specks(canvas, '#5C4320', 0.05, 1.1, { gain: 1.5, level: -1.02, octaves: 2, seed: 12, mode: BlendMode.Multiply }));
      // Handled edges.
      canvas.drawRect(rect(0, 0, 12, LENGTH), linear(['rgba(120,80,30,0.26)', 'rgba(120,80,30,0)'], 0, 0, 12, 0));
      canvas.drawRect(rect(w - 12, 0, 12, LENGTH), linear(['rgba(120,80,30,0)', 'rgba(120,80,30,0.24)'], w - 12, 0, w, 0));
    },
    { density: 2, opaque: true, stand: { colour: '#E6DBB8' } },
  );
}

/** The ruling for three lines, in printer's ink that did not take evenly. */
export function rulingSheet(m: SlipMetrics, part: number): Sheet {
  const { width } = m.slip;
  const { title, returned } = m.columns;
  const h = m.rowHeight;
  const down = (x: number) => ({ d: `M${x} 0h1.1V${h}h-1.1Z`, colour: colour.margin });
  const parts = [{ d: `M0 ${h - 1.1}H${width}V${h}H0Z` }, down(title - 1.6), down(title + 1.2), down(title + returned)];
  return drawSheet(
    `ruling-${width}-${h}-${part}`,
    width,
    h,
    (canvas) => {
      canvas.saveLayer();
      canvas.drawRect(rect(0, h - 1.1, width, 1.1), paintOf(colour.rule));
      const red = paintOf(colour.margin, 0.95);
      canvas.drawRect(rect(title - 1.6, 0, 1.1, h), red);
      canvas.drawRect(rect(title + 1.2, 0, 1.1, h), red);
      canvas.drawRect(rect(title + returned, 0, 1.1, h), red);
      canvas.drawRect(
        rect(0, 0, width, h),
        specks(canvas, '#000000', 0.09, 0.22, { gain: 2.4, level: -0.32, seed: part * 7 + 2, mode: BlendMode.DstIn }),
      );
      canvas.restore();
    },
    { density: 3, stand: { colour: colour.rule, shape: { w: width, h, parts } } },
  );
}

/** Flecks of bare paper laid over the type, so that no letter is solid. */
export function wearSheet(w: number, h: number): Sheet {
  return drawSheet(
    `wear-${w}-${h}`,
    w,
    h,
    (canvas) => {
      canvas.drawRect(rect(0, 0, w, h), specks(canvas, colour.slip, 1.1, 1.1, { gain: 3.4, level: -2.02, octaves: 2, seed: 21 }));
      canvas.drawRect(rect(0, 0, w, h), specks(canvas, colour.slip, 0.035, 0.05, { gain: 0.7, level: -0.35, seed: 4 }));
    },
    { density: 2, rank: 2 },
  );
}

/** One swipe of a yellow marker, wetter where it began. */
export function markerSheet(w: number, h: number): Sheet {
  const d = `M2 ${h * 0.12}Q${w * 0.3} ${h * 0.02} ${w * 0.62} ${h * 0.09}T${w - 3} ${h * 0.05}L${w - 0.5} ${h * 0.5}L${w - 5} ${h * 0.94}Q${w * 0.55} ${h * 0.99} ${w * 0.3} ${h * 0.92}T0.5 ${h * 0.95}Z`;
  return drawSheet(
    `marker-${w}-${h}`,
    w,
    h,
    (canvas) => {
      canvas.saveLayer();
      canvas.drawPath(pathOf(d), linear(['rgba(255,214,40,0.62)', 'rgba(255,225,77,0.5)', 'rgba(255,225,77,0.36)'], 0, 0, w, 0));
      canvas.drawPath(pathOf(d), paintOf('#F2C21A', 0.32, 1.2));
      canvas.drawRect(rect(0, 0, w, h), specks(canvas, '#000000', 0.008, 0.32, { gain: 1.6, level: 0.05, seed: 8, mode: BlendMode.DstIn }));
      canvas.restore();
    },
    { density: 2, stand: { colour: 'rgba(255,222,66,0.42)', shape: { w, h, parts: [{ d }] } } },
  );
}

/** The manila pocket: its lip is at y = 0, with a thumb notch cut in it. */
export function pocketSheet(m: SlipMetrics): Sheet {
  const { inset, height: h, notch } = m.pocket;
  const w = m.pocket.width - inset * 2;
  const mid = w / 2;
  const half = 36 * m.pocket.s;
  const lip = (by: number) => {
    const reach = half + by * 0.6;
    const dip = (notch + by * 0.5) * 2;
    return `M${by} ${6 + by}Q${by} ${by} ${6 + by} ${by}H${mid - reach}Q${mid} ${dip + by} ${mid + reach} ${by}H${w - 6 - by}Q${w - by} ${by} ${w - by} ${6 + by}`;
  };
  const outline = `${lip(0)}V${h + 30}H0Z`;
  const shape = pathOf(outline);
  return drawSheet(
    `pocket-${m.pocket.width}-${h}-${notch}`,
    w,
    h,
    (canvas) => {
      canvas.save();
      canvas.translate(0, -2);
      canvas.drawPath(shape, blurred('#3C280A', 0.42, 5));
      canvas.restore();
      canvas.save();
      canvas.clipPath(shape, ClipOp.Intersect, true);
      const all = rect(0, 0, w, h + 12);
      canvas.drawRect(all, linear(['#D3AE6C', '#C9A262', '#B88E4C'], 0, 0, 0, h));
      canvas.drawRect(all, specks(canvas, '#6A4515', 1.1, 1.25, { gain: 0.72, level: -0.25, octaves: 2, mode: BlendMode.Multiply }));
      canvas.drawRect(all, specks(canvas, '#FFF0C4', 0.07, 1, { gain: 1.7, level: -1.06, octaves: 2, seed: 15 }));
      canvas.drawRect(all, specks(canvas, '#6A4515', 0.007, 0.01, { gain: 0.42, level: -0.17, seed: 5, mode: BlendMode.Multiply }));
      radial(canvas, w * 0.9, h * 0.72, 40, 32, ['rgba(110,70,20,0.10)', 'rgba(110,70,20,0.16)', 'rgba(110,70,20,0)'], [0, 0.8, 1]);
      // Rubbed pale along the lip, where thumbs have been.
      canvas.drawPath(shape, blurred('#FFF1C9', 0.5, 5, 7));
      canvas.restore();
      canvas.drawPath(pathOf(lip(0.6)), paintOf('#F6E3B4', 0.9, 1.3));
      const thread = pathOf(`${lip(8)}V${h + 20}M8 14V${h + 20}`);
      const dashed = (paint: ReturnType<typeof paintOf>) => {
        paint.setPathEffect(Skia.PathEffect.MakeDash([5.5, 3.6], 0));
        return paint;
      };
      canvas.save();
      canvas.translate(0.7, 1);
      canvas.drawPath(thread, dashed(paintOf('#5A3A10', 0.55, 1.5)));
      canvas.restore();
      canvas.drawPath(thread, dashed(paintOf('#EBCF93', 0.95, 1.2)));
    },
    { pad: 14, density: 2, stand: { colour: '#B28B4E', shape: { w, h, parts: [{ d: outline }] } } },
  );
}

/** A plate of green book cloth with a gilt line, or its plain card twin. */
export function plateSheet(w: number, h: number, tone: 'cloth' | 'card'): Sheet {
  const cloth = tone === 'cloth';
  return drawSheet(
    `plate-${w}-${h}-${tone}`,
    w,
    h,
    (canvas) => {
      const shape = Skia.RRectXY(rect(0, 0, w, h), 4, 4);
      canvas.save();
      canvas.translate(1, 3);
      canvas.drawRRect(shape, blurred('#321E05', 0.5, 2.6));
      canvas.restore();
      canvas.save();
      canvas.clipRRect(shape, ClipOp.Intersect, true);
      const all = rect(0, 0, w, h);
      canvas.drawRect(all, cloth ? linear(['#255643', '#1D4636'], 0, 0, 0, h) : linear(['#F6E8C2', '#EAD7A6'], 0, 0, 0, h));
      const thread = cloth ? '#06180F' : '#7A5520';
      canvas.drawRect(all, specks(canvas, thread, 0.05, 1.1, { gain: cloth ? 1.1 : 0.6, level: -0.38, octaves: 1, mode: BlendMode.Multiply }));
      canvas.drawRect(all, specks(canvas, thread, 1.1, 0.05, { gain: cloth ? 1.1 : 0.6, level: -0.38, octaves: 1, seed: 8, mode: BlendMode.Multiply }));
      canvas.drawRect(rect(0, 0, w, 1.2), paintOf('#FFFFFF', cloth ? 0.16 : 0.6));
      canvas.restore();
      canvas.saveLayer();
      const line = Skia.RRectXY(rect(4.5, 4.5, w - 9, h - 9), 2, 2);
      canvas.drawRRect(line, paintOf(cloth ? colour.gilt : '#7A5A28', 0.95, 1));
      canvas.drawRect(all, specks(canvas, '#000000', 0.12, 0.12, { gain: 2.6, level: -0.35, seed: 3, mode: BlendMode.DstIn }));
      canvas.restore();
    },
    { pad: 9, density: 2.5, rank: 0, stand: { colour: cloth ? '#17372B' : '#E9D9AC', radius: 4 } },
  );
}

/** The small card kept for one that has come back: its name over the red line, its date under. */
export function miniCardSheet(w: number, h: number): Sheet {
  return drawSheet(
    `mini-card-${w}-${h}`,
    w,
    h,
    (canvas) => {
      const shape = Skia.RRectXY(rect(0, 0, w, h), 4, 4);
      canvas.save();
      canvas.translate(1.5, 3.5);
      canvas.drawRRect(shape, blurred('#2E1C06', 0.42, 4.5));
      canvas.restore();
      canvas.save();
      canvas.clipRRect(shape, ClipOp.Intersect, true);
      const all = rect(0, 0, w, h);
      canvas.drawRect(all, linear(['#FDF9EA', '#F5ECD0'], 0, 0, w * 0.3, h));
      canvas.drawRect(all, specks(canvas, '#7A5A2A', 1.2, 1.2, { gain: 0.42, level: -0.16, octaves: 2, mode: BlendMode.Multiply }));
      canvas.drawRect(rect(0, 0, w, 1.3), paintOf('#FFFFFF', 0.9));
      canvas.drawRect(rect(0, 50, w, 1.3), paintOf(colour.margin, 0.85));
      canvas.drawRect(rect(0, 75, w, 0.9), paintOf(colour.rule, 0.4));
      canvas.restore();
    },
    { pad: 14, density: 2, stand: { colour: '#EBE1C5', radius: 4 } },
  );
}

/** A catalogue card: red head line, faint blue ruling, the hole for the drawer rod. */
export function cardSheet(w: number, h: number): Sheet {
  return drawSheet(
    `card-${w}-${h}`,
    w,
    h,
    (canvas) => {
      const shape = Skia.RRectXY(rect(0, 0, w, h), 5, 5);
      canvas.save();
      canvas.translate(2, 5);
      canvas.drawRRect(shape, blurred('#2E1C06', 0.5, 7));
      canvas.restore();
      canvas.save();
      canvas.clipRRect(shape, ClipOp.Intersect, true);
      const all = rect(0, 0, w, h);
      canvas.drawRect(all, linear(['#FDF9EA', '#F7EFD6'], 0, 0, w * 0.3, h));
      canvas.drawRect(all, specks(canvas, '#7A5A2A', 1.2, 1.2, { gain: 0.42, level: -0.16, octaves: 2, mode: BlendMode.Multiply }));
      radial(canvas, w * 0.95, h * 0.06, 46, 34, ['rgba(150,100,40,0.18)', 'rgba(150,100,40,0)'], [0, 1]);
      canvas.drawRect(rect(0, 0, w, 1.4), paintOf('#FFFFFF', 0.9));
      for (let y = 66; y < h; y += 26) canvas.drawRect(rect(0, y, w, 0.9), paintOf(colour.rule, 0.4));
      canvas.drawRect(rect(0, 40, w, 1.4), paintOf(colour.margin, 0.85));
      canvas.drawRect(rect(58, 0, 1.2, h), paintOf(colour.margin, 0.6));
      canvas.restore();
    },
    { pad: 18, density: 2, stand: { colour: '#F0E7CD', radius: 5 } },
  );
}
