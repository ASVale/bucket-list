// Development only: the ways into Wrapped (the card on Me and the one on the home desk) on any day, for a made-up person.
//   /dev/wrapped-entry                              a rich year, on 30 December 2026
//   /dev/wrapped-entry?on=2027-01-15                any day: December, January, mid-year
//   /dev/wrapped-entry?who=emptyYear&member=1       emptyYear, oneTick, thinYear, richYear or anotherPerson; with the earlier years
//   /dev/wrapped-entry?only=desk&bare=1             one card alone (me or desk); without the choices, for a photograph
import { Redirect, useLocalSearchParams } from 'expo-router';
import { lazy, Suspense } from 'react';

import type { EntryProofsProps } from '@/ui/wrapped/entry/dev/EntryProofs';

// Asked for only in a development build, so neither this page nor the made-up people are in what ships.
const EntryProofs = __DEV__ ? lazy(() => import('@/ui/wrapped/entry/dev/EntryProofs').then((page) => ({ default: page.EntryProofs }))) : null;

export default function WrappedEntryProofs() {
  const { on, who, member, only, bare } = useLocalSearchParams<{ [K in keyof EntryProofsProps]: string }>();
  return EntryProofs ? <Suspense fallback={null}><EntryProofs on={on} who={who} member={member} only={only} bare={bare} /></Suspense> : <Redirect href="/" />;
}
