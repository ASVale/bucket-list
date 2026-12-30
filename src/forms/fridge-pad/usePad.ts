import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { ItemId, ItemView } from '@/core';

import type { ListFormProps } from '../contract';
import { hash } from './hand';
import type { StrikeLook } from './Ink';
import { isOn, joinOrder, orderOf, writePage, type Page, type PageInput, type Pen } from './page';

/** How long strikes stay where they are after the last one, before being tidied away. */
const SETTLE_MS = 2400;

const NONE: ReadonlySet<never> = new Set();

interface Held {
  items: ItemView[];
  /** Struck since the page was last tidied; on the page of struck things, put back since. */
  fresh: ReadonlySet<ItemId>;
  order: ItemId[] | null;
}

/**
 * The behaviour of one sheet. A strike is recorded when its line has been
 * drawn; the struck things then stay put until the hand has been away for a
 * moment, so nothing ever moves under a thumb that is working down the list.
 */
export function usePad(props: ListFormProps, tab: PageInput['tab'], pen: Pen, isScrolling: () => boolean) {
  const { collection, items, actions, checklist } = props;
  const [state, setState] = useState<Held>({ items, fresh: NONE, order: null });
  const rounds = checklist?.rounds;

  const base = useMemo<Omit<PageInput, 'items' | 'fresh' | 'held'>>(
    () => ({
      collection,
      tab,
      pen,
      missed: new Set(rounds?.notTickedIds),
      usual: new Set(rounds?.carriedOver),
    }),
    [collection, tab, pen, rounds?.notTickedIds, rounds?.carriedOver],
  );

  let now = state;
  if (state.items !== items) {
    const off = new Set(state.items.filter((item) => !isOn(tab, item)).map((item) => item.id));
    const fresh = new Set<ItemId>();
    for (const item of items) {
      if (!isOn(tab, item) && (!off.has(item.id) || state.fresh.has(item.id))) fresh.add(item.id);
    }
    let order: ItemId[] | null = null;
    if (fresh.size > 0) {
      const before =
        state.order ?? orderOf(writePage({ ...base, items: state.items, fresh: state.fresh, held: null }));
      const theirs = items.flatMap((item) => (isOn(tab, item) ? [item.id] : []));
      order = joinOrder(before, tab === 'done' ? theirs.reverse() : theirs);
    }
    now = { items, fresh, order };
    setState(now);
  }

  const page = useMemo<Page>(
    () => writePage({ ...base, items: now.items, fresh: now.fresh, held: now.order }),
    [base, now.items, now.fresh, now.order],
  );
  /** The page as it will be once tidied. */
  const tidied = useCallback(
    () => writePage({ ...base, items: now.items, fresh: NONE, held: null }),
    [base, now.items],
  );

  const [tidyings, setTidyings] = useState(0);
  useEffect(() => {
    if (now.fresh.size === 0) return;
    let timer: ReturnType<typeof setTimeout>;
    const tidy = () => {
      if (isScrolling()) timer = setTimeout(tidy, 500);
      else setTidyings((count) => count + 1);
    };
    timer = setTimeout(tidy, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [now.fresh, isScrolling]);
  const tidy = useCallback(() => setState((current) => ({ ...current, fresh: NONE, order: null })), []);

  // ---- strikes on their way to being recorded ----

  const waiting = useRef(new Map<ItemId, { timer: ReturnType<typeof setTimeout>; run: () => void }>());
  const later = useCallback((id: ItemId, after: number, act: () => void) => {
    const queue = waiting.current;
    const known = queue.get(id);
    if (known) clearTimeout(known.timer);
    const run = () => {
      queue.delete(id);
      act();
    };
    queue.set(id, { timer: setTimeout(run, after), run });
  }, []);
  /** Record everything now: the sheet is about to go. */
  const flush = useCallback(() => {
    for (const { timer, run } of [...waiting.current.values()]) {
      clearTimeout(timer);
      run();
    }
  }, []);
  useEffect(() => flush, [flush]);

  const [looks, setLooks] = useState<Record<ItemId, StrikeLook>>({});
  /** Each line is its own: drawn from the item and the moment it was struck. */
  const lookOf = useCallback(
    (item: ItemView): StrikeLook => {
      const known = looks[item.id];
      if (known) return known;
      const seed = hash(`${item.id}${item.doneAt ?? rounds?.completed ?? 0}`);
      return { seed, way: seed % 5 === 0 ? -1 : 1, lean: ((seed % 31) - 15) / 14 };
    },
    [looks, rounds?.completed],
  );
  const strokes = useRef(1);
  const strike = useCallback(
    (id: ItemId, look: StrikeLook, after: number) => {
      setLooks((current) => ({ ...current, [id]: look }));
      later(id, after, () => actions.tick(id));
    },
    [actions, later],
  );
  const unstrike = useCallback(
    (id: ItemId, after: number) => {
      later(id, after, () => {
        actions.untick(id);
        // Struck again, it will be a different line.
        strokes.current += 1;
        const seed = hash(`${id}:${strokes.current}`);
        setLooks((current) => ({ ...current, [id]: { seed, way: 1, lean: 0 } }));
      });
    },
    [actions, later],
  );

  return { page, tidied, tidy, tidyings, settling: now.fresh.size > 0, lookOf, strike, unstrike, flush };
}
