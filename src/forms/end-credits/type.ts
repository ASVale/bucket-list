import type { FontName } from '@/theme/fonts';

/**
 * What everything but the names is set in. Cinzel's lower case is drawn as small
 * capitals, so a label set as it is written comes out in true small caps. The quotes and asides are Bodoni italic, and
 * "The End" is Pinyon, a copperplate script: a title house's three drawers.
 */
export const face = {
  name: 'Cinzel_700Bold',
  role: 'Cinzel_500Medium',
  aside: 'BodoniModa_600SemiBold_Italic',
  script: 'PinyonScript_400Regular',
} as const satisfies Record<string, FontName>;

/**
 * The faces a name can be billed in, each unlike the rest in how it is built.
 * `size` makes them look as large as each other, `lead` is the line's height and
 * `drop` brings capitals to the middle of it, all in ems.
 */
export const NAMES = {
  /** Heavy and condensed, in capitals. */
  poster: { font: 'Anton_400Regular', upper: true, track: 0.012, size: 0.97, lead: 1.14, drop: 0 },
  /** A fat, sharp serif. */
  fat: { font: 'DMSerifDisplay_400Regular', upper: false, track: 0.004, size: 1.06, lead: 1.04, drop: -0.02 },
  /** Thick and hair-thin, on the slope. */
  italic: { font: 'BodoniModa_600SemiBold_Italic', upper: false, track: 0, size: 1.06, lead: 1.08, drop: 0.012 },
  /** Ruler and compasses, in capitals, spaced. */
  geometric: { font: 'Jost_700Bold', upper: true, track: 0.055, size: 0.9, lead: 1.08, drop: 0 },
  /** Bracketed curves. */
  curvy: { font: 'YesevaOne_400Regular', upper: false, track: 0, size: 0.98, lead: 1.1, drop: 0.012 },
  /** The office typewriter. */
  typed: { font: 'CourierPrime_700Bold', upper: false, track: -0.045, size: 1.08, lead: 0.98, drop: 0.07 },
  /** Fat, round and friendly. */
  round: { font: 'Outfit_800ExtraBold', upper: false, track: -0.008, size: 0.98, lead: 1.1, drop: -0.015 },
  /** Cut in stone, in small capitals. */
  stone: { font: 'Cinzel_700Bold', upper: false, track: 0.035, size: 0.98, lead: 1.12, drop: 0.048 },
} as const satisfies Record<string, { font: FontName; upper: boolean; track: number; size: number; lead: number; drop: number }>;
export type NameFace = keyof typeof NAMES;

