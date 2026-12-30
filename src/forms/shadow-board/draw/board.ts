import { ClipOp, PaintStyle, Skia, type SkCanvas } from '@shopify/react-native-skia';

import { LATER } from '../../shared/turns';
import { C } from '../palette';
import { randomFrom } from '../seed';
import { blurred, drawSheet, glow, gradient, noise, paintOf, pathOf, wear, type Sheet } from './sheet';

const box = (x: number, y: number, w: number, h: number, r: number) => Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r);

/** Rows of holes before the board repeats. Rows of jobs may start anywhere. */
const REPEAT = 10;
export const boardRepeat = (pitch: number) => pitch * REPEAT;

/**
 * Hardboard with a grid of drilled holes: one `boardRepeat` of it, whose foot
 * meets its head, so that laid end to end the joins cannot be seen.
 */
export function pegboardSheet(width: number, pitch: number): Sheet {
  const w = Math.ceil(width);
  const h = boardRepeat(pitch);
  const density = 2;
  return drawSheet(`pegboard-${w}-${pitch}`, w, h, (canvas) => {
    canvas.drawRect(Skia.XYWHRect(0, 0, w, h), paintOf(C.board));
    canvas.save();
    // Noise is in pixels here.
    canvas.scale(1 / density, 1 / density);
    const pw = w * density;
    const ph = h * density;
    const across = Math.ceil(pw / 16) * 16;
    // Pressed fibres, then the blotches of a sheet that has hung for years, which never come round again.
    noise(canvas, pw, ph, 0.36, 0.42, 0.5, { octaves: 3, seed: 9, contrast: 2.6, tile: { w: 256, h: ph } });
    noise(canvas, pw, ph, 0.008, 0.01, 0.13, { octaves: 2, seed: 21, contrast: 1.8, tile: { w: across, h: ph } });
    noise(canvas, pw, ph, 0.03, 0.34, 0.16, { octaves: 2, seed: 2, contrast: 2.2, tile: { w: across, h: ph } });
    canvas.restore();
    const from = ((w % pitch) + pitch) / 2;
    const r = 2.1;
    const [lit, rim, hole, back] = [paintOf('#FFEFC8', 0.55), paintOf('#6B4A25', 0.9), paintOf(C.hole), paintOf('#5C4023', 0.85)];
    for (let y = pitch / 2; y < h; y += pitch) {
      for (let x = from - pitch; x < w + pitch; x += pitch) {
        canvas.drawCircle(x, y + 1, r + 0.7, lit);
        canvas.drawCircle(x, y, r + 0.25, rim);
        canvas.drawCircle(x, y + 0.15, r - 0.15, hole);
        canvas.drawCircle(x, y + 0.9, r - 1.1, back);
      }
    }
  }, { density, opaque: true, rank: 0, stand: { colour: C.board } });
}

/** A bright domed screw. */
function screw(canvas: SkCanvas, x: number, y: number, r: number, turn: number) {
  canvas.drawCircle(x + 0.6, y + 1, r + 0.3, paintOf('#0B0603', 0.55));
  canvas.drawCircle(x, y, r, glow({ x: x - r * 0.4, y: y - r * 0.5 }, r * 1.7, ['#FFFFFF', '#AEB6BC', '#5F686F'], [0, 0.55, 1]));
  canvas.save();
  canvas.rotate(turn, x, y);
  canvas.drawLine(x - r * 0.65, y, x + r * 0.65, y, paintOf('#2B3136', 0.85, Math.max(0.8, r * 0.32)));
  canvas.restore();
}

