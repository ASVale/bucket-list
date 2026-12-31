import { createContext, use } from 'react';

import type { ItemView } from '@/core';

import { dayMonth, score, stamp } from '../shared/dates';
import type { Faces } from './draw/faces';
import type { Sleeved } from './draw/tape';
import { canWrite } from './draw/writing';
import { lookOf, type Look } from './look';
import type { TapeWords } from './wording';

/** What every piece in the cabinet needs to know. */
export interface Cabinet {
  faces: Faces | null;
  words: TapeWords;
  reduced: boolean;
  /** How tall a tape is on its side. */
  row: number;
}

export const CabinetContext = createContext<Cabinet | null>(null);

export function useCabinet(): Cabinet {
  const cabinet = use(CabinetContext);
  if (!cabinet) throw new Error('Outside the cabinet');
  return cabinet;
}

/** How one tape is drawn, wherever it is. */
export const useTape = (item: ItemView) => tapeOf(item, useCabinet());

export function tapeOf(item: ItemView, { faces, words }: Cabinet): { look: Look; written: Sleeved; writes: boolean } {
  const look = lookOf(item, words.shared);
  return {
    look,
    // Both pens have to have every letter, or the whole of it is typed instead.
    writes: !faces || canWrite(faces[look.hand], item.title),
    written: { key: item.id, title: item.title, look, date: stamp(item.doneAt), score: score(item.score) },
  };
}

export const dueLabel = (item: ItemView): string =>
  item.status !== 'todo' || !item.dueOn ? '' : item.due === 'today' ? 'today' : item.due === 'overdue' ? 'late!' : dayMonth(`${item.dueOn}T12:00:00`);