/** Advance widths of the printable ASCII characters, in thousandths of the size, read from the font files. */
const WIDTHS: Record<NameFace, readonly number[]> = {
  poster: [234,229,429,546,462,1057,520,214,291,291,452,355,236,311,229,405,494,331,494,494,494,494,494,494,494,494,242,245,321,311,321,492,864,485,479,474,493,412,399,485,499,227,466,472,397,746,498,486,472,494,477,461,396,474,469,712,484,446,410,318,405,318,474,365,317,483,501,491,498,488,280,504,505,243,263,491,248,758,499,497,501,498,347,475,305,499,461,696,459,461,386,340,216,340,493],
  fat: [218,333,425,557,532,871,721,223,368,368,433,541,300,332,300,342,502,350,532,532,538,532,530,489,502,532,300,300,541,541,541,506,877,650,598,603,648,555,538,656,691,301,427,654,540,791,653,670,565,670,628,521,627,649,632,921,614,590,560,342,336,342,541,532,400,518,581,494,574,507,343,531,580,280,281,582,286,871,578,545,578,565,441,436,361,567,530,781,568,536,465,338,267,338,541],
  italic: [250,355,435,630,582,1000,817,234,369,369,635,530,255,360,236,520,644,471,583,554,634,538,590,536,586,590,234,255,560,560,560,571,1010,753,660,688,732,608,585,765,754,384,487,724,597,886,746,737,644,728,746,578,669,708,757,1045,759,741,583,356,520,346,545,560,500,562,510,465,568,483,381,604,576,308,276,529,303,831,580,510,559,516,441,435,340,581,528,758,553,554,461,302,230,302,688],
  geometric: [300,344,518,667,622,919,752,307,341,341,592,674,324,222,322,608,662,509,656,621,698,645,669,603,627,669,322,393,640,626,640,627,770,735,664,701,733,603,553,814,786,320,330,699,528,891,794,821,623,863,647,625,561,701,735,1065,686,660,620,362,546,362,510,531,375,539,617,494,617,573,344,610,569,276,272,577,270,820,575,590,617,617,411,456,318,575,527,761,532,521,522,398,352,398,575],
  curvy: [280,310,370,650,595,750,690,210,355,355,390,515,245,470,240,350,670,415,575,585,600,570,620,530,615,620,240,245,505,460,505,560,840,680,680,650,715,645,610,700,765,385,550,690,610,985,740,740,675,740,700,595,635,710,665,985,665,665,635,350,350,350,480,390,220,605,615,530,620,560,425,605,665,340,330,600,340,950,665,610,625,615,505,540,450,650,560,835,555,560,545,370,225,370,515],
  typed: Array.from({ length: 95 }, () => 600),
  round: [185,297,471,673,613,698,701,254,315,315,489,571,287,463,304,376,671,390,576,569,613,568,579,530,569,579,300,286,571,571,571,496,766,742,650,692,761,627,602,791,739,305,550,721,567,866,748,812,640,819,663,596,649,708,722,1012,724,694,617,352,376,352,474,517,338,603,603,501,603,554,452,588,583,275,288,563,276,879,583,582,603,603,453,471,410,550,550,800,550,541,495,349,308,349,571],
  stone: [250,269,363,575,558,740,807,200,423,423,388,481,231,380,222,426,653,393,617,563,619,554,630,545,603,630,222,231,493,481,481,462,990,717,674,780,828,632,596,836,862,387,385,757,617,953,865,879,656,883,747,578,667,821,728,971,729,702,661,417,426,417,553,500,537,644,604,683,748,564,535,730,751,352,341,673,549,863,779,777,586,767,658,515,599,705,637,870,650,636,607,380,257,380,494],
};

/** How wide a run of text is at a size, with its tracking (in ems). */
export function widthOf(text: string, set: NameFace, size: number, track = 0): number {
  let sum = 0;
  let count = 0;
  // An accented letter is as wide as the plain one; its accent is a mark of its own once taken apart.
  for (const one of text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) {
    // What the face does not have comes from the phone's own: Chinese, Japanese and Korean fill the square.
    sum += WIDTHS[set][one.charCodeAt(0) - 32] ?? (one.charCodeAt(0) >= 0x2e80 ? 1000 : 720);
    count += 1;
  }
  return (sum / 1000 + track * count) * size;
}

/** How many lines a text takes in a column, breaking between words as the page does. */
export function linesIn(text: string, set: NameFace, size: number, width: number, track = 0): number {
  const room = width * 0.97;
  let lines = 1;
  let used = 0;
  for (const word of text.trim().split(/\s+/)) {
    const wide = widthOf(word, set, size, track);
    const space = used ? widthOf(' ', set, size, track) : 0;
    if (used && used + space + wide > room) {
      lines += 1;
      used = 0;
    }
    if (wide > room) {
      lines += Math.ceil(wide / room) - 1;
      used = wide % room;
    } else used += (used ? space : 0) + wide;
  }
  return lines;
}

export interface Fitted {
  face: NameFace;
  size: number;
  lines: number;
  /** The height of a line. */
  lead: number;
  /** The name with its lines broken by hand, so that none is left with one short word. */
  text: string;
  /** It will not go in even so: cut it short at this many lines. */
  cut?: number;
}

/** Break a name into so many lines, as even as they can be. Null when a line will not fit. */
function evenly(words: readonly string[], lines: number, wide: (from: number, to: number) => number, room: number): number[] | null {
  // best[l][i]: the widest line when the first i words are on l lines.
  const best: number[][] = [[0]];
  const from: number[][] = [[]];
  for (let l = 1; l <= lines; l += 1) {
    best.push([]);
    from.push([]);
    for (let i = l; i <= words.length; i += 1) {
      for (let j = l - 1; j < i; j += 1) {
        const before = best[l - 1][j];
        const own = before === undefined ? Infinity : wide(j, i);
        if (own > room) continue;
        const most = Math.max(before, own);
        if (best[l][i] === undefined || most < best[l][i]) [best[l][i], from[l][i]] = [most, j];
      }
    }
  }
  if (best[lines][words.length] === undefined) return null;
  const breaks: number[] = [];
  for (let l = lines, i = words.length; l > 0; l -= 1) breaks.unshift((i = from[l][i]));
  return breaks;
}