/** Glossy enamel over steel: a colour, a reflection, chips at the screws. */
function enamel(canvas: SkCanvas, w: number, h: number, colours: [string, string, string], r: number) {
  const plate = box(0, 0, w, h, r);
  canvas.save();
  canvas.translate(1.5, 3.5);
  canvas.drawRRect(plate, blurred(paintOf('#1E0F02', 0.62), 3));
  canvas.restore();
  canvas.drawRRect(plate, gradient({ x: 0, y: 0 }, { x: w * 0.12, y: h }, colours, [0, 0.45, 1]));
  canvas.save();
  canvas.clipRRect(plate, ClipOp.Intersect, true);
  noise(canvas, w, h, 0.5, 0.5, 0.26, { seed: 5 });
  noise(canvas, w, h, 0.03, 0.04, 0.16, { seed: 12, contrast: 1.8 });
  canvas.drawRect(Skia.XYWHRect(0, 0, w, h), gradient({ x: w * 0.52, y: 0 }, { x: w * 0.8, y: h }, ['rgba(255,255,255,0)', 'rgba(255,255,255,0.13)', 'rgba(255,255,255,0.02)', 'rgba(255,255,255,0)'], [0, 0.35, 0.5, 1]));
  canvas.restore();
  canvas.drawRRect(box(0.7, 0.7, w - 1.4, h - 1.4, r), gradientStroke(h));
}

function gradientStroke(h: number) {
  const line = gradient({ x: 0, y: 0 }, { x: 0, y: h }, ['rgba(255,255,255,0.55)', 'rgba(255,255,255,0.04)', 'rgba(0,0,0,0.5)'], [0, 0.4, 1]);
  line.setStyle(PaintStyle.Stroke);
  line.setStrokeWidth(1.2);
  return line;
}

export function signSheet(width: number, height: number): Sheet {
  const w = Math.round(width);
  const h = Math.round(height);
  return drawSheet(`sign-${w}-${h}`, w, h, (canvas) => {
    enamel(canvas, w, h, [C.enamelLight, C.enamel, C.enamelDark], 6);
    canvas.drawRRect(box(4, 4, w - 8, h - 8, 3.5), paintOf(C.cream, 0.72, 1.3));
    screw(canvas, 10, h - 10, 2.6, 30);
    screw(canvas, w - 10, h - 10, 2.6, -50);
  }, { rank: 0, stand: { colour: C.enamel, radius: 6 }, pad: 10 });
}

/** The steel channel across the board: date tags hang from it, jobs slide under it. */
export function railSheet(width: number, height: number): Sheet {
  const w = Math.ceil(width);
  const h = Math.round(height);
  return drawSheet(`rail-${w}-${h}`, w, h, (canvas) => {
    const all = Skia.XYWHRect(-12, 0, w + 24, h);
    canvas.drawRect(Skia.XYWHRect(-12, 3, w + 24, h), blurred(paintOf('#170A00', 0.75), 5));
    canvas.save();
    canvas.clipRect(all, ClipOp.Intersect, true);
    canvas.drawRect(all, gradient({ x: 0, y: 0 }, { x: 0, y: h }, h > 14 ? ['#5B6268', '#3E4449', '#33393D', '#4A5156'] : ['#DDE2E6', '#98A1A8', '#6E777E', '#4A5156'], [0, 0.12, 0.8, 1]));
    noise(canvas, w, h, 0.012, 0.8, 0.5, { seed: 7, contrast: 2.2 });
    canvas.restore();
    canvas.drawRect(Skia.XYWHRect(-12, 0, w + 24, 1.2), paintOf('#FFFFFF', 0.45));
    canvas.drawRect(Skia.XYWHRect(-12, h - 1.4, w + 24, 1.4), paintOf('#0C0F11', 0.7));
  }, { rank: 0, stand: { colour: '#3E4449' }, pad: 12, density: 2 });
}

