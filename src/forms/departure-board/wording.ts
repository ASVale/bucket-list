import type { Collection } from '@/core';

import { capital, wordsFor } from '../words';
import { STATUS_CELLS } from './metrics';
import { toFlaps } from './text';

/** Everything the board says. A list that is not about travel is not told it has departures. */
export interface BoardWords {
  /** The two halves of the board. */
  todoSign: string;
  doneSign: string;
  /** After the number on the second sign: "34 landed". */
  landed: string;
  codes: { todo: string; done: string; both: string };
  /** On the flaps: capitals, and no more than nine of them on the right. */
  flaps: {
    someday: string; landed: string; boarding: string; again: string; been: string; askAgain: string;
    noMore: [string, string]; none: [string, string]; hold: string;
  };
  pickedSign: string;
  againSign: string;
  nothing: string;
  complete: string;
  /** Verb for marking one: "Land Japan". */
  land(title: string): string;
  hint(title: string, room: number): string;
  /** A list of stations has trains on its board, and every other one has planes. */
  trains: boolean;
}

/** A word for the status flaps, or something shorter that is just as true. */
const nine = (text: string, otherwise: string) => {
  const word = toFlaps(text);
  return word && word.length <= STATUS_CELLS ? word : otherwise;
};

export function boardWords(collection: Collection): BoardWords {
  const { home, done, Done, todo } = wordsFor(collection, 'departure-board');
  const trains = /\b(stations?|stops?|railways?|trains?|trams?|tube|metro)\b/i.test(`${collection.wording.noun} ${collection.title}`);
  const hint = (title: string, room: number) => {
    const asked = `${Done} ${title}? Hold its row, or tap here`;
    return asked.length <= room ? asked : home ? 'Hold a row to land it, or tap here' : `Hold a row once ${done}, or tap here`;
  };
  if (home) {
    return {
      todoSign: 'Departures', doneSign: 'Arrivals', landed: 'landed',
      codes: { todo: 'DEP', done: 'ARR', both: 'ALL' },
      flaps: {
        someday: 'SOMEDAY', landed: 'LANDED', boarding: 'BOARDING', again: 'RETURN', been: 'BEEN', askAgain: 'GO AGAIN?',
        noMore: ['NO MORE', 'DEPARTURES'], none: ['NO ARRIVALS', 'YET'], hold: 'LAND',
      },
      pickedSign: 'Now boarding', againSign: 'Return trip?',
      nothing: 'Nothing booked yet', complete: 'Every one landed',
      land: (title) => `Land ${title}`, hint, trains,
    };
  }
  const ticked = nine(done, 'DONE');
  return {
    todoSign: capital(todo), doneSign: Done, landed: done,
    codes: { todo: 'NEW', done: 'OLD', both: 'ALL' },
    flaps: {
      someday: nine(todo, 'WAITING'), landed: ticked, boarding: 'PICKED', again: 'AGAIN?', been: ticked, askAgain: 'ONCE MORE?',
      noMore: ['NONE LEFT', 'ALL OF THEM'], none: ['NONE SO FAR', ''], hold: 'DONE',
    },
    pickedSign: 'How about', againSign: 'Once more?',
    nothing: 'Nothing here yet', complete: `Every one ${done}`,
    land: (title) => `Mark ${title} as ${done}`, hint, trains,
  };
}
