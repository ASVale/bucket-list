import {
  BlendMode,
  BlurStyle,
  ClipOp,
  PaintStyle,
  Skia,
  StrokeCap,
  TileMode,
  type SkCanvas,
  type SkPath,
} from '@shopify/react-native-skia';

import { densityOf, grainShader } from '../shared/noiseTile';
import { sheetOf, type Sheet, type SheetOptions } from '../shared/sheets';
import type { FoyerLayout } from './layout';
import { colour, STOCKS } from './palette';
import { TEARS } from './print';

/**
 * The ticket office. Paper is drawn once with Skia off screen (torn edge,
 * punched holes, fibre, print) and kept as a picture, so that a dozen tickets
 * can overlap, rotate and fly as ordinary images. A live canvas each would
 * exhaust the browser's WebGL contexts and be wasteful on a phone.
 */
export type { Sheet };

const DENSITY = 2;
const HOLE_PITCH = 9;
const HOLE = 1.7;
const NOTCH = 7;

/** A sheet of this form's own: see `shared/sheets.ts`. */
export const drawSheet = (
  key: string,
  w: number,
  h: number,
  pad: number,
  draw: (canvas: SkCanvas) => void,
  options?: Pick<SheetOptions, 'rank' | 'stand'>,
): Sheet => sheetOf(`cinema-tickets/${key}`, w, h, draw, { ...options, pad, density: DENSITY });

export function inkPaint(hex: string, alpha = 1, stroke?: number) {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(hex));
  paint.setAlphaf(alpha);
  if (stroke) {
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeWidth(stroke);
    paint.setStrokeCap(StrokeCap.Round);
  }
  return paint;
}

/** Repeatable random numbers, so an edge is torn the same way every time. */
export function randomFrom(seed: number) {
  let state = seed * 7919 + 104729;
  return () => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return state / 0x7fffffff;
  };
}

/** Points along a tear of the given length: how far it strays at each step. */
function tear(length: number, variant: number): { at: number; off: number }[] {
  const random = randomFrom(variant + 1);
  const points: { at: number; off: number }[] = [];
  let drift = 0;
  for (let at = NOTCH; at <= length - NOTCH; at += 1.5 + random()) {
    drift = drift * 0.72 + (random() - 0.5) * 2.3;
    // Between holes the paper tears freely; at a hole it is pulled back in.
    const toHole = Math.abs(((at / HOLE_PITCH) % 1) - 0.5) * 2;
    points.push({ at, off: drift * (0.45 + 0.75 * (1 - toHole)) });
  }
  return points;
}

/** Paper colour, light from the top left, blotches, fibre. Clip first. */
function paper(canvas: SkCanvas, w: number, h: number, fill: string, seed: number) {
  const area = Skia.XYWHRect(-6, -6, w + 12, h + 12);
  canvas.drawRect(area, inkPaint(fill));

  const light = Skia.Paint();
  light.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: 0, y: 0 },
      { x: w * 0.7, y: h },
      ['rgba(255,255,255,0.28)', 'rgba(255,255,255,0)', 'rgba(74,36,8,0.16)'].map((c) =>
        Skia.Color(c),
      ),
      [0, 0.45, 1],
      TileMode.Clamp,
    ),
  );
  canvas.drawRect(area, light);

  // The strength goes in the matrix, because a colour filter overrides the
  // paint's own alpha.
  const noise = (freqX: number, freqY: number, octaves: number, alpha: number, mode: BlendMode) => {
    const paint = Skia.Paint();
    paint.setShader(grainShader({ freqX, freqY, octaves, seed }, densityOf(canvas)));
    const grey = [1.6, 0, 0, 0, -0.3];
    paint.setColorFilter(
      Skia.ColorFilter.MakeMatrix([...grey, ...grey, ...grey, 0, 0, 0, 0, alpha]),
    );
    paint.setBlendMode(mode);
    canvas.drawRect(area, paint);
  };
  noise(0.03, 0.045, 2, 0.2, BlendMode.SoftLight);
  noise(0.9, 1.1, 3, 0.55, BlendMode.SoftLight);

  const random = randomFrom(seed + 40);
  for (let count = 0; count < (w * h) / 420; count++) {
    const x = random() * w;
    const y = random() * h;
    const dark = random() > 0.45;
    const fibre = inkPaint(dark ? '#5A3512' : '#FFFFFF', dark ? 0.16 : 0.4, 0.4);
    canvas.drawLine(x, y, x + (random() - 0.5) * 7, y + (random() - 0.5) * 4, fibre);
  }
}

