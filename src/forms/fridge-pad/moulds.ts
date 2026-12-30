import { BlurStyle, ClipOp, PaintStyle, Skia, StrokeCap, StrokeJoin, TileMode, type SkCanvas } from '@shopify/react-native-skia';

import { sheetOf } from '../shared/sheets';

/**
 * The two fridge magnets that are the tabs, in the soft moulded plastic of the
 * ones that come as a set: a basket for what is still to come, and a carrier
 * bag, already full, for what has gone in it. Both are drawn 132 by 80 and scaled.
 */
const W = 132;
const H = 80;

/** Where the lettering goes, in the same units. */
export const PLATE = {
  todo: { x: 14, y: 41, w: 104, h: 26 },
  done: { x: 14, y: 43, w: 104, h: 26 },
} as const;
export const magnetScale = (w: number, h: number) => ({ x: w / W, y: h / H });

const BASKET = 'M7 27H125Q130 27 129.4 32L128.8 35Q128.2 38 125 38L118.6 71Q117.6 77 111 77H21Q14.4 77 13.4 71L7 38Q3.8 38 3.2 35L2.6 32Q2 27 7 27Z';
const HANDLE = 'M24 31C27 -4 105 -4 108 31';
const BAG =
  'M9 9Q9 4 14 4H26Q31 4 31.4 9L32 19Q33 28 42 28.5H90Q99 28 100 19L100.6 9Q101 4 106 4H118Q123 4 123 9' +
  'C122.4 25 125 34 126 50C126.8 62 125.6 69 125 73L120 77L114 74L107 77.4L99 74.4L91 77.6L82 74.6L74 77.8L66 74.8L58 77.8L50 74.6L41 77.6L33 74.4L25 77.4L18 74L12 77L7 73' +
  'C6.4 69 5.2 62 6 50C7 34 9.6 25 9 9Z';

const path = (d: string) => Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make();
function fill(colour: string, alpha = 1) {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(colour));
  paint.setAlphaf(alpha);
  return paint;
}
function line(colour: string, width: number, alpha = 1) {
  const paint = fill(colour, alpha);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(width);
  paint.setStrokeCap(StrokeCap.Round);
  paint.setStrokeJoin(StrokeJoin.Round);
  return paint;
}
function blurred(paint: ReturnType<typeof fill>, sigma: number) {
  paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true));
  return paint;
}
function shaded(from: [number, number], to: [number, number], colours: string[], at: number[]) {
  const paint = fill('#000000');
  paint.setShader(Skia.Shader.MakeLinearGradient({ x: from[0], y: from[1] }, { x: to[0], y: to[1] }, colours.map((c) => Skia.Color(c)), at, TileMode.Clamp));
  return paint;
}

interface Plastic {
  light: string;
  mid: string;
  deep: string;
  /** The side of the casting, seen from a little below. */
  edge: string;
}

/** A solid piece: its thickness, its face, then light along the top left edge and shade along the other. */
function mould(canvas: SkCanvas, d: string, { light, mid, deep, edge }: Plastic, gloss = 0.75) {
  const shape = path(d);
  canvas.save();
  canvas.translate(0.7, 2.4);
  canvas.drawPath(shape, fill(edge));
  canvas.restore();
  canvas.drawPath(shape, shaded([0, 0], [W * 0.3, H], [light, mid, deep], [0, 0.5, 1]));
  canvas.save();
  canvas.clipPath(shape, ClipOp.Intersect, true);
  canvas.save();
  canvas.translate(1.5, 1.8);
  canvas.drawPath(shape, blurred(line('#FFFFFF', 2.6, gloss), 0.9));
  canvas.restore();
  canvas.save();
  canvas.translate(-1.4, -1.6);
  canvas.drawPath(shape, blurred(line(edge, 3, 0.75), 1.3));
  canvas.restore();
  canvas.restore();
}

/** The cream plate the lettering is printed on, let into the plastic. */
function plate(canvas: SkCanvas, { x, y, w, h }: { x: number; y: number; w: number; h: number }, edge: string) {
  const box = Skia.RRectXY(Skia.XYWHRect(x, y, w, h), 6, 6);
  canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(x - 1, y - 1.4, w + 2, h + 2), 7, 7), fill(edge, 0.8));
  canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(x - 0.4, y + 0.6, w + 0.8, h + 0.6), 6.6, 6.6), fill('#FFFFFF', 0.5));
  canvas.drawRRect(box, shaded([0, y], [0, y + h], ['#F1E9D3', '#FFFBEE', '#FDF6E2'], [0, 0.22, 1]));
}

function basket(canvas: SkCanvas, plastic: Plastic) {
  // The handle is behind the rim, with a grip in the middle.
  canvas.save();
  canvas.translate(0.7, 2.2);
  canvas.drawPath(path(HANDLE), line(plastic.edge, 6.4));
  canvas.restore();
  canvas.drawPath(path(HANDLE), line(plastic.mid, 6));
  canvas.save();
  canvas.translate(-0.4, -1.3);
  canvas.drawPath(path(HANDLE), blurred(line('#FFFFFF', 1.5, 0.75), 0.5));
  canvas.restore();
  mould(canvas, 'M50 0.6Q66 -2.4 82 0.6Q85 1.4 84.4 5Q84 8.6 80.6 8Q66 5.4 51.4 8Q48 8.6 47.6 5Q47 1.4 50 0.6Z', { light: '#5B6470', mid: '#39414D', deep: '#262C36', edge: '#171B22' }, 0.5);

  mould(canvas, BASKET, plastic);
  // The rim stands proud of the body, and the body is all slots.
  canvas.drawPath(path('M8 38.6H124'), line(plastic.edge, 1.5, 0.6));
  canvas.drawPath(path('M8 40H124'), line('#FFFFFF', 0.8, 0.35));
  const slot = (x: number, y: number, lean: number, h: number) => {
    const d = `M${x} ${y}L${x + lean * h} ${y + h}`;
    canvas.drawPath(path(d), line('#FFFFFF', 4.2, 0.28));
    canvas.save();
    canvas.translate(-0.3, -0.5);
    canvas.drawPath(path(d), line(plastic.edge, 3.4));
    canvas.restore();
  };
  for (let at = 0; at < 12; at++) {
    const x = 17.5 + at * 8.8;
    slot(x + (66 - x) * 0.06, 71, (66 - x) * 0.0035, 1.6);
  }
  plate(canvas, PLATE.todo, plastic.edge);
}

