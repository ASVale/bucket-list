import { useRouter } from 'expo-router';
import { lazy, Suspense } from 'react';
import { StyleSheet, Text, useWindowDimensions } from 'react-native';

import { useRewards } from '@/state/rewards';
import { font } from '@/theme/fonts';

import { grown, PAINTED } from '../a11y/textScale';
import { BucketLoad } from '../brand/BucketLoad';
import { weeksHeight } from '../calendar/weeks';
import { rhythmLine } from '../rewards/words';
import { colors, space } from '../tokens';
import { Part } from './look';

// The things on it are drawn, and that is a lot of drawing to be carrying for somebody who has not got one yet.
const Weeks = lazy(() => import('../calendar/WeeksCard').then((card) => ({ default: card.WeeksCard })));

/** The run counts any tick, errands and all, so it says what of: the calendar over it may well have nothing on it this week. */
function runLine(streak: Parameters<typeof rhythmLine>[0]): string {
  const line = rhythmLine(streak);
  return streak.current > 1 ? `Something ticked off ${line[0]!.toLowerCase()}${line.slice(1)}` : line;
}

/** The calendar on Me: these three weeks of it, with the run of weeks said underneath, and the way to everything in pictures. */
export function YourCalendar({ width, now }: { width: number; now?: Date }) {
  const router = useRouter();
  const streak = useRewards((state) => state.streak);
  const k = grown(useWindowDimensions().fontScale, PAINTED);
  return (
    <Part
      title="What you’ve done"
      more={{ label: 'Memories', spoken: 'Look back through your memories', onPress: () => router.push('/memories') }}>
      <Suspense fallback={<BucketLoad label="Opening your calendar" quiet height={weeksHeight(k)} />}><Weeks width={width} k={k} now={now} /></Suspense>
      <Text style={styles.line}>{runLine(streak)}</Text>
    </Part>
  );
}

const styles = StyleSheet.create({
  line: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink, marginTop: space.lg },
});