/** A sentence in the italic with its lines about as long as each other, so that none ends on one word. */
export function evenText(text: string, width: number, size: number, most = 4): string {
  const words = text.trim().split(/\s+/);
  const lines = linesIn(text, 'italic', size, width);
  if (lines < 2 || lines > most) return text;
  const breaks = evenly(words, lines, (from, to) => widthOf(words.slice(from, to).join(' '), 'italic', size), width * 0.97);
  return breaks ? breaks.map((from, at) => words.slice(from, breaks[at + 1]).join(' ')).join('\n') : text;
}

/** A name on more than one line is loud enough a little smaller. */
const STACKED = 0.76;

/**
 * How a name is set: as large as it can be with every word whole, though one
 * line fewer is worth a slightly smaller letter. At the smallest size a name that
 * still will not go in is cut short. `max` and `min` are as they look in any
 * face: each is set to its own measure.
 */
export function fitName(title: string, width: number, max: number, min: number, most: number, set: NameFace): Fitted {
  const { upper, track, size: own, lead } = NAMES[set];
  const text = upper ? title.trim().toUpperCase() : title.trim();
  const words = text.split(/\s+/);
  const room = width * 0.97;
  const least = Math.round(min * own);
  // Everything grows with the size, so it is measured once.
  const each = words.map((word) => widthOf(word, set, 1, track));
  const space = widthOf(' ', set, 1, track);
  const wide = (from: number, to: number) => each.slice(from, to).reduce((a, b) => a + b, 0) + space * (to - from - 1);
  let chosen: Fitted | null = null;
  for (let lines = 1; lines <= Math.min(most, words.length); lines += 1) {
    for (let size = Math.max(least, Math.round(max * own * (lines > 1 ? STACKED : 1))); size >= least; size -= 1) {
      const breaks = evenly(words, lines, (from, to) => wide(from, to) * size, room);
      if (!breaks) continue;
      if (!chosen || size > chosen.size * 1.3) {
        chosen = { face: set, size, lines, lead: Math.round(size * lead), text: breaks.map((from, at) => words.slice(from, breaks[at + 1]).join(' ')).join('\n') };
      }
      break;
    }
  }
  if (chosen) return chosen;
  const lines = Math.min(most, linesIn(text, set, least, width, track));
  return { face: set, size: least, lines, lead: Math.round(least * lead), text, cut: lines };
}

/** The style of a name as it was fitted. Its accents and tails have room outside the lines, which a phone would cut. */
export function lettering({ face: set, size, lead }: Fitted) {
  const { font, track, drop } = NAMES[set];
  const spare = Math.ceil(size * 0.3);
  return {
    fontFamily: font, fontSize: size, lineHeight: lead, letterSpacing: size * track,
    paddingVertical: spare, marginTop: Math.round(size * drop) - spare, marginBottom: -spare - Math.round(size * drop),
    paddingRight: 6, marginRight: -6,
  };
}

/** A size at which a label goes on one line. (A browser will not shrink it by itself.) */
export function fitLine(text: string, width: number, size: number, track: number): number {
  const wide = widthOf(text, 'stone', size, track);
  return wide <= width ? size : Math.max(8, Math.floor((size * width * 2) / wide) / 2);
}

/** A label as it goes on its plate. Set larger than usual it may take two lines, where one would have to be shrunk to fit. */
export function fitLabel(text: string, width: number, size: number, track: number, scale: number): { text: string; size: number; lines: 1 | 2 } {
  const one = fitLine(text, width, size, track);
  const words = text.trim().split(/\s+/);
  if (scale > 1 && words.length > 1) {
    for (let at = size; at > one; at -= 0.5) {
      const breaks = evenly(words, 2, (from, to) => widthOf(words.slice(from, to).join(' '), 'stone', at, track), width);
      if (breaks) return { text: `${words.slice(0, breaks[1]).join(' ')}\n${words.slice(breaks[1]).join(' ')}`, size: at, lines: 2 };
    }
  }
  return { text, size: one, lines: 1 };
}
