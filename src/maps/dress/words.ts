import type { Wording } from '@/core';

export function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "pub" → "pubs", "country" → "countries", "water" → "waters". */
export function plural(noun: string): string {
  if (/[^aeiou]y$/.test(noun)) return `${noun.slice(0, -1)}ies`;
  if (/(s|x|ch|sh)$/.test(noun)) return `${noun}es`;
  return `${noun}s`;
}

/** The list's own words, for dresses with none of their own. */
export function plainWords(wording: Wording) {
  return {
    done: capital(wording.done),
    todo: capital(wording.todo),
    progress: (done: number, total: number) => `${done} of ${total} ${wording.done}`,
  };
}
