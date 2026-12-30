import {
  AlphaType, ClipOp, ColorType, FilterMode, FontEdging, MipmapMode, PaintStyle, Skia, StrokeJoin,
  type SkCanvas, type SkImage, type SkPaint, type SkRect, type SkTypeface,
} from '@shopify/react-native-skia';

import { Platform } from 'react-native';

import { densityOf } from '../../shared/noiseTile';
import { mix } from '../palette';
import { ACROSS, letter, SQUAT, weave, type Look } from '../pattern';
import { seededFrom } from '../seed';
import { blurred, box, paintOf, pathOf } from './sheet';

/**
 * Knitting. The pattern is worked out first at one pixel to a stitch, the name
 * in block capitals included, and then every stitch is drawn as what it is: a V
 * of twisted yarn, in its own colour, in a cloth that gathers, folds and rolls
 * at its edges. So a colour never changes in the middle of a stitch, and the
 * steps in the lettering are the steps real knitting has.
 *
 * Not with a shader, which would say it in a page: without a graphics card one
 * scarf took 0.4 s that way (30 Dec 2026), and a rail holds forty. On phones it
 * is put together from copies of small pictures, which Skia is quick at there.
 * In a browser Skia is slow at that too (45 ms) and JavaScript is quick, so
 * there the same tables are read a pixel at a time (3 ms). They look alike.
 */

/** Pixels to a stitch: enough that its two arms show, no more than are looked at. */
const stitchFor = (w: number, density: number) => {
  const x = Math.min(10, Math.max(4, Math.ceil((w * density) / ACROSS)));
  return { x, y: Math.round(x * SQUAT) };
};
/** How far the arms of the V reach up, in rows. */
const REACH = 1.15;

/** How bright, 1 being the wool as it is, for every pixel of something. */
interface Shades {
  w: number;
  h: number;
  at: Float32Array;
}
function shades(w: number, h: number, shadeAt: (x: number, y: number) => number): Shades {
  const at = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) at[y * w + x] = shadeAt(x, y);
  return { w, h, at };
}

function pixels(w: number, h: number, bytes: Uint8Array): SkImage | null {
  const data = Skia.Data.fromBytes(bytes);
  try {
    return Skia.Image.MakeImage({ width: w, height: h, alphaType: AlphaType.Premul, colorType: ColorType.RGBA_8888 }, data, w * 4);
  } finally {
    data.dispose();
  }
}

/** The same as something to lay over a colour: black or white, more or less see-through. */
function washes({ w, h, at }: Shades): SkImage | null {
  const bytes = new Uint8Array(w * h * 4);
  at.forEach((shade, one) => {
    const strength = Math.min(255, Math.round((shade < 1 ? 1 - shade : (shade - 1) * 0.9) * 255));
    bytes.fill(shade < 1 ? 0 : strength, one * 4, one * 4 + 3);
    bytes[one * 4 + 3] = strength;
  });
  return pixels(w, h, bytes);
}

const smooth = (from: number, to: number, at: number) => {
  const part = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return part * part * (3 - 2 * part);
};
const TILE_ROWS = 24;
/** The shading of every stitch, by how many pixels each has. A handful of sizes, kept. */
const tiles = new Map<string, Shades>();
const tileImages = new Map<Shades, SkImage | null>();

function stitches(size: { x: number; y: number }): Shades {
  const key = `${size.x}/${size.y}`;
  const known = tiles.get(key);
  if (known) return known;
  const random = seededFrom('dye');
  const dye = Array.from({ length: ACROSS * TILE_ROWS }, () => random());
  const batch = Array.from({ length: TILE_ROWS }, () => random());
  const show = Math.min(1, Math.max(0.1, (size.x - 1.6) / 4.5));
  const made = shades(ACROSS * size.x, TILE_ROWS * size.y, (px, py) => {
    const s = (px + 0.5) / size.x;
    const column = Math.floor(s);
    const arm = Math.abs(s - column - 0.5);
    const r = (py + 0.5) / size.y + arm * REACH;
    const row = Math.floor(r);
    const ply = r - row;
    let shade = 1 - (0.35 + 0.65 * show) * (0.4 - 0.46 * Math.pow(Math.sin(Math.PI * ply), 0.55));
    // The line down the middle of each V, and the deeper one between two columns.
    shade *= 1 - (0.08 + 0.14 * show) * (1 - smooth(0.02, 0.15, arm));
    shade *= 1 - (0.14 + 0.24 * show) * smooth(0.34, 0.5, arm);
    // The twist of the yarn itself, only where a stitch is big enough to show it.
    if (size.x > 6) shade *= 1 + 0.06 * Math.sin((ply * 1.3 + arm * 3.2) * 15);
    // Two plain, two purl: the rib that makes it a scarf and not a flag.
    shade *= 0.91 + 0.065 * (1 + Math.cos((Math.PI * s) / 2));
    // No two stitches took the dye alike, nor any two rows.
    const at = row % TILE_ROWS;
    return shade * (1.02 + 0.08 * (dye[at * ACROSS + column] - 0.5) + 0.035 * (batch[at] - 0.5));
  });
  tiles.set(key, made);
  return made;
}