/** Masking tape torn off by hand: ragged ends, crinkles across it. */
export function tapeSheet(width: number, height: number, variant: number): Sheet {
  const w = Math.round(width);
  const h = Math.round(height);
  return drawSheet(`tape-${w}-${h}-${variant}`, w, h, (canvas) => {
    const random = randomFrom(variant + 3);
    const edge = (x: number, out: number, from: number, to: number) => {
      const points: string[] = [];
      const steps = Math.round(h / 3.4);
      for (let i = 0; i <= steps; i++) {
        points.push(`${(x + out * random() * 3.6).toFixed(1)} ${(from + ((to - from) * i) / steps).toFixed(1)}`);
      }
      return points;
    };
    const lean = (random() - 0.5) * 2;
    const right = edge(w - 3.4, 1, 0.5 + lean, h - 0.5);
    const left = edge(3.4, -1, h - 0.5 - lean, 0.5);
    const shape = pathOf(`M${[...right, ...left].join('L')}Z`);
    canvas.save();
    canvas.translate(0.8, 2.2);
    canvas.drawPath(shape, blurred(paintOf('#241203', 0.5), 1.8));
    canvas.restore();
    canvas.drawPath(shape, gradient({ x: 0, y: 0 }, { x: 0, y: h }, ['#F8EFD3', C.tape, C.tapeDark], [0, 0.4, 1]));
    canvas.save();
    canvas.clipPath(shape, ClipOp.Intersect, true);
    // Quiet enough to read over.
    noise(canvas, w, h, 0.42, 0.015, 0.3, { seed: 4 + variant, contrast: 2.6 });
    noise(canvas, w, h, 0.05, 0.06, 0.2, { seed: 9 + variant, contrast: 2.2 });
    canvas.drawPath(shape, paintOf('#8A6A2E', 0.35, 1));
    canvas.restore();
  }, { stand: { colour: C.tape }, pad: 6 });
}

/** The colours of the swing tags. */
export const TAG = {
  late: { body: ['#C5301F', '#B3261C', '#921A12'], edge: '#6D120B', ink: '#FFFFFF' },
  soon: { body: ['#FFC45A', '#F5AB33', '#DE8E17'], edge: '#7A4600', ink: '#2B1B00' },
  later: { body: ['#F6EACB', '#EAD8A8', '#D3BC82'], edge: '#7C6434', ink: '#3A2C10' },
} as const;

/** Length of string between a tag's hook and its eyelet's edge. */
export const TAG_STRING = 9;

const tagShape = (w: number, h: number) =>
  `M${w * 0.27} 0H${w * 0.73}L${w} ${w * 0.24}V${h - 2.5}Q${w} ${h} ${w - 2.5} ${h}H2.5Q0 ${h} 0 ${h - 2.5}V${w * 0.24}Z`;

/** Card tag with a reinforced eyelet, and the loop of string it hangs by. */
export function tagSheet(tone: keyof typeof TAG, width: number, height: number): Sheet {
  const w = Math.round(width);
  const h = Math.round(height);
  return drawSheet(`tag-${tone}-${w}-${h}`, w, h + TAG_STRING, (canvas) => {
    canvas.translate(0, TAG_STRING);
    const { body, edge } = TAG[tone];
    const shape = pathOf(tagShape(w, h));
    canvas.save();
    canvas.translate(2, 3.5);
    canvas.drawPath(shape, blurred(paintOf('#1E0F02', 0.55), 2.2));
    canvas.restore();
    canvas.drawPath(shape, gradient({ x: 0, y: 0 }, { x: w * 0.6, y: h }, body, [0, 0.5, 1]));
    canvas.save();
    canvas.clipPath(shape, ClipOp.Intersect, true);
    noise(canvas, w, h, 0.34, 0.38, 0.2, { seed: 6, contrast: 2.4 });
    canvas.save();
    canvas.translate(0.9, 0.9);
    canvas.drawPath(shape, paintOf('#FFFFFF', 0.5, 1.4));
    canvas.restore();
    canvas.restore();
    canvas.drawPath(shape, paintOf(edge, 0.55, 0.8));
    const eye = w * 0.155;
    const y = w * 0.17;
    canvas.drawCircle(w / 2, y, eye, paintOf(tone === 'later' ? '#B98B4E' : '#F6EAD0', 0.95));
    canvas.drawCircle(w / 2, y, eye, paintOf(edge, 0.6, 0.7));
    canvas.drawCircle(w / 2, y, eye * 0.52, paintOf('#2A1908'));
    const loop = pathOf(`M${w / 2 - 1.6} ${y + 1}Q${w / 2 - 2.4} ${-TAG_STRING * 0.4} ${w / 2} ${-TAG_STRING}Q${w / 2 + 2.4} ${-TAG_STRING * 0.4} ${w / 2 + 1.6} ${y + 1}`);
    canvas.drawPath(loop, paintOf('#3A2408', 0.6, 2.2));
    canvas.drawPath(loop, paintOf('#F7EDD2', 1, 1.2));
  }, { stand: { colour: TAG[tone].body[1], radius: 3 }, pad: 8, density: 3 });
}

