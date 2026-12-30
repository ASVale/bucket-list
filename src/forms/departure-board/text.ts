import type { ItemView } from '@/core';

/** Every character a flap can show, in the order the drum turns. */
export const CHARSET = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:?-.&/'%";

/** Letters that Unicode decomposition leaves alone. */
const SPECIAL: Record<string, string> = {
  Ø: 'O',
  Đ: 'D',
  Ð: 'D',
  Ł: 'L',
  Æ: 'AE',
  Œ: 'OE',
  Þ: 'TH',
  ẞ: 'SS',
  ß: 'SS',
  İ: 'I',
  ı: 'I',
  '’': "'",
  '‘': "'",
  '–': '-',
  '—': '-',
  ',': '',
};

/** Upper-case, without accents, and only characters the flaps carry. */
export function toFlaps(text: string): string {
  const plain = Array.from(text.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
    .map((char) => SPECIAL[char] ?? char)
    .join('')
    .toUpperCase();
  return Array.from(plain)
    .map((char) => (CHARSET.includes(char) ? char : ' '))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Cut to the number of cells; a full stop marks a word that was cut short. */
export function fit(text: string, cells: number): string {
  if (text.length <= cells) return text;
  if (text[cells] === ' ') return text.slice(0, cells);
  const cut = text.slice(0, cells - 1);
  return cut.endsWith(' ') ? cut.trimEnd() : `${cut}.`;
}

/** What the name flaps spell: the board name if there is one, else the title. */
export function boardName(item: ItemView, cells: number): string {
  const fact = item.facts?.board;
  const text = toFlaps(typeof fact === 'string' && fact.trim() ? fact : item.title);
  return fit(text, cells);
}

export function padRight(text: string, cells: number): string {
  return text.slice(0, cells).padEnd(cells, ' ');
}

export function centre(text: string, cells: number): string {
  const cut = text.slice(0, cells);
  return cut.padStart(cut.length + Math.floor((cells - cut.length) / 2), ' ').padEnd(cells, ' ');
}

/** A long region name shortened the way airports do: "N AMERICA". */
export function regionName(group: string, cells: number): string {
  const text = toFlaps(group);
  if (text.length <= cells) return text;
  return fit(
    text.replace(/^(NORTH|SOUTH|EAST|WEST|CENTRAL)\b/, (word) => word[0]),
    cells,
  );
}