/** How the light falls on the cloth as a whole: its folds, its rolled edges, the turn over the peg. */
function drape(cloth: Cloth, seed: number): Shades {
  const { w, length, gather, light } = cloth;
  const [across, down] = [48, Math.min(96, Math.max(24, Math.round((length / w) * 14)))];
  return shades(across, down, (px, py) => {
    const u = ((px + 0.5) / across) * 2 - 1;
    const along = (((py + 0.5) / down) * length) / w;
    const fold = foldAt(cloth, seed, u, along);
    const lazy = Math.sin(u * 1.9 + along * 0.85 + seed * 1.7);
    const facing = u * light > 0;
    let lit = 1 + 0.09 * light * u + 0.26 * fold + 0.06 * lazy;
    const edge = 1 - Math.abs(u);
    lit *= 1 - (facing ? 0.24 : 0.48) * (1 - smooth(0, 0.17, edge));
    lit += (facing ? 0.13 : 0.06) * Math.exp(-(((edge - 0.16) / 0.06) ** 2));
    // Over the peg and down.
    if (gather) lit *= 0.62 + 0.55 * smooth(0, 0.1, along) - 0.17 * smooth(0.1, 0.34, along);
    return lit;
  });
}
/** The folds a pinch makes, dying away down the cloth. */
const foldAt = ({ gather }: Cloth, seed: number, u: number, along: number) =>
  gather ? gather * Math.exp(-along / 1.5) * Math.sin(u * 6.6 + seed + 0.5 * Math.sin(along * 1.1)) : 0;

/** Points to an em of Anton's capitals. */
const CAP = 1760 / 2048;

export interface Cloth {
  /** Points across, and from hem to hem. */
  w: number;
  length: number;
  /** Pinched together at the top, 0 to 1. */
  gather: number;
  /** How far its middle hangs down, when it lies across. */
  sag: number;
  /** Which edge the light falls on: -1 the left, 1 the right. */
  light: 1 | -1;
}

export const rowsOf = ({ w, length }: Pick<Cloth, 'w' | 'length'>) => Math.round(length / ((w / ACROSS) * SQUAT));

/** Where its middle is and how far it reaches each way, `y` points down. */
export function reach({ w, length, gather, sag }: Cloth, seed: number, y: number) {
  const along = y / w;
  const pinch = gather * Math.exp(-along / 0.62);
  const half = w * 0.5 * (1 - 0.4 * pinch) * (1 + 0.011 * Math.sin(along * 2.8 + seed) + 0.007 * Math.sin(along * 7.9 + seed * 2.3));
  const bow = (2 * y) / length - 1;
  return { mid: w * 0.5 + w * 0.014 * Math.sin(along * 1.3 + seed) - sag * (1 - bow * bow), half };
}

