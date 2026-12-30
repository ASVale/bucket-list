import type { Collection, ItemView } from '@/core';

import { dayMonthYear } from '../shared/dates';
import { wordsFor, type FormWords } from '../words';

/** Everything the cabinet says. The telly's own words only for a list about the telly. */
export interface TapeWords extends FormWords {
  shared: boolean;
  /** The note stuck under the tape that is in the machine. */
  snap: string;
  machine: string;
  dip: string;
  dipFrom(left: number, all: number): string;
  tick: string;
  again: string;
  lately: string;
  waiting: string;
  elsewhere: string;
}

export function tapeWords(collection: Collection): TapeWords {
  const words = wordsFor(collection, 'tape-shelf');
  return {
    ...words,
    shared: Boolean(collection.sharedWith),
    snap: `snap this tab when ${words.done}`,
    machine: 'IN THE MACHINE',
    dip: 'LUCKY DIP',
    dipFrom: (left, all) => (left > 0 ? 'PULL ONE FROM THE PILE' : all > 0 ? 'PULL ONE FROM THE SLEEVES' : 'ONCE THERE IS A PILE'),
    tick: words.home ? 'Seen it' : words.Done,
    again: 'Dip again',
    lately: 'LAST IN A SLEEVE',
    waiting: 'TOP OF THE PILE',
    elsewhere: 'THE REST OF THE BOX',
  };
}

/** "just the one", "1 and 2", "1 to 5". */
export const runOf = (many: number): string => (many <= 1 ? 'just the one' : many === 2 ? '1 and 2' : `1 to ${many}`);

export interface Fact {
  caption: string;
  value: string;
}

/** What is known about a thing, as it is written on its card. Nothing is made up for what is not. */
export function factsOf(item: ItemView, words: FormWords, length: string): Fact[] {
  const { year, seasons } = item.facts ?? {};
  const facts: Fact[] = [];
  if (item.subtitle) facts.push({ caption: 'Also', value: item.subtitle });
  if (typeof year === 'number') facts.push({ caption: words.home ? 'First shown' : 'Year', value: String(year) });
  if (words.home && typeof seasons === 'number') facts.push({ caption: 'Series', value: runOf(seasons) });
  if (item.group) facts.push({ caption: 'Filed under', value: item.group });
  if (item.dueOn && item.status === 'todo') facts.push({ caption: 'Wanted by', value: dayMonthYear(`${item.dueOn}T12:00:00`) });
  if (item.doneAt && item.status === 'done') {
    const times = (item.visits?.length ?? 0) + 1;
    const last = item.visits?.at(-1);
    facts.push({ caption: words.Done, value: dayMonthYear(item.doneAt) });
    if (last) facts.push({ caption: 'And again', value: `${times === 2 ? 'twice' : `${times} times`} in all, last ${dayMonthYear(last.at)}` });
  }
  if (facts.length < 2) facts.push({ caption: 'Tape', value: length });
  return facts;
}

/** The line under the title on the label. */
export function underOf(item: ItemView, words: FormWords): string {
  const seasons = words.home && typeof item.facts?.seasons === 'number' ? item.facts.seasons : 0;
  const run = seasons > 1 ? `series ${runOf(seasons)}` : seasons === 1 ? 'the one series' : '';
  return [item.group?.toLowerCase(), run].filter(Boolean).join(', ');
}

/** For a screen reader: what it is, and how things stand with it. */
export function said(item: ItemView, words: FormWords): string {
  const parts = [item.title];
  if (item.status === 'done') {
    parts.push(item.doneAt ? `${words.done} ${dayMonthYear(item.doneAt)}` : words.done);
    if (item.score !== undefined) parts.push(`scored ${item.score.toFixed(1)}`);
  } else {
    parts.push(words.todo);
    if (item.rank !== undefined) parts.push(`number ${item.rank}`);
  }
  if (item.picture) parts.push('has a picture');
  return parts.join(', ');
}
