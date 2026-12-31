/**
 * What the ticket on a group's page says. The states are those of a person's
 * own (`entryOf`), so the two open on the same days; the words are a group's.
 * Pure, and null when there is nothing worth saying: a group with no year to
 * open and nothing ticked in this one gets no ticket.
 */
import { count } from '../../rewards/words';
import { entryOf, type EarlierYear, type EntryState } from './entry';

export interface GroupEntry {
  state: EntryState;
  year: number;
  heading: string;
  line: string;
  /** Whether the ticket opens anything. */
  opens: boolean;
  /** The year being lived, said quietly under one that is over. */
  ahead?: string;
  earlier: EarlierYear[];
  /** All of it in one breath. */
  spoken: string;
}

export function groupEntryOf(shelf: Parameters<typeof entryOf>[0], done: Readonly<Record<number, number>>): GroupEntry | null {
  const { state, year, done: things, earlier, ahead } = entryOf(shelf, done);
  if (state === 'waiting' && things === 0 && earlier.length === 0) return null;
  const said = things > 0 ? `${count(things, 'thing')} ticked off. ` : '';
  const left = shelf.season.waiting?.daysLeft ?? 365;
  const wait = left > 30 ? 'on 1 December' : left <= 1 ? 'tomorrow' : `in ${left} days`;
  const heading = state === 'so-far' ? `${year} so far` : state === 'waiting' ? `${year}, when it opens` : `${year}, all told`;
  const line =
    state === 'so-far'
      ? things > 0
        ? `${said}Anything ticked before the year is out goes in too.`
        : 'Nothing in it yet. Anything ticked before the year is out goes in.'
      : state === 'waiting'
        ? `${said}The story of it opens ${wait}.`
        : `${said}${state === 'settled' ? 'The year is over, so this is how it stays.' : 'It is here whenever you want it again.'}`;
  const opens = state !== 'waiting';
  return { state, year, heading, line, opens, ...(ahead ? { ahead } : {}), earlier, spoken: `${heading}. ${line}${opens ? ' Open it' : ''}` };
}
