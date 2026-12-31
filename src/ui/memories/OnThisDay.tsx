import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { AppState } from 'react-native';

import { dateIn, memoryOfTheDay, noteShown, type Memory } from '@/core';
import { myTrackers, useCountsExamples, useRewardsStore } from '@/state/rewards';
import { useStore } from '@/state/store';

import { fetchCard } from './fetchCard';
import type { MemoryCardProps } from './MemoryCard';
import { recall, remember } from './remembered';

/** Kept once fetched. Not `lazy`: that would leave a gap where the card goes. */
let Card: ComponentType<MemoryCardProps> | null = null;
/** The page is not kept waiting longer than this for its memory. */
export const PATIENCE_MS = 600;
/** After a change, once the ticking has settled. */
const LATER_MS = 700;

export interface MemoryToday {
  /** Whether there is a card is known, and what draws it is in. Draw the page now. */
  settled: boolean;
  memory: Memory | null;
  /** It turned up while the page was already there, so it makes room for itself. */
  opens: boolean;
  putAway: () => void;
}

/**
 * Something you ticked off around this day in an earlier year. Looked for before
 * the page is drawn, so that the card has its place from the first frame and
 * nothing moves down for it. Without a memory that is one read from storage; only
 * with one is there a card to fetch. If that is slow the page goes ahead, and the
 * card is there the next time the page is come back to. The example lists are
 * nobody's memories.
 */
export function useMemoryToday(): MemoryToday {
  const [settled, setSettled] = useState(false);
  const [{ memory, opens }, setCard] = useState<{ memory: Memory | null; opens: boolean }>(NONE);
  /** Found too late to be there from the start. */
  const late = useRef<Memory | null>(null);
  const examples = useCountsExamples();
  // Which ticks are the person's own is saved with the rewards.
  const listsIn = useStore((state) => state.hydrated);
  const rewardsIn = useRewardsStore((state) => state.hydrated);
  const ready = listsIn && rewardsIn;

  useEffect(() => {
    if (!ready) return;
    let live = true;
    let drawn = false;
    let timer: ReturnType<typeof setTimeout>;
    const draw = () => {
      drawn = true;
      setSettled(true);
    };
    const patience = setTimeout(draw, PATIENCE_MS);

    const look = async (first: boolean) => {
      const { trackers, lists } = useStore.getState();
      const today = dateIn(new Date());
      const { shown, dismissedOn } = await recall();
      if (!live) return;
      const found = dismissedOn === today ? null : memoryOfTheDay({ trackers: myTrackers(trackers), collections: lists }, today, shown);
      if (found) Card = (await fetchCard()) ?? Card;
      const card = Card ? found : null;
      if (!live) return;
      if (first && drawn) {
        late.current = card;
        return;
      }
      late.current = null;
      setCard((now) =>
        now.memory?.key === card?.key && now.memory?.note === card?.note
          ? now
          : { memory: card, opens: !first && now.memory?.key !== card?.key },
      );
      if (first) draw();
      if (card && !shown.some(({ on, key }) => on === today && key === card.key)) {
        void remember({ shown: noteShown(shown, today, card.key), dismissedOn });
      }
    };
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void look(false), LATER_MS);
    };

    void look(true);
    // Something ticked, unticked or written about, or the app opened on another day.
    const unsubscribe = useStore.subscribe((state, before) => {
      if (state.trackers !== before.trackers) soon();
    });
    const app = AppState.addEventListener('change', (state) => state === 'active' && soon());
    return () => {
      live = false;
      clearTimeout(timer);
      clearTimeout(patience);
      unsubscribe();
      app.remove();
    };
  }, [examples, ready]);

  useFocusEffect(
    useCallback(() => {
      if (!late.current) return;
      setCard({ memory: late.current, opens: false });
      late.current = null;
    }, []),
  );

  const putAway = useCallback(() => {
    setCard(NONE);
    void recall().then(({ shown }) => remember({ shown, dismissedOn: dateIn(new Date()) }));
  }, []);

  return { settled, memory, opens, putAway };
}
const NONE = { memory: null, opens: false };

/** Today's memory, a small card on Me. Nothing at all without one. */
export function OnThisDay({ today: { memory, opens, putAway }, width }: { today: MemoryToday; width: number }) {
  if (!memory || !Card) return null;
  return <Card key={memory.key} memory={memory} width={width} opens={opens} onPutAway={putAway} />;
}