/** The pale, soaked-up core of the card that shows where it was ripped. */
function tornFibres(canvas: SkCanvas, edge: SkPath) {
  canvas.drawPath(edge, inkPaint('#5A3512', 0.22, 4.2));
  canvas.drawPath(edge, inkPaint('#FFF9EA', 0.9, 2.6));
}

function punch(canvas: SkCanvas, points: { x: number; y: number }[], radius: number) {
  const hole = inkPaint('#000000');
  hole.setBlendMode(BlendMode.Clear);
  points.forEach(({ x, y }) => canvas.drawCircle(x, y, radius, hole));
}

const holesAlong = (length: number) => {
  const holes: number[] = [];
  for (let at = NOTCH + HOLE_PITCH / 2; at < length - NOTCH; at += HOLE_PITCH) holes.push(at);
  return holes;
};

function svgPath(d: string): SkPath {
  return Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make();
}

/** Main part of a ticket: rolled-off left edge, torn right edge. */
function bodyShape(w: number, h: number, variant: number) {
  const points = tear(h, variant).map(({ at, off }) => `L${w + off} ${at}`);
  const r = 5;
  const outline = svgPath(
    `M${r} 0 L${w - NOTCH} 0 A${NOTCH} ${NOTCH} 0 0 0 ${w} ${NOTCH} ${points.join(' ')} ` +
      `L${w} ${h - NOTCH} A${NOTCH} ${NOTCH} 0 0 0 ${w - NOTCH} ${h} L${r} ${h} ` +
      `Q0 ${h} 0 ${h - r} L0 ${r} Q0 0 ${r} 0 Z`,
  );
  const edge = svgPath(`M${w} ${NOTCH} ${points.join(' ')} L${w} ${h - NOTCH}`);
  return { outline, edge };
}

/** A stub lying on its side, torn edge at the bottom: exactly the body's match. */
function stubShape(w: number, h: number, variant: number) {
  const points = tear(w, variant).map(({ at, off }) => `L${at} ${h - off}`);
  const r = 7;
  const outline = svgPath(
    `M0 ${h - NOTCH} A${NOTCH} ${NOTCH} 0 0 1 ${NOTCH} ${h} ${points.join(' ')} ` +
      `L${w - NOTCH} ${h} A${NOTCH} ${NOTCH} 0 0 1 ${w} ${h - NOTCH} L${w} ${r} ` +
      `Q${w} 0 ${w - r} 0 L${r} 0 Q0 0 0 ${r} Z`,
  );
  const edge = svgPath(`M${NOTCH} ${h} ${points.join(' ')} L${w - NOTCH} ${h}`);
  return { outline, edge };
}

const EDGE_PAD = 4;
const SHADOW_PAD = 16;

export function bodySheet(w: number, h: number, variant: number): Sheet {
  return drawSheet(`body-${w}-${h}-${variant}`, w, h, EDGE_PAD, (canvas) => {
    const { outline, edge } = bodyShape(w, h, variant);
    canvas.save();
    canvas.clipPath(outline, ClipOp.Intersect, true);
    paper(canvas, w, h, colour.cream, 11 + variant);

    // A projector beam from the bottom corner, as faint as a watermark.
    const beam = inkPaint(colour.faded, 0.1);
    for (let ray = 0; ray < 9; ray++) {
      const from = ((3 + ray * 10) * Math.PI) / 180;
      const to = from + (5 * Math.PI) / 180;
      const far = w * 1.2;
      canvas.drawPath(
        svgPath(
          `M${w - 8} ${h - 6} L${w - 8 - Math.cos(from) * far} ${h - 6 - Math.sin(from) * far} ` +
            `L${w - 8 - Math.cos(to) * far} ${h - 6 - Math.sin(to) * far} Z`,
        ),
        beam,
      );
    }

    // Printed frame: a heavy rule and a hairline with bitten corners.
    const frame = (inset: number, bite: number) => {
      const [l, t, r, b] = [inset + 5, inset, w - inset - 3, h - inset];
      return svgPath(
        `M${l + bite} ${t} L${r - bite} ${t} Q${r - bite} ${t + bite} ${r} ${t + bite} ` +
          `L${r} ${b - bite} Q${r - bite} ${b - bite} ${r - bite} ${b} L${l + bite} ${b} ` +
          `Q${l + bite} ${b - bite} ${l} ${b - bite} L${l} ${t + bite} Q${l + bite} ${t + bite} ${l + bite} ${t} Z`,
      );
    };
    canvas.drawPath(frame(6, 7), inkPaint(colour.faded, 0.75, 1.3));
    canvas.drawPath(frame(9, 6), inkPaint(colour.faded, 0.5, 0.6));

    tornFibres(canvas, edge);
    canvas.restore();
    punch(canvas, holesAlong(h).map((y) => ({ x: w, y })), HOLE);
    punch(canvas, holesAlong(h).map((y) => ({ x: 0, y })), HOLE);
  }, { stand: { colour: colour.cream, radius: 5 } });
}