/** The pattern at one pixel to a stitch. */
function chart(look: Look, rows: number, foot: number, face: SkTypeface | null): SkImage | null {
  const surface = Skia.Surface.Make(ACROSS, rows);
  if (!surface) return null;
  try {
    const canvas = surface.getCanvas();
    const flat = (colour: string) => {
      const paint = Skia.Paint();
      paint.setAntiAlias(false);
      paint.setColor(Skia.Color(colour));
      return paint;
    };
    const plan = weave(look, rows, foot);
    canvas.drawRect(box(0, 0, ACROSS, rows), flat(look.a));
    const [a, b] = [flat(look.a), flat(look.b)];
    plan.blocks.forEach((block) => canvas.drawRect(box(block.x, block.y, block.w, block.h), block.b ? b : a));
    if (face && look.words) {
      const font = Skia.Font(face, 20);
      font.setEdging(FontEdging.Alias);
      font.setSubpixel(false);
      font.setScaleX(1 / SQUAT);
      const set = (text: string, cap: number) => {
        font.setSize(cap / CAP);
        const glyphs = font.getGlyphIDs(text);
        // To whole stitches, so that the same letter is always the same letter.
        const steps = font.getGlyphWidths(glyphs).map((wide) => Math.round(wide) + (cap > 14 ? 2 : 1));
        return { glyphs, steps, wide: steps.reduce((sum, one) => sum + one, 0) };
      };
      const tallest = look.kind === 'tramlines' ? 16 : look.kind === 'hoops' ? 17 : 20;
      const { lines, cap } = letter(look.words, plan.to - plan.from, (text, at) => set(text, at).wide, tallest);
      const gap = cap <= 10 ? 3 : 4;
      const tall = lines.length * cap + (lines.length - 1) * gap;
      lines.forEach((line, at) => {
        const { glyphs, steps, wide } = set(line, cap);
        let x = Math.round((plan.from + plan.to - wide) / 2);
        const places = steps.map((step) => {
          const place = { x, y: 0 };
          x += step;
          return place;
        });
        // Down the scarf, its feet to the left.
        const foot_ = Math.round((ACROSS - tall) / 2) + (lines.length - 1 - at) * (cap + gap);
        const write = (paint: ReturnType<typeof flat>) => {
          canvas.save();
          canvas.translate(foot_, 0);
          canvas.rotate(90, 0, 0);
          canvas.drawGlyphs(glyphs, places, 0, 0, font, paint);
          canvas.restore();
        };
        if (plan.turn === undefined) {
          write(flat(look.ink));
          return;
        }
        // Half and half: the letters change with the wool they are on.
        const other = look.ink === look.b ? look.a : look.ink;
        [[0, plan.turn, look.ink], [plan.turn, rows, other]].forEach(([from, to, ink]) => {
          canvas.save();
          canvas.clipRect(box(0, from as number, ACROSS, (to as number) - (from as number)), ClipOp.Intersect, false);
          write(flat(ink as string));
          canvas.restore();
        });
      });
    }
    surface.flush();
    return surface.makeImageSnapshot();
  } finally {
    surface.dispose();
  }
}

/** Its outline, and a little less, for a shadow. */
function outline(cloth: Cloth, seed: number) {
  const steps = 14;
  const [left, right]: string[][] = [[], []];
  for (let step = 0; step <= steps; step++) {
    const y = (cloth.length * step) / steps;
    const { mid, half } = reach(cloth, seed, y);
    left.push(`${mid - half} ${y}`);
    right.unshift(`${mid + half} ${y}`);
  }
  return pathOf(`M${[...left, ...right].join('L')}Z`);
}

/** Hairs that have worked loose, all along both edges. */
function fluff(canvas: SkCanvas, look: Look, cloth: Cloth) {
  const random = seededFrom(`fluff-${look.key}`);
  const paints = [look.a, look.b].map((colour) => paintOf(mix(colour, '#FFFFFF', 0.28), 0.5, Math.max(0.3, cloth.w * 0.006)));
  const count = Math.min(260, Math.round(cloth.length * 0.5));
  for (let hair = 0; hair < count; hair++) {
    const side = random() < 0.5 ? -1 : 1;
    const y = random() * cloth.length;
    const { mid, half } = reach(cloth, look.seed, y);
    const x = mid + side * (half - 0.4);
    const long = cloth.w * (0.012 + random() * 0.03);
    const paint = paints[random() < 0.75 ? 0 : 1];
    canvas.drawLine(x, y, x + side * long, y + (random() - 0.5) * long * 2.4, paint);
  }
}

const copy = (canvas: SkCanvas, image: SkImage, from: SkRect, to: SkRect, soft = false, paint: SkPaint | null = null) =>
  canvas.drawImageRectOptions(image, from, to, soft ? FilterMode.Linear : FilterMode.Nearest, MipmapMode.None, paint);

interface Making {
  look: Look;
  cloth: Cloth;
  /** The pattern, a pixel to a stitch. */
  plan: SkImage;
  size: { x: number; y: number };
  stitch: Shades;
  light: Shades;
  density: number;
  /** Room at each side for where it bows. */
  spare: number;
}

