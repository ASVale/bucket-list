/**
 * Wrapped for the person holding the phone, and for the groups they are in:
 * which years can be opened, and the story of one of them. A person's own is
 * worked out from the lists kept on the device; a group's from the lists it
 * shares, on the device too.
 */
import { useEffect, useMemo, useState } from 'react';

import { ownTrackers } from '@/core/mine';
import type { CollectionId, Tracker } from '@/core/types';
import { deviceZone } from '@/core/rewards/calendar';
import { groupWrapped, wrapped, yearPeriod, yearsWithTicks, type GroupWrapped, type GroupWrappedInput, type Wrapped } from '@/core/wrapped';
import { seasonOf, yearsToOpen, type Season } from '@/core/wrapped/season';
import type { GroupProgress } from '@/services/backend';

import { useCan } from './entitlements';
import { groupDoneByYear, groupYearAt, groupYearsToOpen, joinedGroup, lookAt, type Asked, type GroupLook, type Shut } from './groupYears';
import { useCountsExamples, useRewards } from './rewards';
import { useSession } from './session';
import { fetchGroupProgress, useGroupMembers, useGroups } from './social';
import { useStore } from './store';

/**
 * The person's own progress, the same object until it changes.
 *
 * With "Count the example lists as mine" on, the examples are theirs for this
 * as for everything else in the app. The engine passes over any tick that says
 * where it came from, so an example that counts is handed to it as their own.
 */
export function useOwn(): Record<CollectionId, Tracker> {
  const trackers = useStore((state) => state.trackers);
  const examples = useCountsExamples();
  return useMemo(() => {
    const own = ownTrackers(trackers, examples);
    if (!examples) return own;
    return Object.fromEntries(
      Object.entries(own).map(([id, tracker]) => {
        if (!Object.values(tracker.entries).some((entry) => entry.from === 'example')) return [id, tracker];
        const entries = Object.fromEntries(
          Object.entries(tracker.entries).map(([itemId, entry]) => {
            if (entry.from !== 'example') return [itemId, entry];
            const { from: _wasAnExample, ...theirs } = entry;
            return [itemId, theirs];
          }),
        );
        return [id, { ...tracker, entries }];
      }),
    );
  }, [trackers, examples]);
}

export interface WrappedShelf {
  season: Season;
  /** The years that can be opened, newest first. Empty when there is none yet. */
  years: number[];
}

/** What there is to open today. `now` is for the dev pages and tests; screens leave it out. */
export function useWrappedShelf(now?: Date): WrappedShelf {
  const lists = useStore((state) => state.lists);
  const trackers = useOwn();
  const pastYears = useCan('year.book');
  // A screen left open over midnight is rare enough to wait for the next visit.
  const when = useMemo(() => now ?? new Date(), [now]);
  return useMemo(() => {
    const season = seasonOf(when, deviceZone);
    return { season, years: yearsToOpen(season, yearsWithTicks(Object.values(lists), trackers, deviceZone), pastYears) };
  }, [when, lists, trackers, pastYears]);
}

/** The story of one calendar year. */
export function useWrapped(year: number, now?: Date): Wrapped {
  const lists = useStore((state) => state.lists);
  const trackers = useOwn();
  const unlocks = useRewards((state) => state.unlocks);
  const when = useMemo(() => now ?? new Date(), [now]);
  return useMemo(
    () => wrapped({
      period: yearPeriod(year, when, deviceZone),
      collections: Object.values(lists),
      trackers,
      now: when,
      timeZone: deviceZone,
      unlocks,
    }),
    [year, when, lists, trackers, unlocks],
  );
}

/**
 * A group's lists with the one tick per thing its members keep between them,
 * if the person is in it. Nobody's own scores, notes or pictures are read: the
 * group does not hold them. Shared with the lists' own pages, so a list just
 * looked at is not asked for twice.
 */
function useGroupLook(groupId: string | undefined): GroupLook {
  const groups = useGroups();
  const group = joinedGroup(groups.data, groupId);
  const members = useGroupMembers(group ? groupId : undefined);
  // Asked for again when a list joins or leaves the group, or something on one is ticked.
  const wanted = group ? JSON.stringify(group.lists.map(({ listId, doneCount }) => [listId, doneCount])) : null;
  const [answers, setAnswers] = useState<{ groupId: string; wanted: string; progress: Asked<GroupProgress>[] } | null>(null);

  useEffect(() => {
    if (!groupId || wanted === null) return;
    let live = true;
    const lists = JSON.parse(wanted) as [CollectionId, number][];
    void Promise.all(
      lists.map(async ([listId]): Promise<Asked<GroupProgress>> => {
        const { data, error } = await fetchGroupProgress(groupId, listId);
        return { data, error };
      }),
    ).then((progress) => {
      if (live) setAnswers({ groupId, wanted, progress });
    });
    return () => {
      live = false;
    };
  }, [groupId, wanted]);

  const progress = answers && answers.groupId === groupId && answers.wanted === wanted ? answers.progress : null;
  return useMemo(
    () => lookAt(groupId, { data: groups.data, error: groups.error }, { data: members.data, error: members.error }, progress),
    [groupId, groups.data, groups.error, members.data, members.error, progress],
  );
}

export type GroupShelf =
  | { status: 'loading' }
  | { status: 'unavailable'; why: Shut }
  | WrappedShelf & {
      status: 'ready';
      /** Things ticked in each year. */
      done: Record<number, number>;
      kept: Pick<GroupWrappedInput, 'group' | 'members' | 'lists'>;
    };

/** What there is to open today of one group's. */
export function useGroupShelf(groupId: string | undefined, now?: Date): GroupShelf {
  const look = useGroupLook(groupId);
  const pastYears = useCan('year.book');
  const when = useMemo(() => now ?? new Date(), [now]);
  return useMemo<GroupShelf>(() => {
    if (look.status !== 'ready') return look;
    const season = seasonOf(when, deviceZone);
    const kept = { group: { id: look.group.id, name: look.group.name }, members: look.members, lists: look.progress };
    const done = groupDoneByYear(kept, when, deviceZone);
    return { status: 'ready', season, done, kept, years: groupYearsToOpen(season, done, pastYears) };
  }, [look, when, pastYears]);
}

export type GroupWrappedState =
  | { status: 'loading' }
  | { status: 'unavailable'; why: Shut }
  | { status: 'not-yet'; waiting?: Season['waiting'] }
  | { status: 'ready'; year: number; story: GroupWrapped };

/** The story of one group's calendar year: the one asked for, if it is theirs to open, or the newest. */
export function useGroupWrapped(groupId: string | undefined, asked: string | string[] | undefined, now?: Date): GroupWrappedState {
  const when = useMemo(() => now ?? new Date(), [now]);
  const shelf = useGroupShelf(groupId, when);
  const me = useSession((state) => state.session?.userId);
  return useMemo<GroupWrappedState>(() => {
    if (shelf.status !== 'ready') return shelf;
    const at = groupYearAt(asked, shelf.season, shelf.years);
    if (!('year' in at)) return { status: 'not-yet', waiting: at.waiting };
    const story = groupWrapped({ ...shelf.kept, period: yearPeriod(at.year, when, deviceZone), ...(me ? { me } : {}), now: when, timeZone: deviceZone });
    return { status: 'ready', year: at.year, story };
  }, [shelf, asked, when, me]);
}
