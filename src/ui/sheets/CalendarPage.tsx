import { LiveText } from '@/ui/a11y/Live';
import { PLAIN } from '@/ui/a11y/textScale';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { dateIn, monthName, type CalendarDate } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { Sketch } from '../sketch/Sketch';
import { fitted, useWordSize } from '../sketch/useWordSize';
import { colors, minTouch, space } from '../tokens';
import { MONTHS } from './dateMaths';
import { dayFrom, dayOf, LATEST_YEARS_AHEAD, monthOf, monthWeeks, spokenDay, yearOf } from './futureDates';
import { Stepper } from './Stepper';

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MAX_SCALE = PLAIN;

export interface CalendarPageProps {
  value: CalendarDate | null;
  onChange: (on: CalendarDate) => void;
}

/**
 * A page of a wall calendar for choosing a day from today on. Any day this
 * month is one tap; tapping the month's name shows the whole year, so a date
 * years ahead is a handful.
 */
export function CalendarPage({ value, onChange }: CalendarPageProps) {
  // Frozen while the page is open, so days do not expire under a finger.
  const [today] = useState(() => dateIn(new Date()));
  const [shown, setShown] = useState(() => {
    const start = value && value > today ? value : today;
    return { year: yearOf(start), month: monthOf(start) };
  });
  // A quick answer chosen beside the page turns it to that month.
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value && value >= today) setShown({ year: yearOf(value), month: monthOf(value) });
  }
  const [wholeYear, setWholeYear] = useState(false);
  const { scale, large } = useWordSize();
  // Two figures and the air round them have a seventh of the page.
  const [across, setAcross] = useState(0);
  const figure = across > 0 ? fitted('30', 14, (across / 7) * 0.78, scale) : scale;
  const { year, month } = shown;
  const firstYear = yearOf(today);
  const lastYear = firstYear + LATEST_YEARS_AHEAD;
  const atStart = year === firstYear && (wholeYear || month === monthOf(today));
  const atEnd = year === lastYear && (wholeYear || month === 11);

  const step = (by: number) => {
    haptic.step();
    setShown((now) => {
      if (wholeYear) {
        const next = now.year + by;
        return { year: next, month: next === firstYear ? Math.max(now.month, monthOf(today)) : now.month };
      }
      const moved = dayFrom(now.year, now.month + by, 1);
      return { year: yearOf(moved), month: monthOf(moved) };
    });
  };

  const name = monthName(dayFrom(year, month, 1));
  return (
    <View style={styles.page}>
      <View style={styles.binding}>
        <Stepper
          label={wholeYear ? 'Year before' : 'Month before'}
          side="left"
          color={colors.card}
          disabled={atStart}
          onStep={() => step(-1)}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={wholeYear ? `${year}` : `${name} ${year}`}
          accessibilityHint={wholeYear ? 'Goes back to the days' : 'Shows every month, to jump further'}
          aria-expanded={wholeYear}
          onPress={() => {
            haptic.tap();
            setWholeYear((open) => !open);
          }}
          style={styles.name}>
          <LiveText
            arrives={false}
            says={wholeYear ? `${year}` : `${name} ${year}`}
            numberOfLines={large ? 2 : 1}
            maxFontSizeMultiplier={MAX_SCALE}
            style={styles.nameText}>
            {/* In big words the year always has its own line, so the page keeps its height. */}
            {wholeYear ? year : `${name.toUpperCase()}${large ? '\n' : ' '}${year}`}
          </LiveText>
          <View style={styles.nameLine} />
        </Pressable>
        <Stepper
          label={wholeYear ? 'Year after' : 'Month after'}
          side="right"
          color={colors.card}
          disabled={atEnd}
          onStep={() => step(1)}
        />
      </View>

      {wholeYear ? (
        <View style={styles.months}>
          {MONTHS.map((label, index) => {
            const gone = year === firstYear && index < monthOf(today);
            const on = index === month;
            return (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityLabel={`${monthName(dayFrom(year, index, 1))} ${year}`}
                aria-selected={on}
                aria-disabled={gone}
                disabled={gone}
                onPress={() => {
                  haptic.step();
                  setShown({ year, month: index });
                  setWholeYear(false);
                }}
                style={[styles.month, large && styles.tall]}>
                {on ? <Sketch mark="ring" color={colors.ink} seed={index + 1} style={styles.monthRing} /> : null}
                <Text
                  maxFontSizeMultiplier={MAX_SCALE}
                  style={[styles.day, on && styles.dayOn, gone && styles.dayGone]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View
          onLayout={(event) => setAcross(event.nativeEvent.layout.width)}
          style={[styles.weeks, large && styles.weeksLarge]}>
          <View style={styles.week} aria-hidden>
            {LETTERS.map((letter, index) => (
              <Text key={index} maxFontSizeMultiplier={MAX_SCALE} style={styles.letter}>
                {letter}
              </Text>
            ))}
          </View>
          {monthWeeks(year, month).map((week, row) => (
            <View key={row} style={styles.week}>
              {week.map((on, column) => {
                if (!on) return <View key={column} style={[styles.cell, large && styles.tall]} />;
                const gone = on < today;
                const chosen = on === value;
                return (
                  <Pressable
                    key={column}
                    accessibilityRole="button"
                    accessibilityLabel={`${spokenDay(on, today)}${on === today ? ', today' : ''}`}
                    aria-selected={chosen}
                    aria-disabled={gone}
                    disabled={gone}
                    hitSlop={1}
                    onPress={() => {
                      haptic.step();
                      onChange(on);
                    }}
                    style={({ pressed }) => [styles.cell, large && styles.tall, pressed && { backgroundColor: colors.paper }]}>
                    {chosen ? (
                      <Sketch mark="swipe" color={colors.highlighter} seed={dayOf(on)} style={styles.swipe} />
                    ) : null}
                    {chosen ? (
                      <Sketch
                        mark="ring"
                        color={colors.ink}
                        strokeWidth={1.8}
                        seed={dayOf(on)}
                        drawAfter={0}
                        style={styles.ring}
                      />
                    ) : null}
                    <Text
                      maxFontSizeMultiplier={figure}
                      style={[
                        styles.day,
                        column >= 5 && styles.weekend,
                        gone && styles.dayGone,
                        chosen && styles.dayOn,
                      ]}>
                      {dayOf(on)}
                    </Text>
                    {on === today ? <View style={styles.today} /> : null}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    alignSelf: 'stretch',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.rule,
    boxShadow: '1px 4px 10px rgba(60,48,24,0.16)',
  },
  binding: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.ink,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  name: { flex: 1, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
  nameText: { fontFamily: font.mono.bold, fontSize: 14, color: colors.card, textAlign: 'center' },
  nameLine: { width: 28, height: 1.5, marginTop: 3, backgroundColor: colors.highlighter },
  weeks: { paddingHorizontal: 6, paddingBottom: space.sm },
  weeksLarge: { paddingHorizontal: 0 },
  tall: { height: 58 },
  week: { flexDirection: 'row' },
  letter: {
    flex: 1,
    textAlign: 'center',
    paddingVertical: 6,
    fontFamily: font.inter.medium,
    fontSize: 11,
    color: colors.pencil,
  },
  cell: { flex: 1, height: 42, alignItems: 'center', justifyContent: 'center' },
  swipe: { left: 2, right: 2, top: 9, bottom: 9 },
  ring: { left: -1, right: -1, top: 2, bottom: 2 },
  day: { fontFamily: font.mono.medium, fontSize: 14, color: colors.ink },
  weekend: { color: colors.pencil },
  dayOn: { fontFamily: font.mono.bold, color: colors.ink },
  dayGone: { fontFamily: font.mono.regular, color: colors.faint, textDecorationLine: 'line-through' },
  today: {
    position: 'absolute',
    bottom: 6,
    width: 14,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.margin,
  },
  months: { flexDirection: 'row', flexWrap: 'wrap', padding: 6 },
  month: { width: '33.33%', height: 52, alignItems: 'center', justifyContent: 'center' },
  monthRing: { left: '18%', right: '18%', top: 6, bottom: 6 },
});
