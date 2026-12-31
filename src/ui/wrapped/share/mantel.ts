/**
 * The picture of the year: a mantelpiece with the year's objects on it, a
 * framed sign above and an engraved brass plate under each object. Painted
 * with Skia so that it can be made off screen as a PNG (`makePicture.ts`), and
 * so in a browser this file is only ever reached through `withEngine`.
 *
 * What is on it is decided in `mantelModel.ts`; this file only draws. All of
 * it is drawn: no photograph, crest or cover, and none of the person's notes.
 *
 * Drawn on a sheet 393 units wide, the width of the prototype it comes from
 * (`docs/mockups/wrapped/a-lap-of-honour.html`, the last card), and 4:5.
 */
import {
  BlurStyle, ClipOp, FilterMode, MipmapMode, PaintStyle, Skia, StrokeCap, StrokeJoin, TileMode,
  type SkCanvas, type SkFont, type SkPaint, type SkParagraph, type SkPath, type SkTypeface, type SkTypefaceFontProvider,
} from '@shopify/react-native-skia';

import { sharedTypeface } from '@/forms/shared/typeface';
import { fontAssets } from '@/theme/fonts';

import type { MantelModel, Piece, Plate } from './mantelModel';

/**
 * 1080 by 1350: four to five, upright. It is the tallest shape that a feed, a
 * message and a photo library all show whole, 1080 across is as wide as any of
 * them keeps, and it leaves room on the finale for the two buttons under it.
 */
/** The plate of a best thing whose title is too long to sit beside its score may be this wide, in the sheet's units. */
const LONG_PLATE = 128;
/** The side of the square of paper grain that is laid like tiles over the sheet, in the picture's own dots. */
const GRAIN_TILE = 256;
/** How many bands a wash over the whole sheet is laid in, with a frame let through after each. */
const BANDS = 3;

export const PICTURE = { width: 1080, height: 1350 } as const;

const W = 393;
const H = (W * PICTURE.height) / PICTURE.width;
/** The top of the shelf: everything stands on this line. */
const S = 357;
const MID = W / 2;

const FACES = {
  caps: fontAssets.Cinzel_500Medium,
  capsBold: fontAssets.Cinzel_700Bold,
  italic: fontAssets.PlayfairDisplay_700Bold_Italic,
  figure: fontAssets.YesevaOne_400Regular,
  hand: fontAssets.LibreBaskerville_400Regular_Italic,
  poster: fontAssets.BarlowCondensed_600SemiBold,
  // Stands in for a letter the others do not have: Greek, Cyrillic, Vietnamese.
  spare: fontAssets.Inter_700Bold,
} as const;
type Face = keyof typeof FACES;
export type MantelFaces = Record<Face, SkTypeface>;

/** The typefaces the picture is lettered in, read from the app's own files. Throws if one cannot be read. */
export async function mantelFaces(): Promise<MantelFaces> {
  const names = Object.keys(FACES) as Face[];
  const read = await Promise.all(names.map((name) => sharedTypeface(FACES[name])));
  const faces: Partial<MantelFaces> = {};
  names.forEach((name, at) => {
    const face = read[at];
    if (!face) throw new Error(`The lettering could not be read: ${name}`);
    faces[name] = face;
  });
  return faces as MantelFaces;
}

const colour = {
  wall: '#B8C6AB', sprig: '#9FB092', bud: '#D9C98F', shade: '#1E2B1E',
  frame: '#4A3220', mount: '#FAF5E6', gilt: '#B9963F', inkSoft: '#5B5340', ink: '#1D373D',
  claret: '#8E1F2B', brassInk: '#33230A', paper: '#FBF6E6', pen: '#1F3F7A',
  tealTop: '#2D504D', tealDeep: '#1A3432', credit: '#C9D6C4',
} as const;
const BRASS: [number, string][] = [[0, '#F6E6A8'], [0.3, '#E3BF62'], [0.68, '#C39536'], [1, '#E4C36C']];
const SPINES = ['#A3162A', '#1D3A6E', '#E0952B', '#2F7D5B', '#6B4423', '#C4561D', '#24445C', '#7E3560', '#D9C7A3', '#0B4F3C', '#B57A00', '#4B2E46'];

/** The glazes of a group's mugs: the lit side, the shaded side, the rim. */
const MUGS: [string, string, string][] = [
  ['#C8473A', '#8E2620', '#E07A66'], ['#3F7FA8', '#1F4E6E', '#7FB2D0'], ['#E3A83A', '#B07514', '#F5CB78'], ['#3E8A66', '#1F573E', '#7BB798'],
  ['#8A5A8E', '#573160', '#B98CBC'], ['#E8DFC8', '#B8AB8A', '#FBF6E6'], ['#D9764A', '#9C4520', '#EFA27C'], ['#33495C', '#1A2833', '#6A8296'],
];

/** The same every time for the same two numbers, so that a picture made twice is the same picture. */
const wob = (i: number, k = 1) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

interface Set { text: string; face: Face; size: number; tracking: number }
interface Laid { piece: Piece; left: number; right: number; plate: number; top: Set; bottom: Set }

type Bin = { dispose(): void }[];

/**
 * Paint the mantelpiece to fill `size`. Call `mantelFaces()` first and pass
 * what it gives.
 */
export function drawMantel(canvas: SkCanvas, model: MantelModel, size: { width: number; height: number }, faces: MantelFaces): void {
  const steps = mantelInSteps(canvas, model, size, faces);
  while (!steps.next().done);
}

/**
 * The same painting a part at a time: it stops after each part of the picture
 * so that whoever is painting can let the screen draw a frame before the next.
 * In a browser the whole of it at once holds the page still for most of a
 * second, and longer on a slow phone. Stopped early, it still tidies up.
 */
export function* mantelInSteps(canvas: SkCanvas, model: MantelModel, size: { width: number; height: number }, faces: MantelFaces): Generator<void, void, void> {
  const bin: Bin = [];
  try {
    yield* parts(canvas, model, size, faces, bin);
  } finally {
    bin.forEach((made) => made.dispose());
  }
}

