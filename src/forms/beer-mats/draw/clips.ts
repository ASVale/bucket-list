import { BlurStyle, ClipOp, PaintStyle, Skia, TileMode, type SkCanvas } from '@shopify/react-native-skia';

import { drawSheet, noise, paintOf, pathOf, type Sheet } from './sheet';

const colours = (list: string[]) => list.map((c) => Skia.Color(c));
const run = (from: [number, number], to: [number, number], list: string[], at: number[]) => {
  const paint = paintOf('#000000');
  paint.setShader(Skia.Shader.MakeLinearGradient({ x: from[0], y: from[1] }, { x: to[0], y: to[1] }, colours(list), at, TileMode.Clamp));
  return paint;
};
const soft = (colour: string, alpha: number, sigma: number) => {
  const paint = paintOf(colour, alpha);
  paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true));
  return paint;
};

/** How far the lacquered handle shows above its clip. */
export const STEM = 26;

/** A brewer's label: a swept top, scooped shoulders, a gentle belly. Drawn `by` inside its edge. */
function outline(w: number, h: number, by = 0): string {
  const s = h * 0.27;
  const [l, r, t, b] = [by, w - by, by, h - by];
  const c = w / 2;
  const reach = w * 0.2;
  return [
    `M${l} ${s + by * 0.4}`,
    `Q${l + s * 0.95} ${s + by * 0.4} ${l + s} ${t + h * 0.13}`,
    `C${c - reach * 1.5} ${t + h * 0.11} ${c - reach} ${t} ${c} ${t}`,
    `C${c + reach} ${t} ${c + reach * 1.5} ${t + h * 0.11} ${r - s} ${t + h * 0.13}`,
    `Q${r - s * 0.95} ${s + by * 0.4} ${r} ${s + by * 0.4}`,
    `V${h - s - by * 0.4}`,
    `Q${r - s * 0.95} ${h - s - by * 0.4} ${r - s} ${b - h * 0.08}`,
    `C${c + reach * 1.5} ${b - h * 0.06} ${c + reach} ${b} ${c} ${b}`,
    `C${c - reach} ${b} ${c - reach * 1.5} ${b - h * 0.06} ${l + s} ${b - h * 0.08}`,
    `Q${l + s * 0.95} ${h - s - by * 0.4} ${l} ${h - s - by * 0.4}Z`,
  ].join('');
}

/** An ear of barley, laid along the foot of the clip and mirrored. */
function barley(canvas: SkCanvas, x: number, y: number, way: 1 | -1, size: number, ink: string, alpha: number) {
  const paint = paintOf(ink, alpha);
  canvas.save();
  canvas.translate(x, y);
  canvas.scale(way * size, size);
  canvas.drawLine(0, 0, 15, -1.6, paintOf(ink, alpha, 0.7));
  for (let i = 0; i < 5; i++) {
    const at = 5 + i * 2.5;
    canvas.drawPath(pathOf(`M${at} ${-0.5 - i * 0.12}q1.6 -3 4 -2.7q-1.2 2.4 -4 2.7Z`), paint);
    canvas.drawPath(pathOf(`M${at} ${-0.5 - i * 0.12}q2 1.9 4.2 1.1q-1.7 -1.7 -4.2 -1.1Z`), paint);
  }
  canvas.restore();
}

/**
 * A hand pump's clip, with the foot of its handle above it. The one that has
 * been pulled is cream enamel under the lamp; the other stands dark behind.
 */
export function clipSheet(width: number, height: number, pulled: boolean): Sheet {
  const w = Math.round(width);
  const h = Math.round(height);
  return drawSheet(`clip-${w}-${h}-${pulled}`, w, h + STEM, (canvas) => {
    const c = w / 2;
    // The handle: black lacquer, turned narrower at the ferrule.
    const handle = pathOf(`M${c - 10} -4H${c + 10}Q${c + 9} ${STEM * 0.5} ${c + 6.5} ${STEM * 0.66}H${c - 6.5}Q${c - 9} ${STEM * 0.5} ${c - 10} -4Z`);
    canvas.save();
    canvas.translate(2.5, 3);
    canvas.drawPath(handle, soft('#070200', 0.7, 2.4));
    canvas.restore();
    canvas.drawPath(handle, run([c - 10, 0], [c + 10, 0], ['#050404', '#5A5048', '#1A1512', '#0B0807', '#2E2722'], [0, 0.26, 0.45, 0.82, 1]));
    canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(c - 8, STEM * 0.62, 16, STEM * 0.5), 1.6, 1.6), run([c - 8, 0], [c + 8, 0], ['#6E4D10', '#FBE9AE', '#D2A848', '#7D5A17'], [0, 0.28, 0.6, 1]));
    canvas.drawLine(c - 8, STEM * 0.74, c + 8, STEM * 0.74, paintOf('#4E390C', 0.7, 0.8));

    canvas.translate(0, STEM);
    const shape = pathOf(outline(w, h));
    canvas.save();
    canvas.translate(1.5, pulled ? 5 : 3);
    canvas.drawPath(shape, soft('#0A0300', 0.8, pulled ? 4 : 2.4));
    canvas.restore();
    // The thickness of the casting, then its brass edge.
    canvas.save();
    canvas.translate(0, 2);
    canvas.drawPath(shape, paintOf(pulled ? '#6B4A12' : '#2C1F0A'));
    canvas.restore();
    canvas.drawPath(shape, run([0, 0], [w * 0.15, h], pulled ? ['#FFF1BE', '#E7C873', '#A97F28'] : ['#A68A4A', '#7D6430', '#4C3A18'], [0, 0.45, 1]));
    const face = pathOf(outline(w, h, 3.2));
    canvas.drawPath(face, run([0, 0], [0, h], pulled ? ['#FFFAEA', '#F8ECCB', '#E8D3A1'] : ['#1E4A3A', '#143528', '#0C231A'], [0, 0.5, 1]));
    canvas.save();
    canvas.clipPath(face, ClipOp.Intersect, true);
    noise(canvas, w, h, 0.05, 0.07, pulled ? 0.22 : 0.4, { octaves: 2, seed: 6 });
    noise(canvas, w, h, 0.7, 0.7, 0.18, { octaves: 2, seed: 11 });
    // Enamel takes one long reflection.
    canvas.drawPath(pathOf(`M${w * 0.1} 0H${w * 0.3}L${w * 0.16} ${h}H${-w * 0.04}Z`), paintOf('#FFFFFF', pulled ? 0.34 : 0.07));
    canvas.restore();
    const line = paintOf(pulled ? '#A3162A' : '#B99A54', pulled ? 0.85 : 0.6, 1);
    line.setStyle(PaintStyle.Stroke);
    canvas.drawPath(pathOf(outline(w, h, 6)), line);
    canvas.drawPath(face, paintOf('#3A2706', 0.55, 0.8));
    const ear = h / 50;
    for (const way of [1, -1] as const) barley(canvas, c + way * 3, h - 9.5 * ear, way, 0.8 * ear, pulled ? '#8C6A20' : '#B99A54', pulled ? 0.95 : 0.7);
  }, { rank: 0, pad: 10, density: 3, stand: { colour: pulled ? '#F8ECCB' : '#143528', shape: { w, h: h + STEM, parts: [{ d: `M0 ${STEM + h * 0.27}H${w}V${STEM + h * 0.8}H0Z` }] } } });
}
