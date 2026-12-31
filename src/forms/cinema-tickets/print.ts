import type { Collection, ItemView } from '@/core';

import { STOCKS, type Stock } from './palette';

/** What is printed on a ticket, worked out from real data. */

export function hash(text: string): number {
  let value = 2166136261;
  for (let index = 0; index < text.length; index++) {
    value = Math.imul(value ^ text.charCodeAt(index), 16777619);
  }
  // Final mix, so ids that differ by one character do not land together.
  value = Math.imul(value ^ (value >>> 15), 2246822507);
  return (value ^ (value >>> 13)) >>> 0;
}

/** Each film keeps one card colour everywhere: strip, stub and pile. */
export const stockFor = (item: ItemView): Stock => STOCKS[hash(item.id) % STOCKS.length];

/** Which of the pre-torn edges a film's ticket has. */
export const TEARS = 2;
export const tearFor = (item: ItemView): number => (hash(item.id) >>> 8) % TEARS;

/** Stable serial: place in the collection; items the user added start at 500. */
export function serialFor(item: ItemView, collection: Collection): string {
  const index = collection.items.findIndex((entry) => entry.id === item.id);
  const number = index >= 0 ? index + 1 : 500 + (hash(item.id) % 500);
  return `No. ${String(number).padStart(3, '0')}`;
}

export const admits = (collection: Collection) =>
  collection.sharedWith ? 'Admit two' : 'Admit one';

/** "we" on a shared list, "I" on your own. */
export const whoHas = (collection: Collection) => (collection.sharedWith ? "we've" : "I've");

/**
 * "Dir. King · 2017 · 104 min", from whichever of the three exist. A long
 * director's name loses the "Dir." and then the running time, never its end.
 * Only a film's second line is its director; anything else's is printed as it is.
 */
export function smallPrint(item: ItemView, maxLetters: number, film = true): string {
  const { year, minutes } = item.facts ?? {};
  const line = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' · ');
  const when = year ? String(year) : '';
  const long = minutes ? `${minutes} min` : '';
  const choices = [
    line(item.subtitle && film && `Dir. ${item.subtitle}`, when, long),
    line(item.subtitle, when, long),
    line(item.subtitle, when),
  ];
  return choices.find((choice) => choice.length <= maxLetters) ?? choices[2];
}

// Barlow Condensed Bold capitals, as a fraction of the font size.
const NARROW = 0.27;
const WIDE = 0.68;
const NORMAL = 0.5;

function widthOf(word: string): number {
  let width = 0;
  for (const letter of word.toUpperCase()) {
    if ("I1.,:;'!-|".includes(letter)) width += NARROW;
    else if (letter === 'M' || letter === 'W' || letter === '&') width += WIDE;
    else width += NORMAL;
  }
  return width;
}

/**
 * Largest size at which a title fits `maxLines` lines of `width`. Measured from
 * letter widths because `adjustsFontSizeToFit` does nothing on web and shrinks
 * unpredictably over several lines on iOS.
 */
export function fitTitle(
  title: string,
  width: number,
  maxLines: number,
  largest: number,
  smallest: number,
  /** How much smaller one line may be and still be preferred. */
  preferred = 0.66,
): number {
  const words = title.split(/\s+/).map(widthOf);
  // One line, somewhat smaller, beats a big title with a word left dangling.
  const whole = words.reduce((sum, word) => sum + word, 0.22 * (words.length - 1));
  const oneLine = Math.floor(width / whole);
  if (oneLine >= largest * preferred) return Math.min(largest, oneLine);
  for (let size = largest; size > smallest; size -= 1) {
    let lines = 1;
    let line = 0;
    let fits = true;
    for (const word of words) {
      if (word * size > width) fits = false;
      const joined = line === 0 ? word : line + 0.22 + word;
      if (joined * size <= width) line = joined;
      else {
        lines += 1;
        line = word;
      }
    }
    if (fits && lines <= maxLines) return size;
  }
  return smallest;
}

/** The same with a height to keep to: on one line, unless more make it clearly larger. */
export function fitTitleIn(
  title: string,
  { width, height, lines, leading }: { width: number; height: number; lines: number; leading: number },
  largest: number,
  smallest: number,
): number {
  const sizes = Array.from({ length: lines }, (_, more) =>
    fitTitle(title, width, more + 1, Math.min(largest, Math.floor(height / (more + 1) / leading)), smallest, more ? Infinity : undefined),
  );
  return sizes.reduce((best, size) => (size > best * 1.2 ? size : best));
}
