import { BlendMode, FontEdging, FontHinting, Skia, type SkCanvas, type SkFont, type SkTypeface } from '@shopify/react-native-skia';

import { seededFrom } from '../seed';
import { ink } from './brush';

/**
 * Words put on by hand, a letter at a time: each sits a little off the line,
 * leans its own way and is pressed harder or softer than the last, by rules
 * that differ between the two people who write the labels. Whoever runs out of
 * room writes the end of it smaller, as people do.
 */
export interface Pen {
  face: SkTypeface;
  hand: 'marker' | 'biro';
  colour: string;
  /** Size of the letters when there is room. */
  size: number;
}

const HABITS = {
  // A fat marker held upright: letters bounce, the line climbs, strokes swell.
  marker: { bounce: 0.045, drift: 0.03, climb: -0.012, lean: 2.6, slant: -0.4, swell: 0.034, size: 0.07, tight: -0.01 },
  // A biro in a hurry: smoother, leaning on, and it sags towards the end.
  biro: { bounce: 0.022, drift: 0.04, climb: 0.007, lean: 1.7, slant: 1.4, swell: 0.02, size: 0.045, tight: 0 },
} as const;

const LEAST = 0.6;
const MOST_LETTERS = 90;

export function fontOf(face: SkTypeface, size: number): SkFont {
  const font = Skia.Font(face, size);
  font.setSubpixel(true);
  font.setHinting(FontHinting.None);
  font.setEdging(FontEdging.AntiAlias);
  return font;
}

/** Whether a face has every letter of something. */
export function canWrite(face: SkTypeface, text: string): boolean {
  return Skia.Font(face, 20).getGlyphIDs(text).every((glyph) => glyph !== 0);
}

const widthsOf = (font: SkFont, text: string) => font.getGlyphWidths(font.getGlyphIDs(text));
const sum = (list: readonly number[]) => list.reduce((all, one) => all + one, 0);
export const widthOf = (font: SkFont, text: string) => sum(widthsOf(font, text));

/** Cut to go into `room` at the smallest the pen will write. */
function trimmed(font: SkFont, text: string, room: number, least: number): string {
  let letters = [...text].slice(0, MOST_LETTERS);
  if (letters.length === [...text].length && widthOf(font, text) * least <= room) return text;
  for (let turn = 0; turn < MOST_LETTERS && letters.length > 1; turn++) {
    const now = `${letters.join('').trimEnd()}…`;
    if (widthOf(font, now) * least <= room) return now;
    letters = letters.slice(0, -1);
  }
  return `${letters.join('')}…`;
}

/** Break into lines no wider than `room`, at the largest size that takes no more than `most` of them. */
export function broken(face: SkTypeface, text: string, size: number, room: number, most: number): { lines: string[]; size: number } {
  const words = text.trim().split(/\s+/).slice(0, 40);
  for (const share of [1, 0.88, 0.76, 0.66]) {
    const font = fontOf(face, size * share);
    const lines: string[] = [];
    let line = '';
    let fits = true;
    for (const word of words) {
      const longer = line ? `${line} ${word}` : word;
      if (line && widthOf(font, longer) > room) {
        lines.push(line);
        line = word;
      } else line = longer;
      if (widthOf(font, line) > room) fits = false;
    }
    lines.push(line);
    if (fits && lines.length <= most) return { lines, size: size * share };
    if (share === 0.66) {
      const kept = lines.slice(0, most - 1);
      return { lines: [...kept, lines.slice(most - 1).join(' ')], size: size * share };
    }
  }
  return { lines: [text], size };
}

/**
 * Write one line, its letters standing on `y`. Returns where the pen stopped.
 * On something `grown` to take bigger writing, a long name is still written as
 * small as it would have been before any of it is left off.
 */
