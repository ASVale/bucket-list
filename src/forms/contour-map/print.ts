import {
  BlendMode, ClipOp, createPicture, PaintStyle, Skia, StrokeCap, StrokeJoin, TileMode,
  type SkCanvas, type SkFont, type SkPaint, type SkPath, type SkPicture,
} from '@shopify/react-native-skia';
import { PixelRatio } from 'react-native';

import { sheetOf, type Sheet } from '../shared/sheets';
import type { Furniture } from './furniture';
import type { Layout } from './layout';
import { colour } from './palette';
import { TOWNS } from './parks';
import { spotOf } from './place';
import type { FaceOf } from './Printed';
import { ground } from './sheet';

/**
 * Everything that was printed before anyone went anywhere: the paper, the sea,
 * the coast and the border. It is a third of a megabyte of lines and never
 * changes, so it is drawn once as a picture of the whole sheet, which is what
 * moves while the map is moving, and drawn again as lines wherever it stops
 * close in.
 *
 * Told how many pixels there are to a point, it works out the outline of each
 * long line once and fills that. It comes to the same pixels, and a phone,
 * which paints a few rows at a time, need not find its way round the whole coast
 * again for every few rows (six times quicker).
 */
function print(canvas: SkCanvas, layout: Layout, of: Furniture, face: FaceOf, k: number, density?: number) {
  const { map, origin, s } = layout;
  const px = 1 / (k * s);
  const paints: SkPaint[] = [];
  const ink = (color: string, opacity = 1, width?: number, round = false) => {
    const paint = Skia.Paint();
    paints.push(paint);
    paint.setAntiAlias(true);
    paint.setColor(Skia.Color(color));
    paint.setAlphaf(opacity);
    if (width !== undefined) {
      paint.setStyle(PaintStyle.Stroke);
      paint.setStrokeWidth(width);
      paint.setStrokeJoin(StrokeJoin.Round);
      if (round) paint.setStrokeCap(StrokeCap.Round);
    }
    return paint;
  };
  const outlines: SkPath[] = [];
  const line = (path: SkPath, color: string, width: number, opacity = 1, round = false) => {
    const outline = density
      ? Skia.Path.Stroke(path, { width: width * px, join: StrokeJoin.Round, cap: round ? StrokeCap.Round : StrokeCap.Butt, precision: k * s * density })
      : null;
    if (outline) outlines.push(outline);
    canvas.drawPath(outline ?? path, outline ? ink(color, opacity) : ink(color, opacity, width * px, round));
  };

  canvas.drawPath(of.sheet, ink(colour.paper));
  canvas.save();
  canvas.clipPath(of.water, ClipOp.Intersect, true);
  canvas.drawPath(of.water, ink(colour.sea));
  canvas.drawPath(of.graticule, ink(colour.seaInk, 0.45, 0.45 / k));
  for (const { text, way, size } of of.seas) {
    const font = face('italic', size);
    if (font) along(canvas, text, way, font, ink(colour.seaInk, 0.85));
  }

  canvas.translate(origin.x, origin.y);
  canvas.scale(s, s);
  const [shores, others, britain] = [ground.shores(), ground.others(), ground.britain()];
  canvas.drawPath(shores[3], ink(colour.shallows, 0.16));
  canvas.drawPath(shores[1], ink(colour.shallows, 0.26));
  canvas.drawPath(shores[0], ink(colour.shallows, 0.36));
  // Close in, the lines along the shore would be railway tracks: the far ones go first.
  const fade = Math.max(0.25, Math.min(1, 1.5 - k * 0.16));
  shores.forEach((shore, i) => line(shore, colour.seaInk, 0.55, (0.72 - i * 0.13) * (i === 0 ? 1 : fade)));
  canvas.drawPath(others, ink(colour.abroad));
  line(others, '#8C8166', 0.55);
  canvas.drawPath(britain, ink(colour.land));
  canvas.save();
  canvas.clipPath(britain, ClipOp.Intersect, true);
  line(britain, '#C9B183', 3.4, 0.4);
  canvas.restore();
  line(ground.rivers(), colour.waterLine, 0.8, k > 1.6 ? 0.55 : 0.38, true);
  canvas.drawPath(ground.lochs(), ink(colour.water, 0.75));
  line(ground.lochs(), colour.waterLine, 0.55);
  const dashes = ink(colour.inkSoft, 0.6, 0.8 * px, true);
  dashes.setPathEffect(Skia.PathEffect.MakeDash([260, 170, 20, 170], 0));
  canvas.drawPath(ground.marches(), dashes);
  line(britain, colour.ink, 1.05);

  // A ring and a name for each town, and the smaller ones only when there is room.
  const small = k >= 2.6 ? face('italic', 10.4) : null;
  if (small) {
    const [halo, name, ring] = [ink(colour.land, 1, 2.4), ink(colour.inkSoft), ink(colour.ink, 1, 0.8)];
    for (const [text, lat, lng, rank] of TOWNS) {
      if (rank === 2 && k < 3.6) continue;
      const { x, y } = spotOf(lat, lng);
      canvas.save();
      canvas.translate(x, y);
      canvas.scale(px, px);
      canvas.drawCircle(0, 0, 2.1, ink(colour.land));
      canvas.drawCircle(0, 0, 2.1, ring);
      canvas.drawCircle(0, 0, 0.6, ink(colour.ink));
      canvas.drawText(text, 5, 3.2, halo, small);
      canvas.drawText(text, 5, 3.2, name, small);
      canvas.restore();
    }
  }
  canvas.restore();

  const tiny = face('roman', 7.6);
  if (tiny) for (const { text, x, y } of of.degrees) canvas.drawText(text, x, y, ink(colour.inkSoft, 0.8), tiny);
  canvas.drawPath(of.ladder, ink(colour.ink));
  canvas.drawPath(of.rules, ink(colour.ink, 1, 0.7));

  // Browner at the edges, where it has been held.
  const edge = 26;
  const sides: [number, number, number, number, [number, number], [number, number]][] = [
    [0, 0, map.w, edge, [0, 0], [0, edge]], [0, map.h - edge, map.w, edge, [0, map.h], [0, map.h - edge]],
    [0, 0, edge, map.h, [0, 0], [edge, 0]], [map.w - edge, 0, edge, map.h, [map.w, 0], [map.w - edge, 0]],
  ];
  for (const [x, y, w, h, [ax, ay], [bx, by]] of sides) {
    const paint = ink('#8A6A3A');
    paint.setBlendMode(BlendMode.Multiply);
    paint.setShader(Skia.Shader.MakeLinearGradient(
      Skia.Point(ax, ay), Skia.Point(bx, by),
      [0.2, 0.09, 0.025, 0].map((a) => Skia.Color(`rgba(138,106,58,${a})`)), [0, 0.35, 0.7, 1], TileMode.Clamp,
    ));
    canvas.drawRect(Skia.XYWHRect(x, y, w, h), paint);
  }
  [...paints, ...outlines].forEach((done) => done.dispose());
}