/** A small tag lying along the steel rail, eyelet to the left. */
export function railTagSheet(tone: keyof typeof TAG, width: number, height: number): Sheet {
  const w = Math.round(width / 6) * 6;
  const h = Math.round(height);
  return drawSheet(`railtag-${tone}-${w}-${h}`, w, h, (canvas) => {
    const { body, edge } = TAG[tone];
    const cut = h * 0.3;
    const shape = pathOf(`M${cut} 0H${w - 2}Q${w} 0 ${w} 2V${h - 2}Q${w} ${h} ${w - 2} ${h}H${cut}L0 ${h - cut}V${cut}Z`);
    canvas.save();
    canvas.translate(1, 2);
    canvas.drawPath(shape, blurred(paintOf('#000000', 0.6), 1.5));
    canvas.restore();
    canvas.drawPath(shape, gradient({ x: 0, y: 0 }, { x: 0, y: h }, body, [0, 0.5, 1]));
    canvas.save();
    canvas.clipPath(shape, ClipOp.Intersect, true);
    noise(canvas, w, h, 0.34, 0.38, 0.2, { seed: 8, contrast: 2.4 });
    canvas.drawRect(Skia.XYWHRect(0, 0, w, 1.2), paintOf('#FFFFFF', 0.5));
    canvas.restore();
    canvas.drawPath(shape, paintOf(edge, 0.55, 0.8));
    canvas.drawCircle(h * 0.32, h / 2, h * 0.115, paintOf('#23272A'));
    canvas.drawCircle(h * 0.32, h / 2, h * 0.15, paintOf('#F6EAD0', 0.8, 1.2));
  }, { stand: { colour: TAG[tone].body[1], radius: 2 }, pad: 6, density: 3 });
}

/** A stamped brass disc for the running order. */
export function discSheet(size: number): Sheet {
  const w = Math.round(size);
  return drawSheet(`disc-${w}`, w, w, (canvas) => {
    const r = w / 2;
    canvas.drawCircle(r + 1, r + 2.2, r, blurred(paintOf('#1E0F02', 0.65), 1.6));
    canvas.drawCircle(r, r, r, glow({ x: r * 0.62, y: r * 0.5 }, r * 1.9, ['#FFF0B4', '#DDB54E', '#94701F'], [0, 0.5, 1]));
    canvas.save();
    canvas.clipPath(pathOf(`M0 ${r}a${r} ${r} 0 1 0 ${w} 0a${r} ${r} 0 1 0 ${-w} 0z`), ClipOp.Intersect, true);
    noise(canvas, w, w, 0.03, 0.5, 0.45, { seed: 3, contrast: 2.2 });
    canvas.restore();
    canvas.drawCircle(r, r, r - 2.4, paintOf('#FFF6D2', 0.65, 0.8));
    canvas.drawCircle(r, r, r - 3, paintOf('#5C430E', 0.5, 0.6));
    canvas.drawCircle(r, r, r - 0.4, paintOf('#54390A', 0.7, 0.8));
  }, { stand: { colour: '#DDB54E', radius: w / 2 }, pad: 5, density: 3 });
}

/** A block of the same dark paint as the outlines, for a room's name. */
export function roomSheet(width: number, height: number): Sheet {
  const w = Math.round(width);
  const h = Math.round(height);
  return drawSheet(`room-${w}-${h}`, w, h, (canvas) => {
    canvas.saveLayer();
    canvas.drawPath(pathOf(`M0 1L${w - 1} 0L${w} ${h - 1}L1 ${h}Z`), paintOf(C.shadow));
    wear(canvas, w, h, 0.5, w % 23, 0.16, true);
    wear(canvas, w, h, 0, (w % 13) + 2, 0.7, true);
    canvas.restore();
    // Worn only round the edge: a fleck behind a letter reads as part of it.
    canvas.drawRect(Skia.XYWHRect(4, 3, w - 8, h - 6), paintOf(C.shadow));
  }, { stand: { colour: C.shadow }, pad: 3, density: 3 });
}

