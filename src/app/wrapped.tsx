// Wrapped: the year, told a card at a time (the lap of honour).
//   /wrapped              the newest year that can be opened
//   /wrapped?year=2025    that year, if it is one the person can open
// Development only:
//   /wrapped?who=richYear       a made-up person: emptyYear, oneTick, thinYear, richYear or anotherPerson
//   /wrapped?who=richYear&at=3  opening at the fourth card
import { useLocalSearchParams, useRouter } from 'expo-router';
import { lazy, Suspense, useCallback } from 'react';

import { yearAsked } from '@/core/wrapped/season';
import { useSession } from '@/state/session';
import { useWrapped, useWrappedShelf } from '@/state/wrapped';
import { useFontsReady } from '@/theme/loading';
import { BucketScreen } from '@/ui/brand/BucketLoad';
import { LapStory } from '@/ui/wrapped/lap/LapStory';
import { NotYet } from '@/ui/wrapped/lap/NotYet';
import { lapFonts } from '@/ui/wrapped/lap/tokens';

// Asked for only in a development build, so the made-up people are not in what ships.
const Fixture = __DEV__ ? lazy(() => import('@/ui/wrapped/dev/FixtureStory')) : null;

/** The wall, while the lettering loads: never a card in the wrong face. */
const Wall = () => <BucketScreen label="Opening your year" quiet dark backdrop="#1B302B" />;

export default function WrappedRoute() {
  const { year, who, at } = useLocalSearchParams<{ year?: string | string[]; who?: string; at?: string }>();
  const router = useRouter();
  const ready = useFontsReady(lapFonts);
  const leave = useCallback(() => {
    // Back to where it was opened from; an address typed in has nowhere behind it, so then to the Me tab.
    if (router.canGoBack()) router.back();
    else router.replace('/me');
  }, [router]);
  // The person's own first name, for the cover. It goes nowhere but onto their own screen.
  const name = useSession((state) => state.profile?.displayName.trim().split(/\s+/)[0]) || undefined;

  if (!ready) return <Wall />;
  if (Fixture && typeof who === 'string') {
    return (
      <Suspense fallback={<Wall />}>
        <Fixture who={who} name={name} start={Number(at) || 0} onLeave={leave} />
      </Suspense>
    );
  }
  return <Own asked={year} name={name} onLeave={leave} />;
}

function Own({ asked, name, onLeave }: { asked: string | string[] | undefined; name?: string; onLeave(): void }) {
  const shelf = useWrappedShelf();
  // The address decides nothing by itself: only a year this person can open is opened.
  const year = yearAsked(asked, shelf.years);
  if (year === null) return <NotYet waiting={shelf.season.waiting} onLeave={onLeave} />;
  return <Year year={year} name={name} onLeave={onLeave} />;
}

function Year({ year, name, onLeave }: { year: number; name?: string; onLeave(): void }) {
  const wrapped = useWrapped(year);
  return <LapStory wrapped={wrapped} name={name} onLeave={onLeave} />;
}
