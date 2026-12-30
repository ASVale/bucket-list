/** Reading the number at the front of a quantity, and scaling it. */

const GLYPHS: Record<string, number> = {
  '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅕': 1 / 5, '⅖': 2 / 5, '⅗': 3 / 5,
  '⅘': 4 / 5, '⅙': 1 / 6, '⅚': 5 / 6, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8,
};
const GLYPH = `[${Object.keys(GLYPHS).join('')}]`;
/** "2", "1.5", "1,5", "1/2", "1 1/2", "½", "1 ½", "1½". */
export const NUMBER = `(?:\\d+\\s*${GLYPH}|\\d+\\s+\\d+\\s*[/⁄]\\s*\\d+|\\d+\\s*[/⁄]\\s*\\d+|\\d+(?:[.,]\\d{1,3})?|${GLYPH})`;

/** The value of a number written as in `NUMBER`. NaN for anything else. */
export function numberIn(text: string): number {
  const tidy = text.trim();
  const glyph = tidy.match(new RegExp(`^(\\d*)\\s*(${GLYPH})$`));
  if (glyph) return Number(glyph[1] || 0) + GLYPHS[glyph[2]];
  const fraction = tidy.match(/^(?:(\d+)\s+)?(\d+)\s*[/⁄]\s*(\d+)$/);
  if (fraction) return Number(fraction[3]) === 0 ? NaN : Number(fraction[1] ?? 0) + Number(fraction[2]) / Number(fraction[3]);
  if (/^\d{1,3}(?:,\d{3})+$/.test(tidy)) return Number(tidy.replace(/,/g, ''));
  return /^\d+(?:[.,]\d+)?$/.test(tidy) ? Number(tidy.replace(',', '.')) : NaN;
}

const AMOUNT = new RegExp(`^(${NUMBER})(?:(\\s*(?:-|–|—|to)\\s*)(${NUMBER}))?(?![\\d.,/⁄])(.*)$`, 'i');
/** Weighed or poured, so written in decimals and not in fractions. */
const FINE = /^\s*(?:g|grams?|ml|millilitres?|milliliters?|mg|mm|°)\b/i;
const LARGE = /^\s*(?:kg|kilos?|kilograms?|l|litres?|liters?|cm|cl|dl)\b/i;
const CONTAINER = 'tin|can|jar|pack|packet|clove|slice|sprig|stick|stalk|sheet|bulb|head|knob|thumb|handful|fillet|rasher|cup|bunch|pinch|dash';
/** Second numbers that say how big each one is, and so do not change: "2 x 400 g", "1 (400 g) tin", "1 tin (400 g)". */
const SIZE_OF_EACH = new RegExp(`^\\s*(?:[x×]\\s*\\d|\\(|(?:${CONTAINER})(?:e?s)?\\s*\\()`, 'i');

const EIGHTHS: [number, string][] = [
  [0, ''], [1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾'], [1, ''],
];

const decimal = (value: number, places: number) => String(Number(value.toFixed(places)));

function write(value: number, unit: string): string {
  if (FINE.test(unit)) return decimal(value, value >= 10 ? 0 : 1);
  if (LARGE.test(unit)) return decimal(value, 2);
  const whole = Math.floor(value);
  const rest = value - whole;
  const [near, glyph] = EIGHTHS.reduce((best, one) => (Math.abs(one[0] - rest) < Math.abs(best[0] - rest) ? one : best));
  const base = whole + (near === 1 ? 1 : 0);
  if (base === 0 && !glyph) return decimal(value, 2);
  return glyph ? `${base ? `${base} ` : ''}${glyph}` : String(base);
}

/** Things counted by name, so that two of them read as two. */
const COUNTED = new RegExp(`^(\\s*(?:(?:small|large|big|good) )?)(${CONTAINER})(e?s)?(?=$|[\\s,)])`, 'i');

function agree(unit: string, value: number): string {
  return unit.replace(COUNTED, (_whole, gap: string, word: string) => {
    if (value <= 1) return `${gap}${word}`;
    return `${gap}${word}${/(?:ch|sh)$/i.test(word) ? 'es' : 's'}`;
  });
}

export interface Scaled {
  text: string;
  /** False when it could not be worked out, so the text is as it was written. */
  scaled: boolean;
}

/**
 * A quantity for more or fewer people: "200 g" for twice as many is "400 g",
 * "1 ½" is "3", "2-3" is "4-6". One that does not start with a number ("a
 * pinch"), or has a second measure that would no longer agree ("200 g / 7 oz"),
 * is left as it was written, and `scaled` says so.
 */
export function scaleQuantity(quantity: string, factor: number): Scaled {
  const asWritten = { text: quantity, scaled: false };
  if (!Number.isFinite(factor) || factor <= 0) return asWritten;
  const match = quantity.trim().match(AMOUNT);
  if (!match) return asWritten;
  const [, first, dash, second, unit] = match;
  const [from, to] = [numberIn(first), second === undefined ? undefined : numberIn(second)];
  if (!Number.isFinite(from) || from === 0 || (to !== undefined && !Number.isFinite(to))) return asWritten;
  if (new RegExp(`\\d|${GLYPH}`).test(unit) && !SIZE_OF_EACH.test(unit)) return asWritten;
  if (factor === 1) return { text: quantity, scaled: true };
  const last = (to ?? from) * factor;
  const [low, high] = [write(from * factor, unit), to === undefined ? undefined : write(last, unit)];
  const amount = high === undefined || high === low ? low : `${low}${dash}${high}`;
  return { text: `${amount}${agree(unit, last)}`, scaled: true };
}
