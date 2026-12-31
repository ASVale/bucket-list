/**
 * The lap of honour's own colours and lettering, taken from the approved
 * prototype (`docs/mockups/wrapped/a-lap-of-honour.html`).
 *
 * Each card is a different room, so there is no single palette: what is here
 * is what more than one card shares (brass, card, wool, shadow), and the type
 * roles every card is set in. A card's own wall and object colours live in
 * its own file.
 */
import { font, type FontName } from '@/theme/fonts';

import { CHARS, FACE_METRICS } from './metrics';

/** Brass: studs, rails, plates, gilt lettering. Lit from the top left. */
export const brass = {
  glint: '#FFF3C4',
  light: '#F6E6A8',
  mid: '#E3BF62',
  deep: '#C39536',
  shade: '#8C661C',
  /** Flat gilt for small lettering on a dark ground. */
  gilt: '#E7C873',
  /** The stops of a gold-leaf sweep, left to right. */
  leaf: ['#F4DC92', '#D9AE55', '#F8E7A8', '#C4963A', '#EFD487', '#B8892E'],
} as const;

/** Things made of card, paper and wool that turn up on more than one card. */
export const stuff = {
  /** Beer-mat and sign card. */
  card: '#F6E9C9',
  cardLit: '#FBF1D6',
  cardShade: '#EBDCB6',
  cardEdge: '#C2AD7E',
  /** Luggage-label manila. */
  manila: '#E6CB94',
  manilaInk: '#33230E',
  /** Printer's red and bottle green, as on the mats and the sign. */
  claret: '#8E1F2B',
  matRed: '#A3162A',
  bottle: '#0B4F3C',
  /** The two wools of the scarf. */
  woolClaret: '#7A1F2B',
  woolSky: '#9CC3DA',
  /** String and cord. */
  string: '#D8C89B',
  /** Cream lettering on a dark wall. */
  cream: '#F6EBCB',
  /** Pen on a dark surface. */
  pen: '#FFE9A8',
} as const;

/** The colour of the marks and the cross over a wall. (Back and Next have their own, `FEET` in `../Story`.) */
export const ink = {
  onDark: '#F4ECD8',
  onLight: '#2B2416',
} as const;

/**
 * The lettering, by the job it does. Every one is a face in `@/theme/fonts`;
 * where the prototype used a weight the app does not ship, the nearest that it
 * does is here (said beside it).
 */
export const face = {
  /** Small spaced capitals over a card, and anything printed on a mat or a sign. */
  over: font.barlow.semibold,
  poster: font.barlow.bold,
  /** The two lines under a card. The prototype's were 600 and 400; the app has 700 and 500. */
  caption: font.archivo.bold,
  captionSoft: font.archivo.medium,
  /** The fat display serif: the year on the sign, the day on the mat. */
  display: font.yeseva.regular,
  /** The swashy italic. The prototype's heaviest lines were 900; the app has 700. */
  italic: font.playfair.boldItalic,
  /** Pen and pencil. */
  hand: font.caveat.bold,
  handLight: font.caveat.semibold,
  /** Date stamps and small counts. */
  mono: font.mono.medium,
  monoLight: font.mono.regular,
  /** Engraved capitals. */
  engraved: font.cinzel.medium,
  engravedBold: font.cinzel.bold,
  /** A soft book serif and its italic. The prototype's italic was 500; the app has 600. */
  book: font.fraunces.bold,
  bookItalic: font.fraunces.semiboldItalic,
  /** A printed form's heading. The prototype's was Libre Baskerville bold, which the app does not ship. */
  form: font.oldStandard.bold,
  formItalic: font.baskerville.italic,
  /** Old letterpress: the names on a map. The prototype's own faces for it. */
  chart: font.fell.italic,
  chartCaps: font.fell.smallCaps,
  /** Heavy tall capitals: the letters of a cinema sign, a felt pennant. */
  tall: font.anton.regular,
} as const;

/** Everything the cards are set in: loaded before the first card shows. Add a face here when a card needs a new one. */
export const lapFonts: readonly FontName[] = [...new Set(Object.values(face))];

/** One point of the prototype's 393-point-wide phone. Every size in a card is a multiple of the stage's `u`. */
export const STAGE_WIDTH = 393;
/** The prototype's height in the same points. */
export const STAGE_HEIGHT = 852;
/** The shortest stage a card is drawn for: a 320 x 568 phone, in prototype points. */
export const SHORT_HEIGHT = 698;

