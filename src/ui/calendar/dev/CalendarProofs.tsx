/** Development only: the calendar as it really is, for a made-up person on any day. */
import { useIsFocused, useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';

import { happeningsOf } from '@/core/calendar';
import { yearsWithTicks } from '@/core/wrapped';
import { seasonOf, yearsToOpen } from '@/core/wrapped/season';
import { doneByYear, entryOf } from '@/ui/wrapped/entry/entry';

import { boardsOf } from '../boards';
import { CalendarView } from '../CalendarView';
import { personOf, WHO, type Who } from './people';

const ZONE = 'Europe/London';

export interface CalendarProofsProps {
  /** none, one, six, years or lots (five thousand). */
  who?: string;
  /** The day to pretend it is: 2026-12-31. */
  on?: string;
  /** "1" for somebody whose membership has the earlier years. */
  member?: string;
  /** The page to begin at: 2023-02, or 2025-wrapped. */
  page?: string;
}

export function CalendarProofs({ who, on, member, page }: CalendarProofsProps) {
  const router = useRouter();
  const focused = useIsFocused();
  const today = /^\d{4}-\d{2}-\d{2}$/.test(on ?? '') ? on! : '2026-12-31';
  const about = WHO.find((one) => one === who) ?? ('years' satisfies Who);
  const { all, boards } = useMemo(() => {
    const now = new Date(`${today}T12:00:00Z`);
    const { collections, trackers } = personOf(about, today);
    const lists = Object.values(collections);
    const season = seasonOf(now, ZONE);
    const years = yearsToOpen(season, yearsWithTicks(lists, trackers, ZONE), member === '1');
    return {
      all: happeningsOf({ collections, trackers }, today, ZONE),
      boards: boardsOf(entryOf({ season, years }, doneByYear(lists, trackers, now, ZONE)), today),
    };
  }, [about, today, member]);
  return (
    <CalendarView
      key={`${about}${today}`}
      today={today} all={all} boards={boards} start={page} focused={focused}
      onLeave={() => (router.canGoBack() ? router.back() : router.replace('/me'))}
      onItem={({ collection, item }) => router.push(`/list/${collection.id}/item/${encodeURIComponent(item.id)}` as Href)}
      onWrapped={({ year }) => router.push(`/wrapped?year=${year}` as Href)}
      onBook={(year) => router.push(`/me/book?year=${year}` as Href)}
      onLists={() => router.push('/')}
    />
  );
}