function bag(canvas: SkCanvas, plastic: Plastic) {
  // What is in it: a leek, a loaf and a bottle, then the bag in front of them.
  canvas.save();
  canvas.clipRect(Skia.XYWHRect(-10, -10, W + 20, 60), ClipOp.Intersect, true);
  for (const [d, green] of [['M46 34C44 20 37 10 38 0C44 5 47 12 49 20Z', '#3E8B47'], ['M50 34C49 18 47 6 52 -3C57 6 55 18 55 34Z', '#57A85A'], ['M55 34C56 20 60 10 67 5C66 15 62 22 59 34Z', '#2F7539']] as const) {
    mould(canvas, d, { light: '#A8DB8C', mid: green, deep: green, edge: '#1F5228' }, 0.35);
  }
  canvas.save();
  canvas.translate(71, 30);
  canvas.rotate(17, 0, 0);
  mould(canvas, 'M-7.5 6V-25Q-7.5 -33 0 -33Q7.5 -33 7.5 -25V6Z', { light: '#F6CF8B', mid: '#DB9D4C', deep: '#B87430', edge: '#7F4B1B' }, 0.5);
  for (const y of [-24, -16.5, -9]) canvas.drawPath(path(`M-4.5 ${y + 3}Q0 ${y - 1.4} 5 ${y - 1.6}`), line('#FBE7C0', 2.3, 0.95));
  canvas.restore();
  mould(canvas, 'M88 34V15Q88 11 90.6 9V3H96.4V9Q99 11 99 15V34Z', { light: '#FFFFFF', mid: '#EDF2F6', deep: '#C6D2DD', edge: '#8496A6' }, 0.8);
  mould(canvas, 'M89.6 -1.6H97.4V4H89.6Z', { light: '#6D9BE6', mid: '#3567C2', deep: '#274E98', edge: '#1B376C' }, 0.4);
  canvas.restore();

  mould(canvas, BAG, plastic);
  // Creases where the weight pulls on the handles.
  canvas.save();
  canvas.clipPath(path(BAG), ClipOp.Intersect, true);
  for (const [d, width] of [['M18 8C19 22 15 32 12 42', 1.8], ['M25 10C27 26 22 34 19 41', 1.3], ['M114 8C113 22 117 32 120 42', 1.8], ['M107 10C105 26 110 34 113 41', 1.3], ['M38 30Q66 41 94 30', 1.5]] as const) {
    canvas.drawPath(path(d), blurred(line(plastic.edge, width, 0.6), 0.6));
    canvas.save();
    canvas.translate(1.4, 0.4);
    canvas.drawPath(path(d), blurred(line('#FFFFFF', width * 0.8, 0.55), 0.5));
    canvas.restore();
  }
  // The heat-sealed foot.
  canvas.drawPath(path('M6 72.4H126'), line(plastic.edge, 0.9, 0.5));
  canvas.restore();
  plate(canvas, PLATE.done, plastic.edge);
}

const COLOURS: Record<'todo' | 'done', { up: Plastic; back: Plastic }> = {
  todo: {
    up: { light: '#7FB0F2', mid: '#2F68C4', deep: '#214C97', edge: '#15346C' },
    // Further back, it takes on the colour of the door.
    back: { light: '#B4CFE4', mid: '#8AB0CB', deep: '#7399B5', edge: '#547893' },
  },
  done: {
    up: { light: '#FFE08A', mid: '#F4B52E', deep: '#DB9216', edge: '#9A5F0A' },
    back: { light: '#EFE7BE', mid: '#DDCF96', deep: '#C6B679', edge: '#96884F' },
  },
};

/** `up`: the one holding this page to the door. */
export const magnetSheet = (kind: 'todo' | 'done', w: number, h: number, up: boolean) =>
  sheetOf(`fridge-pad/magnet-${kind}-${w}-${h}-${up}`, w, h, (canvas) => {
    canvas.scale(w / W, h / H);
    const whole = path(kind === 'todo' ? BASKET : BAG);
    canvas.save();
    canvas.translate(up ? 2.5 : 1.4, up ? 6.5 : 3.6);
    if (kind === 'todo') canvas.drawPath(path(HANDLE), blurred(line('#173B30', 6, up ? 0.4 : 0.3), up ? 3 : 1.8));
    canvas.drawPath(whole, blurred(fill('#173B30', up ? 0.5 : 0.36), up ? 3.6 : 2));
    canvas.restore();
    (kind === 'todo' ? basket : bag)(canvas, COLOURS[kind][up ? 'up' : 'back']);
  }, {
    pad: 14, density: 3, rank: 0,
    stand: { colour: COLOURS[kind][up ? 'up' : 'back'].mid, shape: { w: W, h: H, parts: [{ d: kind === 'todo' ? BASKET : BAG }] } },
  });
