import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { dateOfDay, weekStart, type StreakWeek } from '@/core/rewards';
import { font } from '@/theme/fonts';

import { roughRing } from '../sketch/paths';
import { colors } from '../tokens';
import { monthName } from './words';

const SPOKEN: Record<StreakWeek['state'], string> = {
  ticked: 'something done',
  rest: 'a rest week, which counts',
  quiet: 'a quiet week',
  open: 'this week, still open',
};

/** Marks made by hand: no two weeks are ticked quite the same. */
const TICKS = [
  'M4 13Q8 15 10 21Q14 10 22 4',
  'M3 12Q7 16 9.6 20.6Q15 9 21.6 5',
  'M5 14Q8 16 11 21.4Q13 11 21 3.6',
] as const;

/**
 * The last weeks on a strip torn from a planner. A week with something in it
 * has a tick, a forgiven one a cup of tea, and an empty one is just empty.
 */
export const Rhythm = memo(function Rhythm({ weeks, cell }: { weeks: readonly StreakWeek[]; cell: number }) {
  const ticked = weeks.filter(({ state }) => state === 'ticked').length;
  let month = -1;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`The last ${weeks.length} weeks: something done in ${ticked} of them. ${SPOKEN[weeks[weeks.length - 1]?.state ?? 'open']}.`}
      style={styles.strip}>
      {weeks.map(({ week, state }, index) => {
        const date = dateOfDay(weekStart(week));
        const newMonth = date.month !== month;
        month = date.month;
        const now = index === weeks.length - 1;
        return (
          <View key={week} style={[styles.week, { width: cell, height: cell + 17 }, newMonth && index > 0 && styles.newMonth, now && styles.now]}>
            <Text style={styles.month} allowFontScaling={false} numberOfLines={1}>
              {newMonth ? monthName(date.month).slice(0, 3) : ''}
            </Text>
            <Svg width={cell - 3} height={cell - 3} viewBox="0 0 26 26">
              {state === 'ticked' ? (
                <Path d={TICKS[week % 3]} fill="none" stroke={colors.tickGreen} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
              ) : state === 'rest' ? (
                <>
                  <Path d="M5 12H18V18Q18 22 14 22H9Q5 22 5 18ZM18 13.6Q23 13 22 16.6Q21 19 18 18.6" fill="none" stroke="#8A5832" strokeWidth={1.7} strokeLinejoin="round" />
                  <Path d="M9 9Q7.6 7 9.4 4.6M14 9Q12.6 7 14.4 4.6" fill="none" stroke="#8A5832" strokeWidth={1.3} strokeLinecap="round" />
                </>
              ) : state === 'open' ? (
                <Path d={roughRing(26, 26, 3)} fill="none" stroke={colors.pencil} strokeWidth={1.4} strokeDasharray="3 3" />
              ) : null}
            </Svg>
          </View>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', alignSelf: 'flex-start', backgroundColor: colors.card, borderWidth: 1, borderColor: '#CFC8B6' },
  week: { alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 2, borderLeftWidth: 1, borderLeftColor: colors.rule },
  newMonth: { borderLeftColor: '#A9A08A' },
  now: { backgroundColor: '#FFF3A8' },
  month: { position: 'absolute', top: 1, left: 3, right: -14, fontFamily: font.mono.medium, fontSize: 9.5, lineHeight: 13, color: '#5E594F' },
});
