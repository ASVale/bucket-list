import { useMemo } from 'react';

import type { ItemId } from '@/core';

import type { Board, BoardSlot } from '../engines/board';
import type { FormTabId } from '../shared/tabs';
import type { Lot } from './lay';
import type { BarWords } from './wording';

/**
 * Mats flipped while the to-do tab was on show. They stay where they were, face
 * up, until the other tab is looked at; so where that was has to be remembered.
 */
export type Fresh = ReadonlyMap<ItemId, { shortlisted: boolean; rank: number }>;

/** What is kept when a mat is flipped: those behind it in the queue move up one. */
export function flipped(fresh: Fresh, { id, item }: BoardSlot): Fresh {
  const rank = item.rank ?? 0;
  const next = new Map([...fresh].map(([other, was]) => [other, was.rank > rank ? { ...was, rank: was.rank - 1 } : was] as const));
  return next.set(id, { shortlisted: item.shortlisted === true, rank: rank - 0.5 });
}

const latest = ({ item }: BoardSlot) => item.visits?.at(-1)?.at ?? item.doneAt ?? '';

/**
 * The mats of one tab, in lots. To do: the shortlist in its own order, then the
 * rest of the set by area. Done: by area, the last been to first.
 */
export function lotsOf(board: Pick<Board, 'sections'>, tab: FormTabId, fresh: Fresh, words: Pick<BarWords, 'shortlist' | 'others'>): Lot[] {
  const areas = (belongs: (slot: BoardSlot) => boolean, others?: string): Lot[] => {
    const lots = board.sections.flatMap((section): Lot[] => {
      const slots = section.slots.filter(belongs);
      if (slots.length === 0) return [];
      if (tab === 'done') slots.sort((a, b) => (latest(a) < latest(b) ? 1 : latest(a) > latest(b) ? -1 : 0));
      const left = slots.filter(({ got }) => !got).length;
      return [{
        key: `area-${section.index}`,
        title: board.sections.length > 1 ? (section.title ?? 'Elsewhere') : section.title,
        hand: 'brass',
        tally: tab === 'done' ? `${section.got} of ${section.total}` : `${left} to go`,
        slots,
      }];
    });
    return lots.map((lot, at) => (at === 0 && others ? { ...lot, before: others } : lot));
  };
  if (tab === 'done') return areas(({ got }) => got);

  const meant = ({ id, got, item }: BoardSlot) => (got ? fresh.get(id)?.shortlisted === true : item.shortlisted === true);
  const other = ({ id, got, item }: BoardSlot) => (got ? fresh.get(id)?.shortlisted === false : !item.shortlisted);
  const all = board.sections.flatMap(({ slots }) => slots);
  // Only a ready-made set keeps a shortlist apart. Any other list is one lot, by area.
  if (!all.some(other)) return areas(meant);
  const place = ({ id, item }: BoardSlot) => fresh.get(id)?.rank ?? item.rank ?? 0;
  const short = all.filter(meant).sort((a, b) => place(a) - place(b));
  const left = short.filter(({ got }) => !got).length;
  return [
    { key: 'shortlist', title: words.shortlist, hand: 'chalk', tally: String(left), slots: short },
    ...areas(other, short.length > 0 ? words.others : undefined),
  ];
}

export function useLots(board: Board, tab: FormTabId, fresh: Fresh, words: BarWords): Lot[] {
  const { sections } = board;
  return useMemo(() => lotsOf({ sections }, tab, fresh, words), [fresh, sections, tab, words]);
}
