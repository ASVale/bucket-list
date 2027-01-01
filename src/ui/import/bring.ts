/**
 * Puts what was read onto a list, and says what that brought. Old ticks are the
 * person's own history, so they count towards levels and badges on the days they
 * happened, but they did not happen now: there is no ceremony for any of them,
 * nothing towards this week's three suggestions, and one summary at the end.
 */
import { pending, type RewardsState, type Unlock } from '@/core/rewards';
import type { Collection, Tracker } from '@/core';
import type { Arrival } from '@/core/import';
import { refreshRewards, useRewardsStore, withoutRewards } from '@/state/rewards';
import { useSaving } from '@/state/saving';
import { showNewList } from '@/state/social';
import { useStore, type NewList } from '@/state/store';
import type { OwnVisibility } from '@/ui/listsettings/words';

export interface Brought {
  listId: string;
  /** True when the list was made for it. */
  made: boolean;
  itemIds: string[];
  /** What it earned, in the order it would have been announced. */
  unlocks: Unlock[];
  before: Pick<RewardsState, 'points' | 'level'>;
  after: Pick<RewardsState, 'points' | 'level'>;
  /** Ids marked as announced here, to be un-marked if it is all taken back out. */
  hushed: string[];
  /** What was written in the log for it: the making of a list, and a suggestion that finished. */
  noted: string[];
  /** The list as it was before, when things on it were changed and not only added. */
  was?: { collection: Collection; tracker: Tracker };
}

const eventsNow = () => useRewardsStore.getState().log.events.map((event) => JSON.stringify(event));

/** A new list, with who is to see it, or one that is there. */
export type Onto = { list: NewList; sees: OwnVisibility } | { listId: string };

/** Rows of a spreadsheet. */
export const bring = (onto: Onto, arrivals: readonly Arrival[]): Brought | null =>
  bringWith(onto, (listId) => useStore.getState().addMany(listId, arrivals));

/** `put` changes the list, and says which things it added. */
export function bringWith(onto: Onto, put: (listId: string) => string[]): Brought | null {
  const before = refreshRewards();
  const { announced } = useRewardsStore.getState();
  const events = new Set(eventsNow());
  let listId: string | null = null;
  let itemIds: string[] = [];
  useSaving.setState({ over: null });
  withoutRewards(() => {
    listId = 'list' in onto ? useStore.getState().createList({ ...onto.list, visibility: onto.sees === 'private' ? 'private' : 'groups' }) : onto.listId;
    if (listId) itemIds = put(listId);
    // Turned away for its size, and a slip says so: no empty list is left behind for it.
    if (listId && useSaving.getState().over) {
      if ('list' in onto) useStore.getState().deleteList(listId);
      listId = null;
    }
  });
  const id = listId as string | null;
  if (id && 'list' in onto) {
    // Making a list is something they did just now.
    useRewardsStore.getState().record({ type: 'created-list', at: Date.now(), collectionId: id });
    void showNewList(id, onto.sees);
  }
  const after = refreshRewards();
  const had = new Set(before.unlocks.map((unlock) => unlock.id));
  const hushed = after.unlocks.flatMap((unlock) => (had.has(unlock.id) ? [] : [unlock.id]));
  // `withoutRewards` hushes everything earned so far, including what was still
  // waiting for its ceremony. Only what this brought is to be passed over.
  useRewardsStore.setState({ announced: [...new Set([...announced, ...hushed])] });
  if (!id) return null;
  return {
    listId: id, made: 'list' in onto, itemIds, hushed,
    noted: eventsNow().filter((event) => !events.has(event)),
    unlocks: pending(after, new Set([...had, ...announced])),
    before: { points: before.points, level: before.level },
    after: { points: after.points, level: after.level },
  };
}

/** Undo it: the things go, and so does whatever only they had earned. */
export function takeBack({ listId, made, itemIds, hushed, noted, was }: Brought): void {
  const { announced, log } = useRewardsStore.getState();
  // Or it would still be earned, and have a ceremony for a list that is gone.
  useRewardsStore.setState({ log: { ...log, events: log.events.filter((event) => !noted.includes(JSON.stringify(event))) } });
  withoutRewards(() => {
    if (made) useStore.getState().deleteList(listId);
    else if (was) useStore.getState().putBack(was.collection, was.tracker);
    else useStore.getState().removeMany(listId, itemIds);
  });
  const gone = new Set(hushed);
  // Earned again one day, it has its ceremony then.
  useRewardsStore.setState({ announced: announced.filter((id) => !gone.has(id)) });
  refreshRewards();
}
