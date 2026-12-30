/** What doing a thing a second time is called, in a list's own word for done. */
import type { Wording } from '@/core';

/** Words for having been somewhere. Nobody says "visited it again" of a pub. */
const PLACES = new Set(['visited', 'been', 'been to', 'went', 'eaten at', 'drunk at', 'drunk in', 'stayed at', 'stayed in']);
/** Where "got" means having been to it. */
const GROUNDS = /\b(grounds?|stadiums?|stadia|stations?|places?|pubs?|bars?|cafes?|restaurants?)\b/i;

/** "Seen" is said of a list; "saw it again" is said of a day. */
const PAST: Record<string, string> = {
  begun: 'began', built: 'built', bought: 'bought', caught: 'caught', done: 'did', drawn: 'drew', driven: 'drove', drunk: 'drank',
  eaten: 'ate', flown: 'flew', found: 'found', given: 'gave', got: 'got', heard: 'heard', held: 'held', made: 'made', met: 'met',
  read: 'read', ridden: 'rode', run: 'ran', sailed: 'sailed', saw: 'saw', seen: 'saw', sung: 'sang', swam: 'swam', swum: 'swam',
  taken: 'took', taught: 'taught', won: 'won', worn: 'wore', written: 'wrote',
  // Of a present: the same idea, given another year.
  wrapped: 'gave',
};
/** These are not done to anything: "camped it again" is nonsense. */
const ALONE: Record<string, string> = {
  camped: 'camped', danced: 'danced', gone: 'went', slept: 'slept', stayed: 'stayed', travelled: 'travelled',
};

/** "Watched it again", "Went back", "Swam it again". A word it does not know gives "Did it again". */
export function againWords({ done, noun }: Pick<Wording, 'done' | 'noun'>): string {
  const word = done.trim().toLowerCase();
  if (PLACES.has(word) || (word === 'got' && GROUNDS.test(noun))) return 'Went back';
  const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  if (Object.hasOwn(ALONE, word)) return `${capital(ALONE[word]!)} again`;
  if (Object.hasOwn(PAST, word)) return `${capital(PAST[word]!)} it again`;
  return /^[a-z]{2,16}ed$/.test(word) ? `${capital(word)} it again` : 'Did it again';
}
