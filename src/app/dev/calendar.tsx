// Development only: the calendar on any day, for a made-up person.
//   /dev/calendar                              six years of it, on 31 December 2026
//   /dev/calendar?who=none                     none, one, six, years or lots (five thousand things)
//   /dev/calendar?on=2026-03-16&member=1       any day; with the earlier years' Wrapped open
//   /dev/calendar?page=2023-02                 beginning at a month, or at 2025-wrapped
import { Redirect, useLocalSearchParams } from 'expo-router';
import { lazy, Suspense } from 'react';

import type { CalendarProofsProps } from '@/ui/calendar/dev/CalendarProofs';

// Asked for only in a development build, so neither this page nor the made-up people are in what ships.
const CalendarProofs = __DEV__ ? lazy(() => import('@/ui/calendar/dev/CalendarProofs').then((page) => ({ default: page.CalendarProofs }))) : null;

export default function CalendarProofsRoute() {
  const { who, on, member, page } = useLocalSearchParams<{ [K in keyof CalendarProofsProps]: string }>();
  return CalendarProofs ? <Suspense fallback={null}><CalendarProofs who={who} on={on} member={member} page={page} /></Suspense> : <Redirect href="/" />;
}
