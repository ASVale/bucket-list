import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';
import { LiveText } from '@/ui/a11y/Live';

import { Sketch } from '../sketch/Sketch';
import { useWordSize } from '../sketch/useWordSize';
import { colors, minTouch, space } from '../tokens';
import { CalendarStub } from './CalendarStub';
import { Chip } from './Chip';
import { EARLIEST_YEAR, lastWeekend, MONTHS, sameDay, shiftDays, withDay } from './dateMaths';
import { Stepper } from './Stepper';

export interface DateControlProps {
  value: Date;
  onChange: (date: Date) => void;
}

/**
 * Picks the day something was done. Chips for the common answers, a leaf with
 * day arrows for near misses, a year stepper (hold to run) and a month row for
 * things done long ago. Nothing after now can be chosen.
 */
export function DateControl({ value, onChange }: DateControlProps) {
  // Frozen while the control is open, so the limits do not move mid-use.
  const [now] = useState(() => new Date());
  const { large } = useWordSize();
  const year = value.getFullYear();

  const pick = (date: Date) => {
    haptic.step();
    onChange(date);
  };

  const chips: [string, Date][] = [
    ['Today', now],
    ['Yesterday', shiftDays(now, -1, now)],
    ['Last weekend', lastWeekend(now)],
  ];
  const isToday = sameDay(value, now);

  return (
    <View>
      <View style={styles.chips}>
        {chips.map(([label, date]) => {
          const on = sameDay(value, date);
          return <Chip key={label} label={label} on={on} onPress={() => onChange(date)} />;
        })}
      </View>

      <View style={[styles.leafRow, large && styles.close]}>
        <Stepper label="Day before" side="left" onStep={() => pick(shiftDays(value, -1, now))} />
        <View accessible accessibilityLabel={`${value.getDate()} ${MONTHS[value.getMonth()]} ${year}`}>
          <CalendarStub date={value} size="large" />
        </View>
        <Stepper
          label="Day after"
          side="right"
          disabled={isToday}
          onStep={() => pick(shiftDays(value, 1, now))}
        />
      </View>

      <View style={[styles.yearRow, large && styles.close]}>
        <Stepper
          label="Year before"
          side="left"
          disabled={year <= EARLIEST_YEAR}
          onStep={() => pick(withDay(value, { year: year - 1 }, now))}
        />
        <LiveText maxFontSizeMultiplier={PLAIN} arrives={false} style={styles.year}>
          {year}
        </LiveText>
        <Stepper
          label="Year after"
          side="right"
          disabled={year >= now.getFullYear()}
          onStep={() => pick(withDay(value, { year: year + 1 }, now))}
        />
      </View>

      <View style={styles.months}>
        {MONTHS.map((month, index) => {
          const future = year === now.getFullYear() && index > now.getMonth();
          const on = index === value.getMonth();
          return (
            <Pressable
              key={month}
              accessibilityRole="button"
              accessibilityLabel={`${month} ${year}`}
              aria-selected={on}
              aria-disabled={future}
              disabled={future}
              onPress={() => pick(withDay(value, { month: index }, now))}
              style={[styles.month, large && styles.monthLarge]}>
              {on ? (
                <Sketch mark="ring" color={colors.ink} seed={index + 1} style={styles.monthRing} />
              ) : null}
              <Text maxFontSizeMultiplier={PLAIN}
                style={[
                  styles.monthText,
                  on && { fontFamily: font.mono.bold, color: colors.ink },
                  future && styles.monthFuture,
                ]}>
                {month}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xs, marginLeft: -space.sm },
  leafRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    marginTop: space.sm,
  },
  yearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    marginTop: space.md,
  },
  year: {
    fontFamily: font.mono.bold,
    fontSize: 20,
    color: colors.ink,
    width: 132,
    textAlign: 'center',
  },
  months: { flexDirection: 'row', flexWrap: 'wrap' },
  month: { width: '16.66%', height: minTouch, alignItems: 'center', justifyContent: 'center' },
  monthLarge: { width: '25%', height: 56 },
  close: { gap: 0 },
  monthRing: { left: 0, right: 0, top: 6, bottom: 6 },
  monthText: { fontFamily: font.mono.regular, fontSize: 13, color: colors.pencil },
  monthFuture: { color: colors.faint, textDecorationLine: 'line-through' },
});
