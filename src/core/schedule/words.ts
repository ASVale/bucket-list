import type { ClockTime } from '../types';

const NUMBERS = [
  'no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
];

const IRREGULAR: Record<string, string> = {
  person: 'people',
  child: 'children',
  man: 'men',
  woman: 'women',
  shelf: 'shelves',
  loaf: 'loaves',
  series: 'series',
};

/** The plural of a list's own noun: "country" → "countries". */
export function pluralOf(noun: string): string {
  // Only the last word changes: "swimming spot" → "swimming spots".
  const [, lead, word] = /^(.*?)(\S*)$/.exec(noun)!;
  const irregular = IRREGULAR[word.toLowerCase()];
  if (irregular) return lead + irregular;
  if (/[^aeiou]y$/i.test(word)) return `${lead}${word.slice(0, -1)}ies`;
  // Few words in -o take -es: "Munros", "lidos" and "pianos", but "potatoes".
  if (/(s|x|z|ch|sh|potato|tomato|hero|echo|veto|torpedo)$/i.test(word)) return `${lead}${word}es`;
  return `${lead}${word}s`;
}

/** "one film", "three films", "14 films" */
export function countOf(count: number, noun: string): string {
  return `${NUMBERS[count] ?? count} ${count === 1 ? noun : pluralOf(noun)}`;
}

export const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "14:30" → "2.30 pm", "09:00" → "9 am" */
export function spokenTime(time: ClockTime): string {
  const [hour, minute] = time.split(':').map(Number);
  const minutes = minute === 0 ? '' : `.${String(minute).padStart(2, '0')}`;
  return `${hour % 12 || 12}${minutes} ${hour < 12 ? 'am' : 'pm'}`;
}

/** Shorten a title so that a notification stays on a line or two. */
export function shorten(text: string, max = 60): string {
  const letters = [...text];
  return letters.length <= max ? text : `${letters.slice(0, max - 1).join('').trimEnd()}…`;
}