function* parts(canvas: SkCanvas, model: MantelModel, size: { width: number; height: number }, faces: MantelFaces, bin: Bin): Generator<void, void, void> {
  const keep = <T extends { dispose(): void }>(made: T): T => {
    bin.push(made);
    return made;
  };

  // ---- paint ----
  const fill = (color: string, opacity = 1): SkPaint => {
    const paint = keep(Skia.Paint());
    paint.setAntiAlias(true);
    paint.setColor(Skia.Color(color));
    if (opacity !== 1) paint.setAlphaf(opacity);
    return paint;
  };
  const line = (color: string, width: number, opacity = 1): SkPaint => {
    const paint = fill(color, opacity);
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeWidth(width);
    paint.setStrokeCap(StrokeCap.Round);
    paint.setStrokeJoin(StrokeJoin.Round);
    return paint;
  };
  const soft = (color: string, opacity: number, blur: number): SkPaint => {
    const paint = fill(color, opacity);
    paint.setMaskFilter(keep(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, blur, true)));
    return paint;
  };
  const graded = (x0: number, y0: number, x1: number, y1: number, stops: [number, string][], opacity = 1): SkPaint => {
    const paint = fill('#000', opacity);
    paint.setShader(keep(Skia.Shader.MakeLinearGradient(
      Skia.Point(x0, y0), Skia.Point(x1, y1), stops.map(([, c]) => Skia.Color(c)), stops.map(([at]) => at), TileMode.Clamp,
    )));
    return paint;
  };
  const round = (cx: number, cy: number, r: number, stops: [number, string][], fx = cx, fy = cy): SkPaint => {
    const paint = fill('#000');
    paint.setShader(keep(Skia.Shader.MakeRadialGradient(
      Skia.Point(fx, fy), r, stops.map(([, c]) => Skia.Color(c)), stops.map(([at]) => at), TileMode.Clamp,
    )));
    return paint;
  };
  const brass = (x: number, y: number, w: number, h: number) => graded(x, y, x + w * 0.25, y + h, BRASS);
  const path = (d: string): SkPath => keep(Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make());
  const box = (x: number, y: number, w: number, h: number, paint: SkPaint, r = 0) => {
    if (r > 0) canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r), paint);
    else canvas.drawRect(Skia.XYWHRect(x, y, w, h), paint);
  };
  /** Draw turned about a point, as a thing leaning. */
  const turned = (degrees: number, x: number, y: number, draw: () => void) => {
    canvas.save();
    canvas.rotate(degrees, x, y);
    draw();
    canvas.restore();
  };

  // ---- lettering ----
  const provider: SkTypefaceFontProvider = keep(Skia.TypefaceFontProvider.Make());
  (Object.keys(FACES) as Face[]).forEach((name) => provider.registerFont(faces[name], name));
  const builder = keep(Skia.ParagraphBuilder.Make({ maxLines: 1 }, provider));
  const probes = (Object.keys(FACES) as Face[]).reduce((all, name) => ({ ...all, [name]: keep(Skia.Font(faces[name], 12)) }), {} as Record<Face, SkFont>);

  /** One line, shaped and kerned. Its width leaves out the space that tracking puts after the last letter. */
  const set = (text: string, face: Face, fontSize: number, color: string, tracking = 0): { para: SkParagraph; width: number; baseline: number } => {
    builder.reset();
    builder.pushStyle({ color: Skia.Color(color), fontFamilies: [face, 'spare'], fontSize, letterSpacing: tracking });
    builder.addText(text);
    const para = keep(builder.build());
    para.layout(4000);
    const [first] = para.getLineMetrics();
    return { para, width: Math.max(0, para.getLongestLine() - tracking), baseline: first?.baseline ?? fontSize };
  };
  const widthOf = ({ text, face, size: fontSize, tracking }: Set) => set(text, face, fontSize, '#000', tracking).width;
  /** `x` is the middle of the line unless `align` says otherwise; `y` is its baseline. */
  const put = (text: string, face: Face, fontSize: number, color: string, x: number, y: number, tracking = 0, align: 0 | 0.5 | 1 = 0.5) => {
    if (!text) return;
    const { para, width, baseline } = set(text, face, fontSize, color, tracking);
    para.paint(canvas, x - width * align, y - baseline);
  };
  /** Every letter of it is in the face or in the spare one. */
  const canLetter = (text: string, face: Face) =>
    [...text].every((letter) => /\s/.test(letter) || (probes[face].getGlyphIDs(letter)[0] ?? 0) !== 0 || (probes.spare.getGlyphIDs(letter)[0] ?? 0) !== 0);

  /** Smaller until it fits; then shorter, a whole word at a time, with a mark to say so. Never cut by an edge. */
  const fitted = (text: string, face: Face, from: number, least: number, most: number, tracking = 0, tail = ''): Set => {
    const at = (words: string, fontSize: number): Set => ({ text: words + tail, face, size: fontSize, tracking: (tracking * fontSize) / from });
    for (let fontSize = from; fontSize >= least - 0.001; fontSize -= 0.4) {
      if (widthOf(at(text, fontSize)) <= most) return at(text, fontSize);
    }
    const words = text.split(' ');
    while (words.length > 1) {
      words.pop();
      const shorter = `${words.join(' ').replace(/[\s,;:.·–-]+$/, '')}…`;
      if (widthOf(at(shorter, least)) <= most) return at(shorter, least);
    }
    const letters = [...(words[0] ?? '')];
    while (letters.length > 1) {
      letters.pop();
      const shorter = `${letters.join('')}…`;
      if (widthOf(at(shorter, least)) <= most) return at(shorter, least);
    }
    return at('', least);
  };
  const putSet = ({ text, face, size: fontSize, tracking }: Set, color: string, x: number, y: number) => put(text, face, fontSize, color, x, y, tracking);

  // ---- the sheet ----
  const k = Math.min(size.width / W, size.height / H);
  canvas.save();
  canvas.drawRect(Skia.XYWHRect(0, 0, size.width, size.height), fill(colour.tealDeep));
  canvas.translate((size.width - W * k) / 2, (size.height - H * k) / 2);
  canvas.scale(k, k);
  canvas.clipRect(Skia.XYWHRect(0, 0, W, H), ClipOp.Intersect, true);

  /** The sheet from its top down to `end`, cut into bands that meet on a whole dot of the picture, so that no join shows. */
  const bands = (end: number): [number, number][] => {
    const cut = (band: number) => (band === BANDS ? end : Math.round(((end * band) / BANDS) * k) / k);
    return Array.from({ length: BANDS }, (_, band) => [cut(band), cut(band + 1)]);
  };

  // ---- the wall: sprigged paper, lit from the top left ----
  const wallEnd = S + 104;
  box(0, 0, W, wallEnd, fill(colour.wall));
  const sprig = path('M0 0v18M0 6q-7-2-8-8M0 6q7-2 8-8M0 13q-6 0-8-5M0 13q6 0 8-5');
  const sprigs = line(colour.sprig, 1.2);
  const buds = fill(colour.bud);
  for (let row = -1; row * 26 < wallEnd; row++) {
    for (let col = 0; col * 44 <= W + 44; col++) {
      const x = col * 44 + (row % 2 === 0 ? 22 : 0);
      const y = 6 + row * 26;
      canvas.save();
      canvas.translate(x, y);
      canvas.drawPath(sprig, sprigs);
      canvas.drawCircle(0, -2, 1.8, buds);
      canvas.restore();
    }
  }
  yield;
  const lit = fill('#000');
  lit.setShader(keep(Skia.Shader.MakeRadialGradient(
    Skia.Point(W * 0.14, 20), 600,
    [Skia.Color('rgba(255,247,218,0.45)'), Skia.Color('rgba(255,255,255,0)'), Skia.Color('rgba(30,43,30,0.4)')], [0, 0.55, 1], TileMode.Clamp,
  )));
  // Any wash over the whole sheet is slow in a browser, so this one and the grain go on in bands, a frame apart.
  for (const [from, to] of bands(wallEnd)) {
    box(0, from, W, to - from, lit);
    yield;
  }

  // ---- the sign, framed and hung from a brass pin ----
  const sign = { x: 42, y: 36, w: 308, h: 176 };
  const signMid = sign.x + sign.w / 2 + 0.5;
  const cord = line('#6B5A3A', 1.2);
  canvas.drawLine(MID, 15, sign.x + 74, sign.y + 6, cord);
  canvas.drawLine(MID, 15, sign.x + sign.w - 74, sign.y + 6, cord);
  canvas.drawCircle(MID + 1, 16.5, 3.8, soft(colour.shade, 0.4, 1.5));
  canvas.drawCircle(MID, 15, 3.6, round(MID, 15, 4.6, [[0, '#FFF3C4'], [0.45, '#E2BC5E'], [1, '#8C661C']], MID - 1.1, 13.9));
  // Its shadow is not turned with it: a soft rectangle set straight is quick to blur, and under this much blur the turn does not show.
  box(sign.x + 10, sign.y + 10, sign.w - 4, sign.h, soft(colour.shade, 0.45, 7));
  turned(0.8, MID, sign.y + sign.h / 2, () => {
    box(sign.x, sign.y, sign.w, sign.h, fill(colour.frame));
    box(sign.x, sign.y, sign.w, 2.5, fill('#8A6A4A'));
    box(sign.x, sign.y + sign.h - 3, sign.w, 3, fill('#2A1A0C'));
    box(sign.x, sign.y, 1.5, sign.h, fill('#6A4A30', 0.7));
    box(sign.x + 9, sign.y + 9, sign.w - 18, sign.h - 18, fill(colour.mount));
    box(sign.x + 9, sign.y + 9, sign.w - 18, 6, fill('#000', 0.12));
    box(sign.x + 9, sign.y + 9, 5, sign.h - 18, fill('#000', 0.08));
    const rule = line(colour.gilt, 1.2);
    rule.setStrokeJoin(StrokeJoin.Miter);
    box(sign.x + 20, sign.y + 20, sign.w - 40, sign.h - 40, rule);
    const fine = line(colour.gilt, 0.5);
    fine.setStrokeJoin(StrokeJoin.Miter);
    box(sign.x + 23.5, sign.y + 23.5, sign.w - 47, sign.h - 47, fine);

    const room = sign.w - 40 - 26;
    const flourish = (y: number, color: string, ends: string) => {
      canvas.drawLine(signMid - 46, y, signMid - 10, y, line(ends, 0.8));
      canvas.drawLine(signMid + 10, y, signMid + 46, y, line(ends, 0.8));
      canvas.drawPath(path(`M${signMid} ${y - 4}l4 4-4 4-4-4z`), fill(color));
    };
    /** A line of the sign, or what stands in for it when the faces have not all its letters. */
    const lettered = (which: 'over' | 'under', face: Face) => {
      const { spare } = model.sign;
      return spare && !canLetter(model.sign[which].toUpperCase() + model.sign[which], face) ? spare[which] : model.sign[which];
    };
    if (model.sign.kind === 'type') {
      const over = fitted(lettered('over', 'caps').toUpperCase(), 'caps', 10, 7, room, 3.2);
      putSet(over, colour.inkSoft, signMid, sign.y + 49);
      const whole: Set = { text: model.sign.name, face: 'italic', size: 25, tracking: 0 };
      if (widthOf(whole) <= room - 24) {
        putSet(whole, colour.ink, signMid, sign.y + 101);
      } else {
        const [first, second] = inTwo(model.sign.name, (words) => widthOf({ ...whole, text: words, size: 21.5 }));
        const widest = Math.max(widthOf({ ...whole, text: first, size: 21.5 }), widthOf({ ...whole, text: second, size: 21.5 }));
        // Both lines at one size: that of whichever needs the most room.
        const fontSize = Math.max(13, Math.min(21.5, (21.5 * room) / Math.max(1, widest)));
        putSet(fitted(first, 'italic', fontSize, fontSize, room), colour.ink, signMid, sign.y + 82);
        putSet(fitted(second, 'italic', fontSize, fontSize, room), colour.ink, signMid, sign.y + 82 + Math.max(22, fontSize * 1.35));
      }
      flourish(sign.y + 128, colour.gilt, colour.gilt);
      putSet(fitted(lettered('under', 'hand'), 'hand', 10.5, 8, room), colour.inkSoft, signMid, sign.y + 145);
    } else {
      putSet(fitted(lettered('over', 'poster').toUpperCase(), 'poster', 13.5, 9, room, 4.2), '#22382F', signMid, sign.y + 46);
      flourish(sign.y + 56, colour.gilt, '#22382F');
      const year = /^\d{4}$/.test(model.sign.big);
      const big = year ? fitted(model.sign.big, 'figure', 66, 30, room, 1) : fitted(model.sign.big, 'italic', 30, 15, room);
      const base = sign.y + (year ? 122 : 110);
      if (year) putSet(big, '#D2A445', signMid + 2.6, base + 2.6);
      putSet(big, colour.claret, signMid, base);
      putSet(fitted(lettered('under', 'italic'), 'italic', 12, 9, room), '#22382F', signMid, sign.y + 146);
    }
  });

  // ---- what stands on the shelf, and the plate each stands over ----
  const laid = arrange(model.pieces);
  const tight = laid.reduce((sum, one) => sum + Math.max(one.left + one.right, one.plate), 0);
  const AVAIL = 357;
  const LEAST_GAP = 7;
  const squeeze = Math.min(1, AVAIL / (tight + LEAST_GAP * Math.max(0, laid.length - 1)));
  const gap = laid.length > 1 ? Math.min(laid.length > 3 ? 30 : 36, (AVAIL / squeeze - tight) / (laid.length - 1)) : 0;
  const rowWide = tight + gap * Math.max(0, laid.length - 1);
  const spots: { one: Laid; mid: number; stand: number }[] = [];
  laid.reduce((x, one) => {
    const slot = Math.max(one.left + one.right, one.plate);
    spots.push({ one, mid: x + slot / 2, stand: x + (slot - one.left - one.right) / 2 + one.left });
    return x + slot + gap;
  }, MID - rowWide / 2);

  yield;
  canvas.save();
  // Only if a row is too long for the shelf at its own size: the whole row a little smaller, standing where it stood.
  canvas.translate(MID, S);
  canvas.scale(squeeze, squeeze);
  canvas.translate(-MID, -S);
  const dark = soft(colour.shade, 0.34, 7);
  canvas.save();
  canvas.translate(13, 8);
  for (const { one, stand } of spots) shadowOf(one.piece, stand, dark);
  canvas.restore();
  for (const { one, stand } of spots) object(one.piece, stand);
  canvas.restore();

  yield;
  // ---- the mantel ----
  box(0, S + 14, W, 26, soft('#000', 0.3, 4));
  box(0, S, W, 16, graded(0, S, 0, S + 16, [[0, '#F4EEDD'], [1, '#DDD4BD']]));
  box(0, S, W, 2, fill('#fff', 0.9));
  box(0, S + 14, W, 2.5, fill('#A89E84'));
  box(8, S + 16, W - 16, 9, fill('#E4DCC7'));
  box(8, S + 24, W - 16, 2, fill('#B5AB92'));
  box(14, S + 26, W - 28, 70, fill('#ECE5D2'));
  box(14, S + 26, W - 28, 8, fill('#000', 0.1));
  box(14, S + 96, W - 28, 5, fill('#F6F1E3'));
  box(14, S + 101, W - 28, 3, fill('#A89E84'));

  const plateTop = S + 39;
  canvas.save();
  canvas.translate(MID, plateTop + 20);
  canvas.scale(squeeze, squeeze);
  canvas.translate(-MID, -(plateTop + 20));
  for (const { one, mid } of spots) plate(one, mid, plateTop);
  canvas.restore();

  // ---- under the mantel: the chimney breast, and whose year it was ----
  box(0, wallEnd, W, H - wallEnd, graded(0, wallEnd, W, H, [[0, colour.tealTop], [1, colour.tealDeep]]));
  canvas.save();
  canvas.clipRect(Skia.XYWHRect(0, wallEnd, W, H - wallEnd), ClipOp.Intersect, true);
  box(-10, wallEnd - 8, W + 20, 14, soft('#000', 0.4, 4));
  canvas.restore();
  const creditText = canLetter(model.credit.toUpperCase(), 'caps') ? model.credit : `Bucket List · ${model.label}`;
  const credit = fitted(creditText.toUpperCase(), 'caps', 9.5, 6.5, W - 120, 3);
  const creditY = wallEnd + (H - wallEnd) / 2 + 3.6;
  const creditWide = widthOf(credit);
  putSet(credit, colour.credit, MID, creditY);
  const flank = Math.min(30, (W - 40 - creditWide) / 2 - 12);
  if (flank > 8) {
    for (const side of [-1, 1]) {
      const from = MID + side * (creditWide / 2 + 12);
      canvas.drawLine(from, creditY - 3.2, from + side * flank, creditY - 3.2, line('#C4963A', 0.7, 0.8));
    }
  }

  yield;
  // ---- tooth, as of a print on rough paper ----
  // The noise is worked out once for a small square and laid like tiles: over the whole sheet it took a third of
  // the time the picture takes. It is made to meet itself at its edges, and at this fineness the repeat cannot be seen.
  const square = Skia.Surface.Make(GRAIN_TILE, GRAIN_TILE);
  if (square) {
    // Half strength here and not when it is laid: the strength is taken off before the filter picks out the darkest of the noise.
    const speck = fill('#000', 0.5);
    speck.setShader(keep(Skia.Shader.MakeFractalNoise(0.9 / k, 0.9 / k, 2, 4, GRAIN_TILE, GRAIN_TILE)));
    speck.setColorFilter(keep(Skia.ColorFilter.MakeMatrix([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.7, -0.22])));
    square.getCanvas().drawRect(Skia.XYWHRect(0, 0, GRAIN_TILE, GRAIN_TILE), speck);
    square.flush();
    const tile = keep(square.makeImageSnapshot());
    keep(square);
    // One of the tile's dots to one of the picture's, whatever size the sheet is drawn at.
    const toDots = Skia.Matrix();
    toDots.scale(1 / k, 1 / k);
    // Laid plainly: black that lets some of the picture through darkens it exactly as multiplying would, and is the quick way.
    const grain = fill('#000');
    grain.setShader(keep(tile.makeShaderOptions(TileMode.Repeat, TileMode.Repeat, FilterMode.Nearest, MipmapMode.None, toDots)));
    for (const [from, to] of bands(H)) {
      box(0, from, W, to - from, grain);
      yield;
    }
  }

  canvas.restore();

  // ======== the parts ========

  /** How wide each object and its plate are, and the lettering of the plate at a size that fits it. */
  function arrange(pieces: readonly Piece[]): Laid[] {
    // The small line under a figure is one size on every plate: that of the longest of them.
    const label = Math.min(7.2, ...pieces.filter(({ plate: { style } }) => style === 'figure').map(({ plate: { bottom } }) => fitted(bottom.toUpperCase(), 'capsBold', 7.2, 5.6, 92 - 24, 1.2).size));
    return pieces.map((piece) => {
      const [left, right] = reach(piece);
      const { style } = piece.plate;
      const best = piece.kind === 'best';
      const most = (style === 'figure' ? 92 : best ? 112 : 104) - 24;
      let top: Set = style === 'figure'
        ? fitted(piece.plate.top.toUpperCase(), 'capsBold', 19, 12, most, 0.5)
        : fitted(piece.plate.top.toUpperCase(), 'capsBold', 9.2, 6.6, most, 1);
      let bottom: Set;
      if (best) {
        const title = piece.title.toUpperCase();
        const tail = ` · ${piece.score}`;
        const scoreOnly = () => fitted((piece.plate.spare ?? '').toUpperCase(), 'capsBold', 8, 6.4, most, 0.6);
        if (!canLetter(title, 'capsBold')) {
          bottom = scoreOnly();
        } else {
          bottom = fitted(title, 'capsBold', 8, 6.4, most - widthOf({ text: tail, face: 'capsBold', size: 6.4, tracking: 0.5 }) - 1, 0.6, tail);
          if (bottom.text !== title + tail) {
            // Too long to sit beside its score: the score goes up beside "Best", on a wider plate, and the title has the line to itself.
            const alone = fitted(title, 'capsBold', 8, 6.2, LONG_PLATE - 24, 0.6);
            // Hardly any of the title would go on: the score alone, rather than a few letters of it.
            if (alone.text.replace('…', '').length < 4) {
              bottom = scoreOnly();
            } else {
              top = fitted(`${piece.plate.top.toUpperCase()}${tail}`, 'capsBold', 9.2, 6.6, LONG_PLATE - 24, 1);
              bottom = alone;
            }
          }
        }
      } else {
        bottom = style === 'figure'
          ? fitted(piece.plate.bottom.toUpperCase(), 'capsBold', label, 5.6, most, (1.2 * label) / 7.2)
          : fitted(piece.plate.bottom.toUpperCase(), 'capsBold', 9.2, 6.6, most, 1);
      }
      const wide = Math.max(widthOf(top), widthOf(bottom)) + 24;
      return { piece, left, right, plate: Math.max(style === 'figure' ? 62 : 72, Math.ceil(wide)), top, bottom };
    });
  }

  /** How far an object reaches to the left and right of where it stands. */
  function reach(piece: Piece): [number, number] {
    switch (piece.kind) {
      case 'tally': return [38, 38];
      case 'spines': {
        const half = spineRun(piece.lists).wide / 2;
        return [half, half];
      }
      case 'best': return piece.on === 'book' ? [34, 44] : [44, 56];
      case 'run': return [33, 31];
      case 'apart': return [31, 31];
      case 'month': return [29, 29];
      case 'weekday': return [36, 36];
      case 'mugs': {
        const half = mugStack(piece.members).wide / 2 + 5;
        return [half, half];
      }
    }
  }

  function spineRun(lists: number) {
    const count = Math.min(lists, 24);
    const each = Math.max(2.4, Math.min(6.2, 60 / count - 0.5));
    const leans = count >= 4;
    const run = count * (each + 0.5);
    return { count, each, leans, run, wide: 6 + 1 + run + (leans ? 9 : 1) + 6 };
  }

  /** How a mug for each member is stacked: up to three on the shelf, more on top of those, smaller as there are more. */
  function mugStack(members: number) {
    const count = Math.min(members, 20);
    const across = count <= 3 ? count : count <= 8 ? Math.ceil(count / 2) : count <= 15 ? Math.ceil(count / 3) : 5;
    const w = Math.min(24, 74 / across - 6);
    const h = w * 0.96;
    const step = w + 6;
    /** From the shelf up, each row centred on the one under it. */
    const rows: number[] = [];
    for (let left = count; left > 0; left -= across) rows.push(Math.min(across, left));
    return { rows, w, h, step, wide: across * step - 1, tall: rows.length * (h + 1) };
  }

  function shadowOf(piece: Piece, x: number, paint: SkPaint) {
    switch (piece.kind) {
      case 'mugs': {
        const { wide, tall } = mugStack(piece.members);
        return box(x - wide / 2, S - tall, wide - 4, tall, paint, 3);
      }
      case 'tally': return turned(-3, x, S, () => box(x - 35, S - 88, 70, 88, paint));
      case 'spines': {
        const { wide } = spineRun(piece.lists);
        return box(x - wide / 2, S - 62, wide, 62, paint);
      }
      case 'best':
        if (piece.on === 'fell') canvas.drawPath(path(`M${x - 46} ${S}l14-36 28-22 28 26 16 32z`), paint);
        else if (piece.on === 'book') turned(-4, x - 5, S, () => box(x - 26, S - 68, 42, 68, paint));
        else box(x - 24, S - 66, 38, 66, paint);
        return canvas.drawCircle(x + (piece.on === 'book' ? 22 : 34), S - 62, 18, paint);
      case 'run': return turned(-7, x - 8, S, () => box(x - 29, S - 60, 42, 60, paint));
      case 'apart': return turned(4, x, S, () => box(x - 27, S - 68, 54, 68, paint));
      case 'month': return turned(2, x, S, () => box(x - 24, S - 60, 48, 60, paint));
      case 'weekday': return turned(7, x, S, () => box(x - 29, S - 64, 58, 64, paint, 8));
    }
  }

  function object(piece: Piece, x: number) {
    switch (piece.kind) {
      case 'tally': return tally(x, piece.total);
      case 'spines': return spines(x, piece.lists);
      case 'best': return best(x, piece.on, piece.score);
      case 'run': return run(x, piece.weeks);
      case 'apart': return apart(x);
      case 'month': return month(x, piece.month, piece.count);
      case 'weekday': return mat(x, piece.top, piece.bottom);
      case 'mugs': return mugs(x, piece.members);
    }
  }

  /** The total, as strokes in fives in a small black frame. */
  function tally(x: number, total: number) {
    turned(-3, x, S, () => {
      box(x - 35, S - 88, 70, 88, fill('#2A2118'));
      box(x - 35, S - 88, 70, 2, fill('#6B5A4A'));
      box(x - 35, S - 88, 1.4, 88, fill('#4A3D30'));
      box(x - 29, S - 82, 58, 76, fill(colour.paper));
      box(x - 29, S - 82, 58, 3.5, fill('#000', 0.1));
      box(x - 29, S - 82, 3, 76, fill('#000', 0.06));
      const [px, py, pw, ph] = [x - 23, S - 75, 46, 62];
      const gates = Math.ceil(total / 5);
      if (gates > 48) {
        // More than the paper holds as strokes: the figure, in the same pen, and one gate under it.
        const figure = fitted(String(total), 'figure', 26, 12, pw, 0);
        putSet(figure, colour.pen, x, py + 34);
        gate(x - 8, py + 42, 16 / 3, 14, 5, 1.4, 0);
        return;
      }
      const [cols, rows] = gates <= 1 ? [1, 1] : gates <= 4 ? [2, 2] : gates <= 9 ? [3, 3] : gates <= 12 ? [3, 4] : gates <= 20 ? [4, 5] : gates <= 30 ? [5, 6] : [6, 8];
      const used = Math.ceil(gates / cols);
      const cellW = pw / cols;
      const cellH = gates <= 1 ? ph : Math.min(ph / rows, 26);
      const step = gates <= 1 ? 8 : Math.min(4.2, cellW * 0.2);
      const tall = gates <= 1 ? 38 : Math.min(cellH * 0.7, step * 5);
      const pen = gates <= 1 ? 2 : Math.max(0.7, Math.min(1.7, step * 0.42));
      const top = py + (ph - used * cellH) / 2;
      for (let g = 0; g < gates; g++) {
        const marks = g < gates - 1 || total % 5 === 0 ? 5 : total % 5;
        // The last row sits in the middle when it is short, as a hand would start a new row.
        const gx = px + (g % cols) * cellW + (cellW - step * (gates <= 1 ? Math.min(4, marks) - 1 : 3)) / 2;
        const gy = top + Math.floor(g / cols) * cellH + (cellH - tall) / 2;
        gate(gx, gy, step, tall, marks, pen, g);
      }
    });
  }
  function gate(x: number, y: number, step: number, tall: number, marks: number, pen: number, seed: number) {
    const ink = line(colour.pen, pen);
    for (let m = 0; m < Math.min(4, marks); m++) {
      canvas.drawLine(
        x + m * step + (wob(seed * 5 + m, 1) - 0.5) * step * 0.3, y + wob(seed + m, 2) * tall * 0.08,
        x + m * step + (wob(seed * 5 + m, 3) - 0.6) * step * 0.3, y + tall - wob(seed + m, 4) * tall * 0.08, ink,
      );
    }
    if (marks === 5) canvas.drawLine(x - step * 0.7, y + tall * (0.78 + wob(seed, 5) * 0.1), x + step * 3.7, y + tall * (0.16 + wob(seed, 6) * 0.1), ink);
  }

  /** One spine for each list with something done on it, between two brass ends. */
  function spines(x: number, lists: number) {
    const { count, each, leans, wide } = spineRun(lists);
    let at = x - wide / 2;
    const end = (ex: number) => {
      box(ex, S - 60, 6, 60, brass(ex, S - 60, 6, 60));
      box(ex, S - 60, 1.6, 60, fill('#FFF3C4', 0.7));
      box(ex + 5, S - 60, 1, 60, fill('#6E4D10', 0.5));
    };
    end(at);
    at += 7;
    for (let i = 0; i < count; i++) {
      const tall = 42 + wob(i, 7) * 22;
      const draw = () => {
        box(at, S - tall, each, tall, fill(SPINES[i % SPINES.length]!), 0.7);
        box(at, S - tall, Math.min(1.2, each * 0.25), tall, fill('#fff', 0.25));
        box(at + each * 0.14, S - tall + 7, each * 0.72, 1.4, fill('#F6E9C9', 0.8));
        box(at + each * 0.14, S - tall + 11, each * 0.72, 0.8, fill('#F6E9C9', 0.6));
      };
      if (leans && i === count - 1) turned(9, at, S, draw);
      else draw();
      at += each + 0.5;
    }
    end(at + (leans ? 8.5 : 0.5));
  }

  /** The best thing of the year on a plinth, with its rosette and its score. */
  function best(x: number, on: 'fell' | 'book' | 'cup', score: string) {
    const base = S - 11;
    const plinth = (px: number, w: number) => {
      box(px, S - 11, w, 11, fill('#8A5C33'), 1.5);
      box(px + 0.5, S - 11, w - 1, 2, fill('#C99A66'));
      box(px, S - 2.5, w, 2.5, fill('#5E3C1E', 0.55));
    };
    let pin: [number, number];
    if (on === 'fell') {
      // A fell cut out of card: one top, a shoulder, and the side the light falls on.
      const outline: [number, number][] = [[0, 0], [0.05, 0.1], [0.12, 0.3], [0.2, 0.52], [0.27, 0.72], [0.34, 0.9], [0.41, 1], [0.48, 0.93], [0.54, 0.8], [0.61, 0.82], [0.68, 0.76], [0.76, 0.56], [0.86, 0.3], [0.95, 0.09], [1, 0]];
      const points = outline.map(([px, py]): [number, number] => [x - 42 + px * 82, base + 1 - py * 56]);
      const smooth = (run: [number, number][]) => {
        let d = `M${run[0]![0]} ${run[0]![1]}`;
        for (let i = 1; i < run.length - 1; i++) d += `Q${run[i]![0]} ${run[i]![1]} ${(run[i]![0] + run[i + 1]![0]) / 2} ${(run[i]![1] + run[i + 1]![1]) / 2}`;
        const last = run[run.length - 1]!;
        return `${d}L${last[0]} ${last[1]}`;
      };
      canvas.drawPath(path(`${smooth(points)}Z`), fill(colour.ink));
      canvas.drawPath(path(`${smooth(points.slice(0, 8))}L${x - 1} ${base - 30}L${x - 9} ${base + 1}Z`), fill('#F3D9A0', 0.22));
      plinth(x - 44, 88);
      pin = [x + 34, S - 60];
    } else if (on === 'book') {
      plinth(x - 34, 60);
      turned(-4, x - 5, base, () => {
        box(x - 26, base - 60, 42, 60, fill('#7A1F2B'), 1.2);
        box(x - 26, base - 60, 7, 60, fill('#5A1320'), 1);
        box(x - 19.4, base - 60, 0.8, 60, fill('#fff', 0.18));
        box(x - 26, base - 60, 42, 1.6, fill('#fff', 0.16));
        const gilt = line('#D9B863', 0.7);
        gilt.setStrokeJoin(StrokeJoin.Miter);
        box(x - 14.5, base - 54, 26, 48, gilt);
        box(x - 12.5, base - 52, 22, 44, line('#D9B863', 0.35));
        canvas.drawPath(path(`M${x - 1.5} ${base - 35}l4.5 5-4.5 5-4.5-5z`), fill('#D9B863'));
        canvas.drawLine(x - 8, base - 21, x + 5, base - 21, line('#D9B863', 0.6));
      });
      pin = [x + 22, S - 62];
    } else {
      plinth(x - 34, 60);
      const cx = x - 4;
      const metal = brass(cx - 20, base - 58, 40, 58);
      canvas.drawPath(path(`M${cx + 17} ${base - 50}C${cx + 31} ${base - 51} ${cx + 30} ${base - 33} ${cx + 12} ${base - 30}`), handle());
      canvas.drawPath(path(`M${cx - 17} ${base - 50}C${cx - 31} ${base - 51} ${cx - 30} ${base - 33} ${cx - 12} ${base - 30}`), handle());
      box(cx - 13, base - 5, 26, 5, metal, 1.4);
      box(cx - 8.5, base - 8.5, 17, 4, metal, 1.4);
      canvas.drawPath(path(`M${cx - 3.2} ${base - 8.5}L${cx - 2.2} ${base - 21}L${cx + 2.2} ${base - 21}L${cx + 3.2} ${base - 8.5}Z`), metal);
      const bowl = path(`M${cx - 18} ${base - 55}L${cx + 18} ${base - 55}C${cx + 18} ${base - 37} ${cx + 10} ${base - 22.500} ${cx} ${base - 20.500}C${cx - 10} ${base - 22.500} ${cx - 18} ${base - 37} ${cx - 18} ${base - 55}Z`);
      canvas.drawPath(bowl, metal);
      canvas.save();
      canvas.clipPath(bowl, ClipOp.Intersect, true);
      box(cx - 13, base - 56, 4.2, 40, fill('#FFF8DA', 0.55));
      box(cx + 8, base - 56, 12, 40, fill('#6E4D10', 0.22));
      canvas.restore();
      canvas.drawPath(bowl, line('#7A5A14', 0.6, 0.7));
      box(cx - 19.5, base - 58, 39, 4, metal, 2);
      box(cx - 19.5, base - 58, 39, 1.1, fill('#FFF8DA', 0.75), 0.5);
      box(cx - 13, base - 5, 26, 1, fill('#FFF8DA', 0.6));
      pin = [x + 34, S - 60];
    }
    function handle() {
      const paint = line('#C99B3B', 2.8);
      paint.setStrokeCap(StrokeCap.Butt);
      return paint;
    }
    // The rosette: two tails, fourteen pleats, and the score in the middle.
    const [rx, ry] = pin;
    canvas.drawPath(path(`M${rx - 4} ${ry + 16}l-7 28 9-6 6 9 3-29z`), fill('#A3162A'));
    canvas.drawPath(path(`M${rx - 4} ${ry + 16}l-7 28 3.500-2.300 6-24z`), fill('#000', 0.14));
    const pleat = path('M0 0l-5.500-20q5.500-4 11 0z');
    for (let i = 0; i < 14; i++) {
      canvas.save();
      canvas.translate(rx, ry);
      canvas.rotate((i * 360) / 14, 0, 0);
      canvas.drawPath(pleat, fill(i % 2 ? '#B3202F' : '#8E1826'));
      canvas.restore();
    }
    canvas.drawCircle(rx, ry, 12.5, fill('#FBF3DC'));
    canvas.drawCircle(rx, ry, 12.5, line('#7A1F2B', 0.8));
    canvas.drawCircle(rx, ry, 10.6, line('#7A1F2B', 0.35, 0.7));
    put(score, 'figure', score.length > 2 ? 12.5 : 13.5, '#7A1F2B', rx, ry + 4.8);
  }

  /** The longest run: a date-due slip stamped once for each week of it, and the dater that did it. */
  function run(x: number, weeks: number) {
    turned(-7, x - 8, S, () => {
      const [sx, sy, sw, sh] = [x - 29, S - 60, 42, 60];
      box(sx, sy, sw, sh, fill('#F4ECD3'));
      box(sx, sy, sw, 1.2, fill('#fff', 0.7));
      box(sx + sw - 1, sy, 1, sh, fill('#000', 0.08));
      canvas.drawLine(sx + 4, sy + 8, sx + sw - 4, sy + 8, line(colour.claret, 0.9, 0.75));
      canvas.drawLine(sx + 4, sy + 10.2, sx + sw - 4, sy + 10.2, line(colour.claret, 0.35, 0.75));
      const count = Math.min(weeks, 53);
      const cols = count <= 8 ? 2 : count <= 18 ? 3 : count <= 32 ? 4 : 5;
      const rows = Math.max(count <= 8 ? 4 : 0, Math.ceil(count / cols));
      const cellW = (sw - 8) / cols;
      const cellH = Math.min(11, (sh - 18) / rows);
      // Faint rules for the weeks not stamped, as the slip is printed.
      for (let r = 1; r <= rows; r++) canvas.drawLine(sx + 4, sy + 13 + r * cellH, sx + sw - 4, sy + 13 + r * cellH, line('#6B6048', 0.25, 0.5));
      for (let i = 0; i < count; i++) {
        const cx = sx + 4 + (i % cols + 0.5) * cellW;
        const cy = sy + 13 + (Math.floor(i / cols) + 0.5) * cellH;
        const [w, h] = [cellW * 0.78, Math.min(cellH * 0.62, 6)];
        turned((wob(i, 9) - 0.5) * 14, cx, cy, () => {
          const ink = line(i % 3 === 2 ? '#1F3F7A' : colour.claret, Math.max(0.45, h * 0.13), 0.7 + wob(i, 8) * 0.25);
          ink.setStrokeJoin(StrokeJoin.Miter);
          box(cx - w / 2, cy - h / 2, w, h, ink);
          canvas.drawLine(cx - w * 0.3, cy, cx + w * 0.3, cy, ink);
        });
      }
    });
    // The dater, stood in front of it.
    const dx = x + 18;
    box(dx - 11, S - 4, 22, 4, fill('#15181B'), 1);
    box(dx - 9, S - 18, 18, 14, fill('#2B3037'), 1.5);
    for (let i = 0; i < 4; i++) box(dx - 7.2 + i * 3.8, S - 16, 3, 10, fill(i % 2 ? '#4A515A' : '#3A4047'), 0.6);
    box(dx - 9, S - 18, 18, 1.2, fill('#fff', 0.18));
    box(dx - 5, S - 22.5, 10, 4.5, brass(dx - 5, S - 22.5, 10, 4.5), 0.8);
    const wood: [number, string][] = [[0, '#C08A52'], [0.55, '#8F5A2E'], [1, '#5E3A1C']];
    canvas.drawPath(path(`M${dx - 3.6} ${S - 22.5}C${dx - 3.6} ${S - 30} ${dx - 7} ${S - 31} ${dx - 5} ${S - 37}L${dx + 5} ${S - 37}C${dx + 7} ${S - 31} ${dx + 3.6} ${S - 30} ${dx + 3.6} ${S - 22.5}Z`), graded(dx - 6, 0, dx + 6, 0, wood));
    canvas.drawCircle(dx, S - 42, 7.6, round(dx, S - 42, 9.5, wood, dx - 2.6, S - 45));
    canvas.drawCircle(dx - 2.6, S - 45, 1.8, fill('#fff', 0.35));
  }

  /** The two things furthest apart: pins in a corner of the gold-leaf map, and a thread between them. */
  function apart(x: number) {
    turned(4, x, S, () => {
      const [fx, fy] = [x - 27, S - 68];
      box(fx, fy, 54, 68, fill('#3A2716'));
      box(fx, fy, 54, 2, fill('#7B5A3A'));
      box(fx, fy, 1.4, 68, fill('#5A4028'));
      box(fx + 5, fy + 5, 44, 58, fill('#121A26'));
      canvas.save();
      canvas.clipRect(Skia.XYWHRect(fx + 5, fy + 5, 44, 58), ClipOp.Intersect, true);
      const gold = graded(fx, fy, fx + 54, fy + 62, [[0, '#F4DC92'], [0.2, '#D9AE55'], [0.42, '#F8E7A8'], [0.6, '#C4963A'], [0.8, '#EFD487'], [1, '#B8892E']]);
      canvas.drawPath(path(`M${fx + 5} ${fy + 16}q11-9 18 2t13 3q8 5 13-3v22q-10 8-18 2t-15 6q-6 3-11-3z`), gold);
      canvas.drawPath(path(`M${fx + 17} ${fy + 50}q8-7 16 0t16-2v20h-30z`), gold);
      // A graticule, as on the map itself.
      for (let i = 1; i < 4; i++) canvas.drawLine(fx + 5 + i * 11, fy + 5, fx + 5 + i * 11, fy + 63, line('#E9CE80', 0.25, 0.35));
      for (let i = 1; i < 5; i++) canvas.drawLine(fx + 5, fy + 5 + i * 11.6, fx + 49, fy + 5 + i * 11.6, line('#E9CE80', 0.25, 0.35));
      const [ax, ay, bx, by] = [fx + 14, fy + 22, fx + 40, fy + 52];
      canvas.drawPath(path(`M${ax} ${ay}Q${fx + 36} ${fy + 22} ${bx} ${by}`), line('#F6EBD0', 1));
      canvas.restore();
      for (const [px, py] of [[ax, ay], [bx, by]] as const) {
        canvas.drawCircle(px + 0.8, py + 1, 2.6, fill('#000', 0.4));
        canvas.drawCircle(px, py, 2.6, fill('#C8312F'));
        canvas.drawCircle(px - 0.8, py - 0.8, 0.9, fill('#fff', 0.6));
      }
      box(fx + 5, fy + 5, 44, 58, line('#000', 0.6, 0.5));
    });
  }

  /** The busiest month: a desk calendar left open at it. */
  function month(x: number, which: number, count: number) {
    const names = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
    box(x - 27, S - 6, 54, 6, fill('#8A5C33'), 1.2);
    box(x - 26.5, S - 6, 53, 1.6, fill('#C99A66'));
    turned(2, x, S - 6, () => {
      const [cx, cy] = [x - 23, S - 60];
      box(cx + 1.5, cy + 1.5, 46, 54, fill('#CFC6AC'));
      box(cx, cy, 46, 54, fill(colour.paper));
      box(cx, cy, 46, 13, fill(colour.claret));
      box(cx, cy + 13, 46, 1, fill('#000', 0.15));
      put(/^\d{4}$/.test(model.label) ? model.label : '', 'capsBold', 6.4, '#F6E9C9', x, cy + 9.4, 1.6);
      putSet(fitted(names[which - 1] ?? '', 'figure', 17, 11, 40), colour.ink, x, cy + 36);
      putSet(fitted(`${count} ${count === 1 ? 'thing' : 'things'}`, 'hand', 7.6, 6, 40), colour.inkSoft, x, cy + 47.5);
      for (const rx of [cx + 11, cx + 35]) {
        canvas.drawCircle(rx, cy + 3, 1.7, fill('#3A0C14'));
        canvas.drawPath(path(`M${rx - 1.4} ${cy + 3.4}C${rx - 1.6} ${cy - 3.6} ${rx + 1.6} ${cy - 3.6} ${rx + 1.4} ${cy + 3.4}`), line('#E2BC5E', 1.1));
      }
    });
  }

  /** The day of the week that most was done on: a beer mat, stood on its edge. */
  function mat(x: number, top: string, bottom: string) {
    turned(7, x, S, () => {
      const [mx, my] = [x - 29, S - 64];
      box(mx + 2, my + 2, 58, 64, fill('#B9A474'), 8);
      box(mx, my, 58, 64, graded(mx, my, mx + 58, my + 64, [[0, '#FBF1D6'], [1, '#EBDCB6']]), 8);
      box(mx + 4, my + 4, 50, 56, line('#A3162A', 2), 5.4);
      putSet(fitted(top, 'figure', 18.5, 11, 42), '#A3162A', x, my + 31);
      putSet(fitted(bottom, 'italic', 13, 9, 42), '#0B4F3C', x, my + 48);
    });
  }

  /** A mug for each member of a group: all of one make, each its own colour, none of them anybody's in particular. */
  function mugs(x: number, members: number) {
    const { rows, w, h, step } = mugStack(members);
    let nth = 0;
    rows.forEach((across, row) => {
      const y = S - (row + 1) * (h + 1) + 1;
      for (let i = 0; i < across; i++) {
        const left = x + (i - (across - 1) / 2) * step - w / 2 - 1.5;
        const glaze = MUGS[nth % MUGS.length]!;
        nth += 1;
        const right = left + w;
        const ear = line(glaze[1], w * 0.13);
        canvas.drawPath(path(`M${right - 0.5} ${y + h * 0.24}C${right + w * 0.36} ${y + h * 0.2} ${right + w * 0.34} ${y + h * 0.76} ${right - 0.8} ${y + h * 0.72}`), ear);
        const r = w * 0.13;
        const body = path(`M${left} ${y + 1}H${right}V${y + h - r}Q${right} ${y + h} ${right - r} ${y + h}H${left + r}Q${left} ${y + h} ${left} ${y + h - r}Z`);
        canvas.drawPath(body, graded(left, 0, right, 0, [[0, glaze[0]], [0.35, glaze[0]], [1, glaze[1]]]));
        // The bare clay at the foot, the rim, and the window in its glaze.
        box(left + r, y + h - 0.9, w - 2 * r, 0.9, fill('#C9A77C'));
        canvas.drawOval(Skia.XYWHRect(left, y - w * 0.07, w, w * 0.17), fill(glaze[2]));
        canvas.drawOval(Skia.XYWHRect(left + w * 0.07, y - w * 0.035, w * 0.86, w * 0.1), fill('#2A1A10', 0.72));
        box(left + w * 0.14, y + h * 0.24, w * 0.09, h * 0.46, fill('#fff', 0.42), w * 0.045);
        box(left, y + h * 0.7, w, h * 0.055, fill('#FBF6E6', 0.75));
      }
    });
  }

  /** An engraved brass plate, screwed to the mantel. */
  function plate({ plate: wide, top, bottom, piece }: Laid, mid: number, y: number) {
    const x = mid - wide / 2;
    box(x + 1.5, y + 2.5, wide, 40, soft('#000', 0.35, 2), 2);
    box(x, y, wide, 40, brass(x, y, wide, 40), 2);
    box(x + 0.5, y + 0.5, wide - 1, 39, line('#7A5A14', 0.8), 2);
    box(x + 1.5, y + 1.5, wide - 3, 1.2, fill('#FFF8DA', 0.8));
    for (const sx of [x + 5, x + wide - 5]) {
      canvas.drawCircle(sx, y + 20, 1.5, fill('#6E4D10'));
      canvas.drawCircle(sx - 0.4, y + 19.6, 0.5, fill('#FFF3C4', 0.6));
    }
    const lines: [Set, number][] = piece.plate.style === 'figure' ? [[top, y + 21.5], [bottom, y + 33]] : [[top, y + 16.4], [bottom, y + 30]];
    for (const [words, base] of lines) {
      // Cut into the metal: a line of light under each letter.
      putSet(words, 'rgba(255,246,208,0.55)', mid, base + 0.55);
      putSet(words, colour.brassInk, mid, base);
    }
  }
}

/** A phrase on two lines, as near the same width as its words allow, and not ending the first on a little word if that can be helped. */
function inTwo(text: string, widthOf: (words: string) => number): [string, string] {
  const words = text.split(' ');
  if (words.length < 2) return [text, ''];
  const LITTLE = /^(a|an|the|of|with|in|and|for|on|at|to|then)$/i;
  let best: [string, string] = [text, ''];
  let least = Infinity;
  for (let at = 1; at < words.length; at++) {
    const [first, second] = [words.slice(0, at).join(' '), words.slice(at).join(' ')];
    const comma = /,$/.test(first);
    const cost = Math.max(widthOf(first), widthOf(second)) * (comma ? 0.8 : 1) * (LITTLE.test(words[at - 1]!) ? 1.25 : 1);
    if (cost < least) [best, least] = [[first, second], cost];
  }
  return best;
}

export type { MantelModel, Plate };