/** `w` is the long side: the stub is drawn as it will lie in the pile. */
export function stubSheet(w: number, h: number, stock: string, variant: number): Sheet {
  return drawSheet(`stub-${w}-${h}-${stock}-${variant}`, w, h, EDGE_PAD, (canvas) => {
    const { outline, edge } = stubShape(w, h, variant);
    canvas.save();
    canvas.clipPath(outline, ClipOp.Intersect, true);
    paper(canvas, w, h, stock, 23 + variant);
    canvas.drawRRect(
      Skia.RRectXY(Skia.XYWHRect(5, 5, w - 10, h - 13), 4, 4),
      inkPaint(colour.ink, 0.32, 0.9),
    );
    tornFibres(canvas, edge);
    canvas.restore();
    punch(canvas, holesAlong(w).map((x) => ({ x, y: h })), HOLE);
  }, { stand: { colour: stock, radius: 7 } });
}

/** One ticket of the joined strip, perforated to its neighbours. */
export function stripSheet(w: number, h: number, stock: string): Sheet {
  return drawSheet(`strip-${w}-${h}-${stock}`, w, h, 0, (canvas) => {
    canvas.save();
    canvas.clipRect(Skia.XYWHRect(0, 0, w, h), ClipOp.Intersect, true);
    paper(canvas, w, h, stock, 5);
    canvas.drawRect(Skia.XYWHRect(5, 5, w - 10, h - 10), inkPaint(colour.ink, 0.28, 0.8));
    canvas.drawLine(w, 0, w, h, inkPaint('#5A3512', 0.4, 1));
    canvas.restore();
    const holes: { x: number; y: number }[] = [];
    for (let y = 9; y < h - 6; y += 6.5) holes.push({ x: 0, y }, { x: w, y });
    punch(canvas, holes, 1.5);
    punch(canvas, [0, w].flatMap((x) => [{ x, y: 0 }, { x, y: h }]), 4.5);
  }, { stand: { colour: stock } });
}

/** Soft shadow in the shape of a ticket part, laid under it separately. */
export function shadowSheet(kind: 'body' | 'stub', w: number, h: number): Sheet {
  return drawSheet(`shadow-${kind}-${w}-${h}`, w, h, SHADOW_PAD, (canvas) => {
    const { outline } = kind === 'body' ? bodyShape(w, h, 0) : stubShape(w, h, 0);
    const soft = inkPaint('#0A0103', 0.62);
    soft.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 5, true));
    canvas.drawPath(outline, soft);
  }, { rank: 2 });
}

/**
 * Every sheet a tick or a shuffle could call for. Have them painted while
 * nothing is moving: drawing one mid-flight drops frames.
 */
export function paperOrders({ ticket, strip }: FoyerLayout): Sheet[] {
  const { w, h, stubW } = ticket;
  const tears = Array.from({ length: TEARS }, (_, variant) => variant);
  return [
    ...tears.map((variant) => bodySheet(w - stubW, h, variant)),
    ...STOCKS.flatMap((stock) => [
      ...tears.map((variant) => stubSheet(h, stubW, stock, variant)),
      stripSheet(strip.itemW, strip.h, stock),
    ]),
  ];
}