/** Hazard tape, torn at both ends. */
export function hazardSheet(width: number, height: number): Sheet {
  const w = Math.round(width);
  const h = Math.round(height);
  return drawSheet(`hazard-${w}-${h}`, w, h, (canvas) => {
    const strip = pathOf(`M1.5 0H${w}L${w - 2} ${h * 0.4}L${w} ${h}H0L2 ${h * 0.55}Z`);
    canvas.save();
    canvas.translate(0.8, 2);
    canvas.drawPath(strip, blurred(paintOf('#1E0F02', 0.6), 1.5));
    canvas.restore();
    canvas.save();
    canvas.clipPath(strip, ClipOp.Intersect, true);
    canvas.drawRect(Skia.XYWHRect(0, 0, w, h), gradient({ x: 0, y: 0 }, { x: 0, y: h }, ['#FFDD3E', C.hazard, '#DDAE08']));
    const end = h * 0.95;
    for (const from of [-h, w - end]) {
      canvas.save();
      canvas.clipRect(Skia.XYWHRect(from < 0 ? 0 : from, 0, end, h), ClipOp.Intersect, true);
      for (let x = from - h; x < from + end + h * 2; x += h * 0.72) {
        canvas.drawPath(pathOf(`M${x} ${h}L${x + h} 0H${x + h * 1.36}L${x + h * 0.36} ${h}Z`), paintOf(C.black));
      }
      canvas.restore();
    }
    noise(canvas, w, h, 0.4, 0.4, 0.4, { seed: 5, contrast: 2.2 });
    canvas.drawRect(Skia.XYWHRect(0, 0, w, 1), paintOf('#FFFFFF', 0.5));
    canvas.restore();
  }, { stand: { colour: C.hazard }, pad: 5, density: 3 });
}

/** The front edge of the workbench. */
export function benchSheet(width: number, height: number): Sheet {
  const w = Math.ceil(width);
  const h = Math.round(height);
  return drawSheet(`bench-${w}-${h}`, w, h, (canvas) => {
    canvas.drawRect(Skia.XYWHRect(-14, -3, w + 28, 12), blurred(paintOf('#1A0C02', 0.7), 5));
    canvas.save();
    canvas.clipRect(Skia.XYWHRect(-14, 0, w + 28, h + 14), ClipOp.Intersect, true);
    canvas.drawRect(Skia.XYWHRect(-14, 0, w + 28, h + 14), gradient({ x: 0, y: 0 }, { x: 0, y: h }, ['#B8854E', '#8A5A2F', '#6B4526', '#4C2F17'], [0, 0.16, 0.24, 1]));
    noise(canvas, w, h, 0.008, 0.3, 0.9, { octaves: 3, seed: 15, contrast: 3 });
    noise(canvas, w, h, 0.03, 0.9, 0.5, { octaves: 2, seed: 4, contrast: 2.4 });
    canvas.drawRect(Skia.XYWHRect(-14, 0, w + 28, 1.3), paintOf('#FFE3B3', 0.6));
    canvas.restore();
  }, { rank: 0, stand: { colour: '#6B4526' }, pad: 14, density: 2 });
}

/** The front of a pressed-steel toolbox, knocked about at the corners. */
export function toolboxSheet(width: number, height: number): Sheet {
  const w = Math.round(width);
  const h = Math.round(height);
  return drawSheet(`toolbox-${w}-${h}`, w, h, (canvas) => {
    canvas.drawRRect(box(3, h - 5, w - 6, 9, 4), blurred(paintOf('#140700', 0.85), 3));
    enamel(canvas, w, h, [C.redLight, C.red, C.redDark], 7);
    // Pressed ribs along the top and bottom of the panel.
    for (const y of [6.5, h - 8]) {
      canvas.drawRRect(box(8, y, w - 16, 2.2, 1.1), paintOf('#5E0F08', 0.65));
      canvas.drawRRect(box(8, y + 1.7, w - 16, 1.1, 0.5), paintOf('#FFFFFF', 0.3));
    }
    // Paint gone from the corners down to bare metal.
    canvas.save();
    canvas.clipRRect(box(0, 0, w, h, 7), ClipOp.Intersect, true);
    for (const [x, y, r] of [[0, 0, 11], [w, h, 13], [w, 0, 8], [0, h, 9], [w * 0.47, 0, 4]] as const) {
      // Only the corner itself is worn, not a whole sheet for the sake of five of them.
      canvas.save();
      canvas.clipRect(Skia.XYWHRect(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2), ClipOp.Intersect, false);
      canvas.saveLayer();
      canvas.drawCircle(x, y, r, paintOf('#B9C1C7'));
      canvas.drawCircle(x, y, r, paintOf('#5A1A12', 0.7, 1.2));
      wear(canvas, w, h, 1.9, 7, 0.22, true);
      canvas.restore();
      canvas.restore();
    }
    canvas.restore();
  }, { rank: 0, stand: { colour: C.red, radius: 7 }, pad: 12, density: 2.5 });
}

