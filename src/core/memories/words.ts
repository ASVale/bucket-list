import type { Collection } from '../types';
import type { Memory } from './find';

const NUMBERS = ['', '', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/** "A year ago today", "Two years ago this week", "This month last year". */
export function whenWords({ closeness, years }: Pick<Memory, 'closeness' | 'years'>): string {
  if (closeness === 'month' && years === 1) return 'This month last year';
  const ago = years === 1 ? 'A year ago' : `${NUMBERS[years] ?? years} years ago`;
  return `${ago} ${closeness === 'day' ? 'today' : closeness === 'week' ? 'this week' : 'this month'}`;
}

/** Past participles whose simple past is something else, or needs a small word. */
const PAST: Record<string, string> = {
  swum: 'swam in',
  seen: 'saw',
  eaten: 'ate',
  'eaten at': 'ate at',
  drunk: 'drank',
  done: 'did',
  given: 'gave',
  written: 'wrote',
  ridden: 'rode',
  driven: 'drove',
  flown: 'flew to',
  run: 'ran',
  sung: 'sang',
  taken: 'took',
  grown: 'grew',
  been: 'went to',
  'been to': 'went to',
  beaten: 'beat',
  known: 'knew',
  read: 'read',
  heard: 'heard',
  made: 'made',
  built: 'built',
  bought: 'bought',
  found: 'found',
  met: 'met',
  climbed: 'climbed',
};

/** Words that end in -ed or are listed above can follow "you"; "got" and "in the bag" cannot. */
function pastOf(done: string): string | null {
  const word = done.trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(PAST, word)) return PAST[word];
  return /^[a-z]{2,}ed( [a-z]+)?$/.test(word) && word !== 'need' ? word : null;
}

export interface MemoryWords {
  /** "A year ago this week" */
  when: string;
  /** "you visited", or null when the list's own word does not fit after "you". */
  verb: string | null;
  /** "The Anchor" */
  title: string;
  /** The whole sentence, for reading aloud. */
  sentence: string;
}

/**
 * Said with the list's own word where that makes a sentence ("you swam in Loch
 * Lomond"), and plainly where it does not ("Brentford: got").
 */
export function memoryWords(memory: Memory, collection: Pick<Collection, 'wording'>): MemoryWords {
  const when = whenWords(memory);
  const past = pastOf(collection.wording.done);
  const { title } = memory;
  return {
    when,
    verb: past ? `you ${past}` : null,
    title,
    sentence: past ? `${when} you ${past} ${title}` : `${when}: ${title}, ${collection.wording.done}`,
  };
}