/** For a browser: each pixel of the finished cloth looked up in the tables. */
function byPixel({ look, cloth, plan, size, stitch, light, density, spare }: Making): SkImage | null {
  const wool = plan.readPixels();
  if (!wool) return null;
  const rows = plan.height();
  const { w, length } = cloth;
  const [wide, tall] = [Math.ceil((w + spare * 2) * density), Math.round(length * density)];
  const [across, down] = [ACROSS * size.x, rows * size.y];
  // By how many pixels each column of the V is let down.
  const up = Int32Array.from({ length: across }, (_, x) => Math.round(Math.abs((x + 0.5) / size.x - Math.floor(x / size.x) - 0.5) * REACH * size.y));
  const bytes = new Uint8Array(wide * tall * 4);
  const lit = new Float32Array(light.w);
  for (let y = 0; y < tall; y++) {
    const { mid, half } = reach(cloth, look.seed, (y + 0.5) / density);
    const [left, span] = [(mid - half + spare) * density, half * 2 * density];
    const deep = Math.min(down - 1, Math.floor(((y + 0.5) / tall) * down));
    const shadeRow = (deep % stitch.h) * stitch.w;
    const lightY = Math.min(light.h - 1, Math.max(0, ((y + 0.5) / tall) * light.h - 0.5));
    const [above, share] = [Math.floor(lightY), lightY - Math.floor(lightY)];
    const below = Math.min(light.h - 1, above + 1);
    for (let x = 0; x < light.w; x++) lit[x] = light.at[above * light.w + x] * (1 - share) + light.at[below * light.w + x] * share;
    const end = Math.min(wide, Math.ceil(left + span));
    for (let x = Math.max(0, Math.floor(left)); x < end; x++) {
      const u = Math.min(0.99999, Math.max(0, (x + 0.5 - left) / span));
      const over = Math.floor(u * across);
      const row = Math.floor((deep + up[over]) / size.y);
      if (row >= rows) continue;
      const from = (row * ACROSS + Math.floor(over / size.x)) * 4;
      const lightX = Math.min(light.w - 1, Math.max(0, u * light.w - 0.5));
      const near = Math.floor(lightX);
      const next = near + 1 < light.w ? near + 1 : near;
      const cover = Math.min(1, x + 1 - left, left + span - x);
      const shade = stitch.at[shadeRow + over] * (lit[near] + (lit[next] - lit[near]) * (lightX - near));
      const to = (y * wide + x) * 4;
      for (let part = 0; part < 3; part++) bytes[to + part] = Math.min(255, wool[from + part] * shade + (shade > 1 ? (shade - 1) * 60 : 0)) * cover;
      bytes[to + 3] = 255 * cover;
    }
  }
  return pixels(wide, tall, bytes);
}

/** For a phone: laid flat and square first, stitch by stitch, then pulled into shape a sliver at a time. */
function byCopies({ look, cloth, plan, size, stitch, light, density, spare }: Making): SkImage | null {
  const rows = plan.height();
  const [w, h] = [ACROSS * size.x, rows * size.y];
  if (!tileImages.has(stitch)) tileImages.set(stitch, washes(stitch));
  const [square, shading, falling] = [Skia.Surface.Make(w, h), tileImages.get(stitch), washes(light)];
  const [wide, tall] = [Math.ceil((cloth.w + spare * 2) * density), Math.round(cloth.length * density)];
  const shaped = Skia.Surface.Make(wide, tall);
  let flat: SkImage | null = null;
  try {
    if (!square || !shaped || !shading || !falling) return null;
    const canvas = square.getCanvas();
    for (let x = 0; x < w; x++) {
      const column = Math.floor(x / size.x);
      const up = Math.round(Math.abs((x + 0.5) / size.x - column - 0.5) * REACH * size.y);
      copy(canvas, plan, box(column, 0, 1, rows), box(x, -up, 1, h));
    }
    for (let y = 0; y < h; y += stitch.h) canvas.drawImage(shading, 0, y);
    copy(canvas, falling, box(0, 0, light.w, light.h), box(0, 0, w, h), true);
    square.flush();
    flat = square.makeImageSnapshot();
    const on = shaped.getCanvas();
    const step = 2;
    for (let y = 0; y < tall; y += step) {
      const { mid, half } = reach(cloth, look.seed, (y + step / 2) / density);
      copy(on, flat, box(0, (y / tall) * h, w, (step / tall) * h), box((mid - half + spare) * density, y, half * 2 * density, step), true, softly());
    }
    shaped.flush();
    return shaped.makeImageSnapshot();
  } finally {
    square?.dispose();
    shaped?.dispose();
    flat?.dispose();
    falling?.dispose();
  }
}