/** The dark inside of the box, behind the tool that is standing in it. */
export function boxInsideSheet(width: number, height: number): Sheet {
  const w = Math.round(width);
  const h = Math.round(height);
  return drawSheet(`inside-${w}-${h}`, w, h, (canvas) => {
    canvas.drawRRect(box(0, 0, w, h, 5), gradient({ x: 0, y: 0 }, { x: 0, y: h }, ['#8E2018', '#4A0D08', '#1D0503']));
    canvas.drawRRect(box(0.6, 0.6, w - 1.2, h, 5), paintOf('#FFB4A8', 0.45, 1.2));
  }, { rank: 0, stand: { colour: '#4A0D08', radius: 5 }, pad: 2 });
}

/** A sprung steel catch. */
export function catchSheet(size: number): Sheet {
  const w = Math.round(size);
  const h = Math.round(size * 0.92);
  return drawSheet(`catch-${w}`, w, h, (canvas) => {
    canvas.drawRRect(box(1, 2.5, w, h, 2.5), blurred(paintOf('#1A0500', 0.6), 1.6));
    canvas.drawRRect(box(0, 0, w, h, 2.5), gradient({ x: 0, y: 0 }, { x: 0, y: h }, ['#FBFCFC', '#C2C9CE', '#8E979E', '#6A737A'], [0, 0.3, 0.72, 1]));
    canvas.drawRRect(box(w * 0.2, h * 0.52, w * 0.6, h * 0.2, 1.4), paintOf('#3A4248', 0.75));
    canvas.drawRRect(box(0.4, 0.4, w - 0.8, h - 0.8, 2.5), paintOf('#2B3136', 0.6, 0.8));
  }, { stand: { colour: '#C2C9CE', radius: 2.5 }, pad: 5, density: 3 });
}

/** A brass frame with a card slid into it. */
export function cardHolderSheet(width: number, height: number): Sheet {
  const w = Math.round(width);
  const h = Math.round(height);
  return drawSheet(`holder-${w}-${h}`, w, h, (canvas) => {
    canvas.drawRRect(box(1, 2, w, h, 3), blurred(paintOf('#240500', 0.6), 1.8));
    canvas.drawRRect(box(0, 0, w, h, 3), gradient({ x: 0, y: 0 }, { x: w * 0.3, y: h }, ['#FBE9AE', '#D9AF45', '#94701F'], [0, 0.45, 1]));
    canvas.save();
    const card = box(3.4, 3.4, w - 6.8, h - 6.8, 1.5);
    canvas.clipRRect(card, ClipOp.Intersect, true);
    canvas.drawRRect(card, gradient({ x: 0, y: 0 }, { x: 0, y: h }, ['#E8DBB6', '#F8F0D8', '#F1E5C3'], [0, 0.2, 1]));
    noise(canvas, w, h, 0.4, 0.4, 0.4, { seed: 9, contrast: 2.2 });
    canvas.restore();
    canvas.drawRRect(card, paintOf('#4E390C', 0.7, 0.9));
    canvas.drawRRect(box(0.5, 0.5, w - 1, h - 1, 3), paintOf('#4E390C', 0.55, 0.8));
  }, { stand: { colour: '#D9AF45', radius: 3 }, pad: 5 });
}

