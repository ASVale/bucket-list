// A group's year, told a card at a time. Only for members who have joined.
//   /group/<id>/wrapped              the newest year that can be opened
//   /group/<id>/wrapped?year=2025    that year, if it is one the person can open
// Development only:
//   /group/x/wrapped?who=richGroup       a made-up group: emptyGroup, groupOfOne, oneDidItAll, thinGroup or richGroup
//   /group/x/wrapped?who=richGroup&at=3  opening at the fourth card
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { lazy, Suspense, useCallback } from 'react';
import { View } from 'react-native';

import { useGroupWrapped } from '@/state/wrapped';
import { useFontsReady } from '@/theme/loading';
import { groupPath } from '@/ui/social/paths';
import { GroupNotYet, GroupUnavailable } from '@/ui/wrapped/lap/GroupShut';
import { GroupStory } from '@/ui/wrapped/lap/GroupStory';
import { lapFonts } from '@/ui/wrapped/lap/tokens';

// Asked for only in a development build, so the made-up groups are not in what ships.
const Fixture = __DEV__ ? lazy(() => import('@/ui/wrapped/dev/GroupFixtureStory')) : null;

/** The wall, while the lettering loads and the lists are fetched. */
const Wall = ({ busy = false }: { busy?: boolean }) => (
  <View
    style={{ flex: 1, backgroundColor: '#1B302B' }}
    {...(busy ? { accessible: true, accessibilityRole: 'progressbar' as const, accessibilityLabel: 'Fetching the year' } : {})}
  />
);

export default function GroupWrappedRoute() {
  const { id, year, who, at } = useLocalSearchParams<{ id: string; year?: string | string[]; who?: string; at?: string }>();
  const router = useRouter();
  const ready = useFontsReady(lapFonts);
  // Back to where it was opened from; an address typed in has nowhere behind it.
  const leaveTo = useCallback((home: Href) => (router.canGoBack() ? router.back() : router.replace(home)), [router]);
  const toGroup = useCallback(() => leaveTo(groupPath(id)), [leaveTo, id]);
  const toFriends = useCallback(() => leaveTo('/friends' as Href), [leaveTo]);

  if (!ready) return <Wall />;
  if (Fixture && typeof who === 'string') {
    return (
      <Suspense fallback={<Wall />}>
        <Fixture who={who} start={Number(at) || 0} onLeave={toFriends} />
      </Suspense>
    );
  }
  return <Theirs id={id} asked={year} toGroup={toGroup} toFriends={toFriends} />;
}

function Theirs({ id, asked, toGroup, toFriends }: { id: string; asked: string | string[] | undefined; toGroup(): void; toFriends(): void }) {
  const state = useGroupWrapped(id, asked);
  switch (state.status) {
    case 'loading':
      return <Wall busy />;
    case 'unavailable':
      return <GroupUnavailable why={state.why} onLeave={toFriends} />;
    case 'not-yet':
      return <GroupNotYet waiting={state.waiting} onLeave={toGroup} />;
    case 'ready':
      return <GroupStory story={state.story} onLeave={toGroup} />;
  }
}