/**
 * How wide some words are, in ems of the face, worked out from the font file
 * (`scripts/wrapped/faceMetrics.mjs`) so that nothing has to be measured on
 * the device. Kerning is not counted; it is close enough to fit a line.
 */
export function emsOf(text: string, name: FontName): number {
  const metrics = FACE_METRICS[name];
  if (!metrics) return text.length * 0.5;
  let sum = 0;
  for (const ch of text) {
    const at = CHARS.indexOf(ch === '\u00A0' ? ' ' : ch);
    sum += at < 0 ? 600 : metrics.widths[at];
  }
  return sum / 1000;
}

/** The width of `text` at `size`, with `spacing` added after every character. */
export function widthOf(text: string, name: FontName, size: number, spacing = 0): number {
  return emsOf(text, name) * size + [...text].length * spacing;
}

/**
 * The largest size, no more than `size` and no less than `least`, at which
 * `text` fits in `width` on one line. `spacing` is letter spacing as a share
 * of the size, so that it shrinks with the letters.
 */
export function sizeToFit(text: string, name: FontName, width: number, size: number, least: number, spacing = 0): number {
  const ems = emsOf(text, name) + [...text].length * spacing;
  return Math.max(least, Math.min(size, width / Math.max(ems, 0.01)));
}

/**
 * `text` broken into at most `lines` lines no wider than `width`, at the
 * largest size from `size` down to `least` that manages it. When even the
 * least will not do, the last line is cut short with an ellipsis.
 *
 * Lines are evened out, so that a last word is not left by itself. `single`
 * is a size down to which one line is preferred to two: for a label, where
 * a slightly smaller name on one line sits better than a broken one.
 */
export function wrapToFit(
  text: string,
  name: FontName,
  { width, size, least, lines, spacing = 0, single }: { width: number; size: number; least: number; lines: number; spacing?: number; single?: number },
): { size: number; lines: string[] } {
  // A last word of a letter or two ("Paddington 2") stays with the word before it.
  const words = text.trim().split(/\s+/);
  if (words.length > 1 && words[words.length - 1].length <= 2) words.splice(-2, 2, `${words[words.length - 2]}\u00A0${words[words.length - 1]}`);
  const wide = (words_: string, at: number) => widthOf(words_, name, at, spacing * at);
  const breakAt = (at: number, limit = width): string[] => {
    const out: string[] = [];
    let line = '';
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (line && wide(next, at) > limit) {
        out.push(line);
        line = word;
      } else line = next;
    }
    if (line) out.push(line);
    return out;
  };
  const whole = words.join(' ');
  if (single !== undefined) {
    for (let at = size; at >= single; at -= 0.5) if (wide(whole, at) <= width) return { size: at, lines: [whole] };
  }
  for (let at = size; at >= least; at -= 0.5) {
    let broken = breakAt(at);
    if (broken.length > lines || !broken.every((line) => wide(line, at) <= width)) continue;
    // The same number of lines in the narrowest measure that still holds them: that is the even break.
    for (let limit = width * 0.96; broken.length > 1 && limit > width * 0.4; limit -= width * 0.04) {
      const even = breakAt(at, limit);
      if (even.length !== broken.length || !even.every((line) => wide(line, at) <= width)) break;
      broken = even;
    }
    return { size: at, lines: broken };
  }
  const broken = breakAt(least);
  const kept = broken.slice(0, lines);
  let last = broken.length > lines ? `${kept[lines - 1]}…` : kept[kept.length - 1];
  while (last.length > 2 && wide(last, least) > width) last = `${last.slice(0, -2).trimEnd()}…`;
  kept[kept.length - 1] = last;
  return { size: least, lines: kept };
}

/** How far below the top of a line of `lineHeight` the baseline of `name` sits, at `size`. */
export function baselineOf(name: FontName, size: number, lineHeight: number): number {
  const metrics = FACE_METRICS[name] ?? { ascent: 0.95, descent: 0.25 };
  return (lineHeight - (metrics.ascent + metrics.descent) * size) / 2 + metrics.ascent * size;
}

/** The same small unevenness every time: nothing in a card is random. 0 to 1. */
export function wobble(i: number, k = 1): number {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