/** The lamp's head, hanging from its knuckle at the middle of the top edge. */
export function lampSheet(width: number, lit: boolean): Sheet {
  const w = Math.round(width);
  const h = Math.round(width * 0.98);
  return drawSheet(`lamp-${w}-${lit}`, w, h, (canvas) => {
    const cx = w / 2;
    const mouth = h * 0.86;
    const shape = pathOf(`M${cx - w * 0.13} ${h * 0.27}Q${cx} ${h * 0.2} ${cx + w * 0.13} ${h * 0.27}Q${w * 0.8} ${h * 0.5} ${w * 0.95} ${mouth}H${w * 0.05}Q${w * 0.2} ${h * 0.5} ${cx - w * 0.13} ${h * 0.27}Z`);
    canvas.save();
    canvas.translate(3, 6);
    canvas.drawPath(shape, blurred(paintOf('#1A0A00', 0.5), 4));
    canvas.restore();
    // Collar and switch.
    canvas.drawRRect(box(cx - w * 0.1, 0, w * 0.2, h * 0.3, 3), gradient({ x: cx - w * 0.1, y: 0 }, { x: cx + w * 0.1, y: 0 }, ['#0F1011', '#55585C', '#1B1C1E']));
    canvas.drawRRect(box(cx + w * 0.08, h * 0.12, w * 0.07, h * 0.06, 1), paintOf('#C9CED2'));
    canvas.drawPath(shape, gradient({ x: w * 0.05, y: 0 }, { x: w * 0.95, y: 0 }, ['#6E150E', '#E45645', '#C93226', '#A3231A', '#5E110B'], [0, 0.26, 0.5, 0.76, 1]));
    canvas.save();
    canvas.clipPath(shape, ClipOp.Intersect, true);
    noise(canvas, w, h, 0.4, 0.4, 0.24, { seed: 4 });
    canvas.drawPath(pathOf(`M${cx - w * 0.09} ${h * 0.3}Q${w * 0.27} ${h * 0.5} ${w * 0.17} ${mouth}H${w * 0.25}Q${w * 0.33} ${h * 0.52} ${cx - w * 0.03} ${h * 0.3}Z`), paintOf('#FFFFFF', 0.34));
    canvas.drawRect(Skia.XYWHRect(0, mouth - 3.4, w, 3.4), paintOf('#3E0A06', 0.45));
    canvas.restore();
    const oval = Skia.XYWHRect(w * 0.05, mouth - h * 0.08, w * 0.9, h * 0.17);
    canvas.drawOval(oval, paintOf('#4A0D08'));
    const inner = Skia.XYWHRect(w * 0.085, mouth - h * 0.058, w * 0.83, h * 0.13);
    canvas.drawOval(inner, lit ? glow({ x: cx, y: mouth }, w * 0.45, ['#FFFFFF', '#FFF7CF', '#FFDF83'], [0, 0.45, 1]) : gradient({ x: 0, y: mouth - 5 }, { x: 0, y: mouth + 6 }, ['#8B8371', '#D8D0BB']));
    if (lit) canvas.drawOval(inner, blurred(paintOf('#FFF3B8', 0.75), 5));
  }, { rank: lit ? 2 : 1, stand: lit ? undefined : { colour: '#A3231A', radius: w / 2 }, pad: 14, density: 3 });
}

/** The beam at its full reach; it is turned and stretched to where it points. */
export const BEAM = { w: 170, h: 300 };
export function beamSheet(): Sheet {
  const { w, h } = BEAM;
  return drawSheet('beam', w, h, (canvas) => {
    const cone = pathOf(`M${w * 0.4} 20L${w * 0.6} 20L${w * 0.92} ${h}Q${w / 2} ${h + 22} ${w * 0.08} ${h}Z`);
    const paint = gradient({ x: 0, y: 20 }, { x: 0, y: h }, ['rgba(255,240,178,0.62)', 'rgba(255,240,178,0.24)', 'rgba(255,240,178,0.02)'], [0, 0.42, 1]);
    canvas.drawPath(cone, blurred(paint, 5));
  }, { rank: 2, pad: 26, density: 1 });
}

