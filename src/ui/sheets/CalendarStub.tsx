import { StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';

import { Sketch } from '../sketch/Sketch';
import { colors } from '../tokens';
import { MONTHS, WEEKDAYS } from './dateMaths';

/** The margin red, deep enough for small print. */
export const LATE = '#C2343A';

interface CalendarStubProps {
  date: Date;
  size?: 'small' | 'large';
  /** 'late' prints the binding in red; 'today' runs a highlighter over the day. */
  tone?: 'plain' | 'late' | 'today';
}

/** A leaf from a tear-off calendar. */
export function CalendarStub({ date, size = 'small', tone = 'plain' }: CalendarStubProps) {
  const large = size === 'large';
  return (
    <View style={[styles.leaf, { width: large ? 132 : 92 }]}>
      <View style={[styles.binding, { height: large ? 28 : 22 }, tone === 'late' && styles.late]}>
        <View style={styles.hole} />
        <Text style={[styles.month, { fontSize: large ? 13 : 11 }]}>
          {MONTHS[date.getMonth()].toUpperCase()} {date.getFullYear()}
        </Text>
        <View style={styles.hole} />
      </View>
      {tone === 'today' ? (
        <Sketch mark="swipe" color={colors.highlighter} seed={4} style={styles.swipe} />
      ) : null}
      <Text style={[styles.day, large ? styles.dayLarge : styles.daySmall]}>{date.getDate()}</Text>
      <Text style={styles.weekday}>{WEEKDAYS[date.getDay()]}</Text>
      <View style={styles.leafUnder} />
    </View>
  );
}

const styles = StyleSheet.create({
  leaf: {
    backgroundColor: colors.paper,
    borderRadius: 4,
    alignItems: 'center',
    paddingBottom: 10,
    boxShadow: '1px 4px 8px rgba(60,48,24,0.22)',
  },
  binding: {
    alignSelf: 'stretch',
    backgroundColor: colors.ink,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 7,
  },
  late: { backgroundColor: LATE },
  swipe: { left: 12, right: 12, top: 32, bottom: 32 },
  hole: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.card },
  month: { fontFamily: font.mono.bold, color: colors.card },
  day: { fontFamily: font.mono.bold, color: colors.ink, letterSpacing: -2 },
  daySmall: { fontSize: 40, lineHeight: 48 },
  dayLarge: { fontSize: 60, lineHeight: 70 },
  weekday: { fontFamily: font.inter.medium, fontSize: 11, color: colors.pencil },
  leafUnder: {
    position: 'absolute',
    left: 3,
    right: 3,
    bottom: -3,
    height: 3,
    backgroundColor: colors.rule,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
});
