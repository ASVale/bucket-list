/**
 * Normalising and comparing text people type. Used by validation, the word
 * filter and the impersonation guard.
 */

/** Characters as people count them (code points), not UTF-16 units. */
export function lengthOf(text: string): number {
  return Array.from(text).length;
}

type Range = readonly [first: number, last: number];

/**
 * Removed wherever they are: control characters, text-direction overrides (which
 * can make one name look like another) and characters that show as nothing.
 */
const UNSAFE: readonly Range[] = [
  [0x00, 0x1f], [0x7f, 0x9f],
  [0xad, 0xad], // soft hyphen
  [0x34f, 0x34f], // grapheme joiner
  [0x61c, 0x61c], // Arabic letter mark
  [0x115f, 0x1160], // Hangul fillers, and the two below
  [0x17b4, 0x17b5],
  [0x180b, 0x180f], // Mongolian separators
  [0x200b, 0x200b], [0x200e, 0x200f], [0x202a, 0x202e], [0x2060, 0x206f],
  [0x2800, 0x2800], // blank Braille cell
  [0x3164, 0x3164], [0xffa0, 0xffa0],
  [0xd800, 0xdfff], // half of a character
  [0xfeff, 0xfeff], [0xfff9, 0xfffb],
  [0x1d173, 0x1d17a], [0xe0000, 0xe0fff],
];

/**
 * Accents and signs that pile up on the letter before them. Marks of the Indian
 * and other scripts that build syllables out of many are left out.
 */
const STACKING: readonly Range[] = [
  [0x300, 0x36f], [0x483, 0x489], [0x591, 0x5bd], [0x5bf, 0x5bf], [0x5c1, 0x5c2], [0x5c4, 0x5c5],
  [0x610, 0x61a], [0x64b, 0x65f], [0x670, 0x670], [0x6d6, 0x6dc], [0x6df, 0x6e4],
  [0xe31, 0xe31], [0xe34, 0xe3a], [0xe47, 0xe4e], [0xeb1, 0xeb1], [0xeb4, 0xebc], [0xec8, 0xece],
  [0x1ab0, 0x1aff], [0x1dc0, 0x1dff], [0x20d0, 0x20ff], [0xfe20, 0xfe2f],
];
/** More than any living language puts on one letter. */
const MOST_STACKED = 3;

const inRanges = (code: number, ranges: readonly Range[]) =>
  ranges.some(([first, last]) => code >= first && code <= last);

const ZWNJ = 0x200c;
const ZWJ = 0x200d;
const isVariation = (code: number) => code >= 0xfe00 && code <= 0xfe0f;
const isStacking = (code: number) => inRanges(code, STACKING);
/** Shows something by itself. NaN stands for the end of the text. */
const isVisible = (code: number) =>
  code > 0x20 && code !== 0xa0 && code !== ZWNJ && code !== ZWJ && !isVariation(code) &&
  !isStacking(code) && !/\s/.test(String.fromCodePoint(code));
/** Joiners do something only in emoji and in scripts from Hebrew onwards, never in ours. */
const canJoin = (code: number) => code >= 0x590 && isVisible(code);

/** The flags of England, Scotland and Wales: a black flag spelt out in tag characters. */
const TAG_FLAG = /\u{1f3f4}[\u{e0030}-\u{e0039}\u{e0061}-\u{e007a}]{3,6}\u{e007f}/gu;

/** Direction overrides and isolates. Nobody types one by accident. */
export function changesDirection(text: string): boolean {
  return /[\u202a-\u202e\u2066-\u2069]/.test(text);
}

function removeUnsafe(text: string, keepNewlines: boolean): string {
  let out = '';
  for (const char of text) {
    if (char === '\n' && keepNewlines) out += char;
    else if (char === '\n' || char === '\t') out += ' ';
    else if (!inRanges(char.codePointAt(0)!, UNSAFE)) out += char;
  }
  return out;
}

/**
 * Joiners and variation selectors show as nothing, so they stay only where they
 * change what is either side of them. Piles of accents are cut short.
 */
