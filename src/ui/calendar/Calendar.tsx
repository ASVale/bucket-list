import { useIsFocused, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { View } from 'react-native';

import { useOwnCalendar } from '@/state/calendar';
import { useStore } from '@/state/store';

import { useUpsell } from '../premium';
import { listPath } from '../shell/openOnList';
import { storyAddress } from '../wrapped/entry/entry';
import { useEntry } from '../wrapped/entry/useEntry';
import { boardsOf } from './boards';
import { CalendarView } from './CalendarView';
import { WALL } from './look';

/** `/me/calendar`: everything the person has done, day by day. */
export function Calendar() {
  const router = useRouter();
  const focused = useIsFocused();
  const hydrated = useStore((state) => state.hydrated);
  const { today, all } = useOwnCalendar();
  const entry = useEntry();
  const boards = useMemo(() => boardsOf(entry, today), [entry, today]);
  const { check, slip } = useUpsell();
  return (
    <View style={{ flex: 1, backgroundColor: WALL.paint }}>
      <StatusBar style="light" />
      {hydrated ? (
        <CalendarView
          today={today}
          all={all}
          boards={boards}
          focused={focused}
          // To Me, also when this page was opened by its address and what is under it is the desk.
          onLeave={() => router.dismissTo('/me')}
          // The item's page alone, with the calendar still under it: the way back is to the day it was opened from.
          onItem={({ collection, item }) => router.push(`${listPath(collection.id)}/item/${encodeURIComponent(item.id)}` as Href)}
          onWrapped={({ year, open }) => {
            // Going back is the year book's, and is asked for the way the year book asks.
            if (open || check('year.book', { title: `Go back to ${year}` })) router.push(storyAddress(year) as Href);
          }}
          onBook={(year) => {
            if (check('year.book')) router.push(`/me/book?year=${year}` as Href);
          }}
          onLists={() => router.navigate('/')}
        />
      ) : null}
      {slip}
    </View>
  );
}