/** The pool of light it makes, `size` across. */
export function poolSheet(size: number): Sheet {
  const w = Math.round(size);
  const h = Math.round(size * 1.12);
  return drawSheet(`pool-${w}`, w, h, (canvas) => {
    canvas.scale(1, h / w);
    canvas.drawCircle(w / 2, w / 2, w / 2, glow({ x: w / 2, y: w / 2 }, w / 2, ['rgba(255,244,196,0.5)', 'rgba(255,241,186,0.34)', 'rgba(255,238,176,0.12)', 'rgba(255,238,176,0)'], [0, 0.5, 0.78, 1]));
  }, { rank: 2, density: 1.5 });
}

/** The dark round the pool of light: far bigger than the screen, with a hole in it. */
export function gloomSheet(size: number, hole: number): Sheet {
  const w = Math.round(size);
  const r = w / 2;
  return drawSheet(`gloom-${w}-${Math.round(hole)}`, w, w, (canvas) => {
    canvas.drawRect(Skia.XYWHRect(0, 0, w, w), glow({ x: r, y: r }, r, ['rgba(22,10,2,0)', 'rgba(22,10,2,0.08)', 'rgba(22,10,2,0.62)', 'rgba(18,8,2,0.72)', 'rgba(14,6,2,0.8)'], [0, (hole * 0.5) / r, (hole * 0.92) / r, (hole * 1.6) / r, 1]));
  }, { rank: LATER, density: 0.25 });
}

/** A luggage label big enough to read the lamp's choice off. */
export function docketSheet(width: number, height: number): Sheet {
  const w = Math.round(width);
  const h = Math.round(height);
  return drawSheet(`docket-${w}-${h}`, w, h, (canvas) => {
    const cut = 26;
    const shape = pathOf(`M${cut} 0H${w - cut}L${w} ${cut}V${h - 5}Q${w} ${h} ${w - 5} ${h}H5Q0 ${h} 0 ${h - 5}V${cut}Z`);
    canvas.save();
    canvas.translate(2, 6);
    canvas.drawPath(shape, blurred(paintOf('#0E0500', 0.75), 7));
    canvas.restore();
    canvas.drawPath(shape, gradient({ x: 0, y: 0 }, { x: w * 0.5, y: h }, ['#F7ECCF', '#EEDDB0', '#DCC68F'], [0, 0.5, 1]));
    canvas.save();
    canvas.clipPath(shape, ClipOp.Intersect, true);
    noise(canvas, w, h, 0.3, 0.34, 0.42, { octaves: 3, seed: 6, contrast: 2.6 });
    noise(canvas, w, h, 0.012, 0.018, 0.4, { seed: 13, contrast: 2.2 });
    canvas.save();
    canvas.translate(1.2, 1.2);
    canvas.drawPath(shape, paintOf('#FFFFFF', 0.6, 2));
    canvas.restore();
    canvas.restore();
    canvas.drawPath(shape, paintOf('#6E5524', 0.6, 1));
    canvas.drawCircle(w / 2, 17, 9, paintOf('#B07F3F'));
    canvas.drawCircle(w / 2, 17, 9, paintOf('#5F4014', 0.7, 1));
    canvas.drawCircle(w / 2, 17, 4.4, paintOf('#1E1006'));
  }, { stand: { colour: '#EEDDB0', radius: 5 }, pad: 18, density: 2 });
}

/** A button in the same enamel as the sign, or in hazard yellow. */
export function buttonSheet(tone: 'yellow' | 'green' | 'steel', width: number, height: number): Sheet {
  const w = Math.round(width);
  const h = Math.round(height);
  const colours: Record<typeof tone, [string, string, string]> = {
    yellow: ['#FFDF4D', C.hazard, '#D7A708'],
    green: [C.enamelLight, C.enamel, C.enamelDark],
    steel: ['#E9EDF0', '#BAC2C8', '#8C959C'],
  };
  return drawSheet(`button-${tone}-${w}-${h}`, w, h, (canvas) => enamel(canvas, w, h, colours[tone], 5), { stand: { colour: colours[tone][1], radius: 5 }, pad: 10 });
}