export function write(canvas: SkCanvas, text: string, pen: Pen, x: number, y: number, room: number, seed: string, grown = 1): number {
  const habit = HABITS[pen.hand];
  const { size } = pen;
  const font = fontOf(pen.face, size);
  const words = trimmed(font, text, room, LEAST / Math.max(1, grown));
  const glyphs = font.getGlyphIDs(words);
  const widths = font.getGlyphWidths(glyphs);
  const letters = [...words];
  const natural = sum(widths) + habit.tight * size * widths.length;
  const squeeze = Math.min(1, room / Math.max(1, natural));
  const random = seededFrom(`${seed} ${text}`);
  const phase = random() * 6;
  const many = Math.min(glyphs.length, MOST_LETTERS);
  let at = x;
  for (let index = 0; index < many; index++) {
    const along = many > 1 ? index / (many - 1) : 0;
    // Smaller and smaller, but the same length in all.
    const taper = squeeze < 1 ? squeeze * (1 + (1 - squeeze) * (0.5 - along)) : 1;
    const own = taper * (1 + (random() - 0.5) * habit.size);
    const drift = Math.sin(phase + index * 0.62) * habit.drift + (random() - 0.5) * habit.bounce;
    const lean = habit.slant + (random() - 0.5) * 2 * habit.lean;
    const first = index === 0 || letters[index - 1] === ' ';
    const press = Math.max(0, (first ? 0.7 : 0.35) + (random() - 0.4) * 0.8);
    const wide = widths[index] * taper;
    if (letters[index] !== ' ') {
      canvas.save();
      canvas.translate(at + wide / 2, y + (drift + habit.climb * index * 0.35) * size);
      canvas.rotate(lean, 0, 0);
      canvas.scale(own, own * (1 + (random() - 0.5) * 0.05));
      const origin = [{ x: 0, y: 0 }];
      const left = -widths[index] / 2;
      canvas.drawGlyphs([glyphs[index]], origin, left, 0, font, ink(pen.colour, pen.hand === 'biro' ? 0.86 + press * 0.12 : 0.96));
      if (press > 0.05) canvas.drawGlyphs([glyphs[index]], origin, left, 0, font, ink(pen.colour, 0.9, Math.max(0.05, press * habit.swell * size)));
      canvas.restore();
    }
    at += wide + habit.tight * size * taper;
  }
  return at;
}

/** Write inside a layer, and wear the ink where the pen was running dry. */
export function dry(canvas: SkCanvas, area: { x: number; y: number; w: number; h: number }, hand: Pen['hand'], seed: number, draw: () => void) {
  const layer = ink('#000000');
  // Ink darkens what is printed under it.
  layer.setBlendMode(BlendMode.Multiply);
  canvas.saveLayer(layer);
  draw();
  // A fat nib leaves streaks along the way it was going; a ball skips.
  const random = seededFrom(`dry ${seed}`);
  const many = hand === 'marker' ? area.w / 13 : area.w / 5;
  for (let at = 0; at < many; at++) {
    const [x, y] = [area.x + random() * area.w, area.y + random() * area.h];
    const gone = ink('#000000', hand === 'marker' ? 0.25 + random() * 0.45 : 0.3 + random() * 0.3, hand === 'marker' ? 0.25 + random() * 0.3 : 0.5);
    gone.setBlendMode(BlendMode.DstOut);
    const long = hand === 'marker' ? 5 + random() * 16 : 0.6 + random() * 1.4;
    canvas.drawLine(x, y, x + long, y - long * (0.03 + random() * 0.08), gone);
  }
  canvas.restore();
}

/** Printed words, each letter where the last one ended, with room between. */
export function print(
  canvas: SkCanvas, face: SkTypeface, text: string, x: number, y: number, size: number, colour: string,
  { track = 0, align = 'left', alpha = 1 }: { track?: number; align?: 'left' | 'right' | 'middle'; alpha?: number } = {},
) {
  const font = fontOf(face, size);
  const glyphs = font.getGlyphIDs(text);
  const widths = font.getGlyphWidths(glyphs);
  const all = sum(widths) + track * Math.max(0, widths.length - 1);
  let at = align === 'left' ? x : align === 'right' ? x - all : x - all / 2;
  const places = widths.map((wide) => {
    const place = { x: at, y: 0 };
    at += wide + track;
    return place;
  });
  canvas.drawGlyphs(glyphs, places, 0, y, font, ink(colour, alpha));
}