function tidyMarks(text: string): string {
  const chars = Array.from(text);
  let out = '';
  /** The last character kept that shows, or NaN after a space. */
  let base = NaN;
  let stacked = 0;
  chars.forEach((char, at) => {
    const code = char.codePointAt(0)!;
    const next = chars[at + 1]?.codePointAt(0) ?? NaN;
    if (code === ZWNJ || code === ZWJ) {
      if (canJoin(base) && canJoin(next)) out += char;
    } else if (isVariation(code)) {
      // After a symbol, or in a keycap such as 1️⃣. After a letter it hides.
      const keycap = next === 0x20e3 && /[0-9#*]/.test(String.fromCodePoint(base || 0x20));
      if (keycap || base === 0xa9 || base === 0xae || base >= 0x2000) out += char;
    } else if (isStacking(code)) {
      stacked += 1;
      if (stacked <= MOST_STACKED) out += char;
    } else {
      out += char;
      base = isVisible(code) ? code : NaN;
      stacked = 0;
    }
  });
  return out;
}

function clean(text: string, keepNewlines: boolean): string {
  const lines = text.replace(/\r\n?/g, '\n').normalize('NFC');
  const flags = lines.match(TAG_FLAG) ?? [];
  const tidy = lines
    .split(TAG_FLAG)
    .map((part) => removeUnsafe(part, keepNewlines))
    // Put each flag back whole, once what is around it is clean.
    .map((part, at) => tidyMarks(part) + (flags[at] ?? ''))
    .join('')
    .normalize('NFC');
  return Array.from(tidy).some((char) => isVisible(char.codePointAt(0)!)) ? tidy : '';
}

/** One line of text: unsafe characters removed, runs of space collapsed. */
export function normaliseLine(text: string): string {
  return clean(text, false).replace(/\s+/g, ' ').trim();
}

/** Several lines: as above, keeping line breaks but at most one blank line. */
export function normaliseParagraphs(text: string): string {
  return clean(text, true)
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * One clean line of at most `max` characters: the text cut short rather than
 * refused. For what is typed into lists. Empty when nothing visible is left.
 */
export function cleanLine(text: string, max: number): string {
  // Again after cutting, which can leave half a flag or a joiner at the end.
  return normaliseLine(Array.from(normaliseLine(text)).slice(0, max).join(''));
}

/** Lower case without accents, for searching: "Amélie" matches "amelie". */
export function foldForSearch(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Split into words: anything that is not a letter or digit separates them.
 * Written as plain ranges because not every JavaScript engine the app runs on
 * understands \p{L}. Emoji and punctuation separate words too.
 */
export function wordsOf(text: string, alsoInWord = ''): string[] {
  const inWord = new RegExp(`[a-z0-9\\u00c0-\\u1fff\\u2c00-\\ud7ff\\uf900-\\uffef${alsoInWord}]+`, 'gi');
  return text.match(inWord) ?? [];
}

/** Letters from other alphabets, digits and symbols that pass for Latin ones. */
const LOOK_ALIKES: Record<string, string> = {
  '0': 'o', '1': 'l', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b',
  '@': 'a', $: 's', '!': 'l', '|': 'l',
  // "i" and "l" are folded together because "1" and a capital "I" pass for both.
  i: 'l', ı: 'l',
  // Cyrillic
  а: 'a', в: 'b', е: 'e', з: 'e', і: 'l', ј: 'j', к: 'k', м: 'm', н: 'h', о: 'o',
  р: 'p', с: 'c', ѕ: 's', т: 't', у: 'y', х: 'x',
  // Greek
  α: 'a', β: 'b', ε: 'e', ι: 'l', κ: 'k', ν: 'v', ο: 'o', ρ: 'p', τ: 't', υ: 'u', χ: 'x',
};

/**
 * Reduce text to a shape where look-alikes are equal: "Adm1n", "аdmin" (with a
 * Cyrillic a) and "admin" all give the same skeleton. Only for comparing.
 */
export function skeleton(text: string): string {
  let out = '';
  for (const char of foldForSearch(text)) out += LOOK_ALIKES[char] ?? char;
  return out.replace(/rn/g, 'm').replace(/vv/g, 'w');
}