/** Letters set one by one along a curve, from its start. */
function along(canvas: SkCanvas, text: string, [a, c, b]: Furniture['seas'][number]['way'], font: SkFont, paint: SkPaint) {
  // How far each letter moves the pen on, which for a space is more than the ink in it. Spaced to fill nine tenths
  // of the curve, up to a point, and set about its middle.
  const steps = font.getGlyphWidths(font.getGlyphIDs(text));
  const close = steps.reduce((sum, step) => sum + step, 0);
  const curve = (Math.hypot(b.x - a.x, b.y - a.y) + Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(b.x - c.x, b.y - c.y)) / 2;
  const gap = Math.max(0, Math.min(font.getSize() * 0.34, (curve * 0.9 - close) / Math.max(1, steps.length - 1)));
  let t = Math.max(0, (1 - (close + gap * (steps.length - 1)) / curve) / 2);
  const on = () => ({ x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * c.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * c.y + t * t * b.y });
  let at = on();
  for (const [i, letter] of [...text].entries()) {
    const wide = (steps[i] ?? 0) + gap;
    // How fast the curve runs here, to go as far along it as the letter is wide.
    const dx = 2 * (1 - t) * (c.x - a.x) + 2 * t * (b.x - c.x);
    const dy = 2 * (1 - t) * (c.y - a.y) + 2 * t * (b.y - c.y);
    canvas.save();
    canvas.translate(at.x, at.y);
    canvas.rotate((Math.atan2(dy, dx) * 180) / Math.PI, 0, 0);
    canvas.drawText(letter, 0, 0, paint, font);
    canvas.restore();
    t += wide / (Math.hypot(dx, dy) || 1);
    at = on();
  }
}

const NOTHING: Sheet = { key: '', w: 1, h: 1, pad: 0, uri: '', hold: () => () => {}, listen: () => () => {} };

/** The whole sheet, painted a few rows at a time and kept. */
export function wholeSheet(layout: Layout, of: Furniture, face: FaceOf & { ready: boolean }): Sheet {
  // A sheet is drawn once for its name, so it must not be begun before there is type to set it in.
  if (!face.ready) return NOTHING;
  const { width, height, map, frame, fontScale } = layout;
  const name = `contour-map/print/${[width, height, map.w, map.h, frame.y0, frame.y1, fontScale].map((n) => Math.round(n * 100)).join('/')}`;
  // A pixel for a pixel of the screen's, as sharp as it can be seen: anywhere closer it is drawn again as lines
  // (`Lines`), and this is only what goes by on the way there. A screen with few of its own gets some over.
  const density = Math.max(2, Math.min(map.w > 600 ? 2.5 : 4, PixelRatio.get()));
  return sheetOf(name, map.w, map.h, (canvas) => print(canvas, layout, of, face, 1, density), {
    density, opaque: true, rank: 0, stand: { colour: colour.paper },
  });
}

/** The same as lines, for a sheet that has stopped at this zoom. */
export const linesAt = (layout: Layout, of: Furniture, face: FaceOf, k: number): SkPicture =>
  createPicture((canvas) => print(canvas, layout, of, face, k), Skia.XYWHRect(0, 0, layout.map.w, layout.map.h));