/** The cloth, from its fold or hem at 0, 0 downwards, `w` wide. */
export function drawCloth(canvas: SkCanvas, look: Look, cloth: Cloth, face: SkTypeface | null, { foot = 0, shadow, behind }: {
  foot?: number;
  /** Its other end, seen past this one: so far to the right, and so much shorter. */
  behind?: { x: number; up: number };
  /** How its shadow falls, across and down the cloth. */
  shadow?: { x: number; y: number; blur: number; alpha: number };
} = {}) {
  if (shadow) {
    canvas.save();
    canvas.translate(shadow.x, shadow.y);
    canvas.drawPath(outline(cloth, look.seed), blurred('#2A1A08', shadow.alpha, shadow.blur));
    canvas.restore();
  }
  const density = densityOf(canvas);
  const plan = chart(look, rowsOf(cloth), foot, face);
  if (!plan) return;
  const { w, length } = cloth;
  const size = stitchFor(w, density);
  const spare = w * 0.1 + Math.abs(cloth.sag);
  const making: Making = { look, cloth, plan, size, stitch: stitches(size), light: drape(cloth, look.seed), density, spare };
  const image = Platform.OS === 'web' ? byPixel(making) : byCopies(making);
  plan.dispose();
  if (!image) return;
  const lay = (x: number, y: number, paint: SkPaint | null) =>
    copy(canvas, image, box(0, 0, image.width(), image.height()), box(x - spare, y, image.width() / density, length), false, paint);
  if (behind) {
    // The other half of it, down the back of the peg: the same cloth, in its own shade.
    const shaded = Skia.Paint();
    shaded.setColorFilter(Skia.ColorFilter.MakeMatrix([0.5, 0, 0, 0, 0.01, 0, 0.47, 0, 0, 0.005, 0, 0, 0.45, 0, 0, 0, 0, 0, 1, 0]));
    canvas.save();
    canvas.clipRect(box(0, 0, w * 1.4, length), ClipOp.Intersect, true);
    lay(behind.x, -behind.up, shaded);
    canvas.restore();
    if (shadow) canvas.drawPath(outline(cloth, look.seed), blurred('#120A04', 0.6, w * 0.03));
  }
  lay(0, 0, null);
  // What is being recorded has a hold on it of its own.
  image.dispose();
  fluff(canvas, look, cloth);
}

let soft: SkPaint | undefined;
/** Edges softened. */
const softly = () => (soft ??= paintOf('#000000'));

/** A row of tassels, tied on along a hem `w` wide at 0, 0 and hanging `long` down. */
export function drawFringe(canvas: SkCanvas, look: Look, w: number, long: number, name: string, light: 1 | -1 = -1) {
  const random = seededFrom(`fringe-${look.key}-${name}`);
  const count = 9;
  const each = w / count;
  const strand = each * 0.2;
  const stroke = (colour: string, wide: number, alpha = 1) => {
    const paint = paintOf(colour, alpha, wide);
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeJoin(StrokeJoin.Round);
    return paint;
  };
  for (let tassel = 0; tassel < count; tassel++) {
    const b = look.fringe === 'b' || (look.fringe === 'both' && tassel % 2 === 0);
    const wool = b ? look.b : look.a;
    const x = (tassel + 0.5) * each;
    const lean = (random() - 0.5) * each * 0.7;
    const own = long * (0.86 + random() * 0.14);
    const knot = long * (0.13 + random() * 0.04);
    for (let one = 0; one < 5; one++) {
      const across = (one - 2) / 2;
      const end = own * (0.9 + random() * 0.12);
      const from = x + across * each * 0.16;
      const to = x + lean + across * each * (0.42 + random() * 0.16);
      const bend = (random() - 0.5) * each * 0.5;
      const path = pathOf(`M${from} ${knot * 0.8}C${from + across * each * 0.16} ${own * 0.35} ${to + bend} ${own * 0.62} ${to} ${end}`);
      const dark = 0.18 + (across * light < 0 ? 0.16 : 0) + random() * 0.08;
      canvas.drawPath(path, stroke(mix(wool, '#120A06', 0.58), strand * 1.45));
      canvas.drawPath(path, stroke(mix(wool, '#120A06', dark), strand));
      // The twist of the yarn.
      const twist = stroke(mix(wool, '#FFFFFF', 0.24), strand * 0.42, 0.75);
      twist.setPathEffect(Skia.PathEffect.MakeDash([strand * 0.55, strand * 0.85], random() * 4));
      canvas.drawPath(path, twist);
    }
    // The loop it is pulled through, and the knot.
    canvas.drawOval(box(x - each * 0.3, -each * 0.16, each * 0.6, knot + each * 0.2), paintOf(mix(wool, '#120A06', 0.55)));
    canvas.drawOval(box(x - each * 0.25, -each * 0.12, each * 0.48, knot + each * 0.06), paintOf(mix(wool, '#120A06', 0.1)));
    canvas.drawLine(x - each * 0.14, knot * 0.28, x + each * 0.12, knot * 0.5, paintOf(mix(wool, '#120A06', 0.5), 0.8, strand * 0.4));
    canvas.drawLine(x - each * 0.12, knot * 0.08, x + each * 0.08, knot * 0.2, paintOf(mix(wool, '#FFFFFF', 0.4), 0.6, strand * 0.4));
  }
}
