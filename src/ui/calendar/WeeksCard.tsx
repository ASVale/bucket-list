import { useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { daysOf } from '@/core/calendar';
import { addDays, monthName, weekStart } from '@/core/schedule/calendar';
import { haptic } from '@/forms/shared/haptics';
import { useOwnCalendar } from '@/state/calendar';
import { font } from '@/theme/fonts';
import { useFontsReady } from '@/theme/loading';

import { Markup } from './art/Markup';
import type { Box } from './layout';
import { PAGE } from './look';
import { OnSquare, printed } from './Squares';
import { ringsAcross } from './Wall';
import { WEEKS, WEEKS_ROW, weeksHeight } from './weeks';
import { monthYear, things } from './words';

const FACES = [font.dmSerif.regular, font.jost.medium, font.jost.semibold, font.jost.bold, font.caveat.bold] as const;
const EDGE = 6;

/** The last three weeks of the calendar, as they really are, and the way in to the rest. `now` is for the dev page and tests. */
export function WeeksCard({ width, k, now }: { width: number; k: number; now?: Date }) {
  const router = useRouter();
  useFontsReady(FACES);
  const { today, all } = useOwnCalendar(now);
  const days = useMemo(() => daysOf(all), [all]);
  const monday = weekStart(today);
  const squares = useMemo(() => Array.from({ length: WEEKS * 7 }, (_, i) => addDays(monday, i - (WEEKS - 1) * 7)), [monday]);
  const [week, tall, foot] = [WEEKS_ROW.names * k, WEEKS_ROW.square * k, WEEKS_ROW.foot * k];
  const w = (width - EDGE * 2) / 7;
  const boxOf = (index: number): Box => ({ x: EDGE + (index % 7) * w, y: week + Math.floor(index / 7) * tall, w, h: tall });
  const grid = week + WEEKS * tall;
  const count = squares.slice(-7).reduce((sum, day) => sum + (days.byDay.get(day)?.length ?? 0), 0);
  const said = count > 0 ? `${things(count)} this week` : 'Nothing yet this week';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open the calendar. ${monthYear(today)}. ${said}`}
      onPress={() => {
        haptic.tap();
        router.push('/me/calendar' as Href);
      }}
      style={({ pressed }) => [styles.card, { height: weeksHeight(k) - WEEKS_ROW.wire, transform: [{ translateY: pressed ? 2 : 0 }] }]}>
      <View style={[styles.title, { height: WEEKS_ROW.title * k }]}>
        <Text allowFontScaling={false} numberOfLines={1} style={[styles.month, { fontSize: 33 * k, lineHeight: 42 * k }]}>{monthName(today)}</Text>
        <Text allowFontScaling={false} style={[styles.year, { fontSize: 17 * k, lineHeight: 24 * k }]}>{today.slice(0, 4)}</Text>
      </View>
      <View style={{ height: grid }}>
        <Markup inside={printed({ squares, boxOf, width, week, edge: EDGE, wide: false, k, today })} width={width} height={grid} box={[width, grid]} />
        {squares.map((day, index) => {
          const there = days.byDay.get(day);
          if (!there) return null;
          const box = boxOf(index);
          return <View key={day} style={[styles.day, { left: box.x, top: box.y, width: box.w, height: box.h }]}><OnSquare there={there} w={box.w} h={box.h} k={k} wide={false} /></View>;
        })}
      </View>
      <View style={[styles.foot, { height: foot }]}>
        <Text allowFontScaling={false} style={[styles.said, { fontSize: 15 * k, lineHeight: 20 * k }]}>{said}</Text>
        <Text allowFontScaling={false} style={[styles.said, styles.open, { fontSize: 15 * k, lineHeight: 20 * k }]}>Open the calendar</Text>
      </View>
      <View pointerEvents="none" style={styles.wire}><Markup inside={ringsAcross(width, false)} width={width} height={24} box={[width, 24]} /></View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: WEEKS_ROW.wire, paddingTop: WEEKS_ROW.wire, backgroundColor: PAGE.paper, borderBottomWidth: 1, borderBottomColor: PAGE.edge, boxShadow: '0px 6px 14px rgba(44,54,30,0.3)' },
  title: { flexDirection: 'row', alignItems: 'baseline', gap: 9, paddingHorizontal: 12 },
  month: { flexShrink: 1, fontFamily: font.dmSerif.regular, letterSpacing: -0.6, color: PAGE.ink },
  year: { fontFamily: font.jost.bold, color: PAGE.red },
  day: { position: 'absolute' },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingHorizontal: 13 },
  said: { flexShrink: 1, fontFamily: font.inter.regular, color: PAGE.ink },
  open: { fontFamily: font.inter.semibold, textDecorationLine: 'underline' },
  wire: { position: 'absolute', left: 0, top: -9 },
});
