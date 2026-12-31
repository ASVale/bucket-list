import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Animated, { FadeIn, interpolate, useAnimatedStyle, useReducedMotion, type SharedValue } from 'react-native-reanimated';

import { heapsOf, onDay as thingsOn, type DayKey, type Days, type Happening } from '@/core/calendar';
import { monthName } from '@/core/schedule/calendar';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { grown, PLAIN } from '@/ui/a11y/textScale';
import { opens, useModal } from '@/ui/a11y/useModal';

import { useLarger } from '../shell/larger';
import { Drawing } from './art/Drawing';
import { lyingOn, spreadOver, type Box, type Lying } from './layout';
import { LEAF, PAGE, PRESSED } from './look';
import { Arrow } from './Marks';
import { useOpening } from './useOpening';
import { dayName, dayNumber, things, thingSpoken, weekdayName, yearOf } from './words';

/** Where the focus goes back to, in a browser. */
export const thingId = (key: string) => `calendar-thing-${key}`;

const HEAD = 122;
/** The rest of a long day is drawn once it is open, or scrolled to. */
const AT_FIRST = 24;

/**
 * One square of the calendar, grown until it is the page: everything done that
 * day spread out, to be told apart and pressed. It comes out of its own square
 * and goes back into it.
 */
export function DayZoom({ day, days, from, page, open, active, alone, picked, before, after, onPick, onDay, onBack, onGone }: {
  day: DayKey;
  days: Days;
  /** The square, on the page. */
  from: Box;
  /** The page, on the wall. */
  page: Box;
  open: boolean;
  /** Nothing is over it, so it has the keyboard and the screen reader. */
  active: boolean;
  /** There is nothing else to go to while it is open: no leaf hanging beside it. */
  alone: boolean;
  /** Its leaf is hanging beside the page. */
  picked?: string;
  before: DayKey | null;
  after: DayKey | null;
  onPick: (one: Happening, at: Box, event: GestureResponderEvent) => void;
  onDay: (day: DayKey) => void;
  onBack: () => void;
  onGone: () => void;
}) {
  const at = useOpening(open, onGone);
  const modal = useModal(onBack, { open: open && active, alone });
  const panel = useAnimatedStyle(() => {
    const p = at.get();
    return {
      transform: [
        { translateX: interpolate(p, [0, 1], [from.x, 0]) },
        { translateY: interpolate(p, [0, 1], [from.y, 0]) },
        { scaleX: interpolate(p, [0, 1], [from.w / page.w, 1]) },
        { scaleY: interpolate(p, [0, 1], [from.h / page.h, 1]) },
      ],
    };
  });
  const late = useAnimatedStyle(() => ({ opacity: interpolate(at.get(), [0.92, 1], [0, 1], 'clamp') }));
  const there = thingsOn(days, day);
  const dated = day !== 'undated';
  const under = `${dated ? `${monthName(day)} ${yearOf(day)}, ` : ''}${things(there.length)}`;
  // On one line beside the number, whatever the text size.
  const underSize = Math.min(15 * grown(useLarger().k, 1.35), (page.w - 104) / (under.length * 0.53));
  return (
    <View
      {...modal}
      aria-label={`${dayName(day)}, ${things(there.length)}`}
      pointerEvents={open ? 'auto' : 'none'}
      style={[styles.over, { left: page.x, top: page.y, width: page.w, height: page.h }]}>
      <Animated.View style={[styles.panel, panel]} />
      <Animated.View style={[styles.head, late]}>
        <View style={styles.ways}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={dated ? `Back to ${monthName(day)}` : 'Back to the calendar'}
            onPress={() => {
              haptic.tap();
              onBack();
            }}
            style={({ pressed }) => [styles.back, { opacity: pressed ? 0.5 : 1 }]}>
            <Arrow way="left" size={20} />
            <Text maxFontSizeMultiplier={1.35} style={styles.backText}>{dated ? monthName(day) : 'Calendar'}</Text>
          </Pressable>
          {dated ? (
            <View style={styles.nearest}>
              <Way way="left" to={before} onDay={onDay} />
              <Way way="right" to={after} onDay={onDay} />
            </View>
          ) : null}
        </View>
        <View style={styles.name} accessible accessibilityRole="header">
          <Text allowFontScaling={false} style={styles.numeral}>{dated ? dayNumber(day) : '?'}</Text>
          <View style={styles.words}>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.35} style={styles.weekday}>{dated ? weekdayName(day) : 'No date known'}</Text>
            <Text numberOfLines={1} allowFontScaling={false} style={[styles.month, { fontSize: underSize }]}>{under}</Text>
          </View>
        </View>
      </Animated.View>
      <Spreading key={day} there={there} from={from} page={page} at={at} late={late} undated={!dated} picked={picked} onPick={onPick} />
    </View>
  );
}

function Way({ way, to, onDay }: { way: 'left' | 'right'; to: DayKey | null; onDay: (day: DayKey) => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={to ? `${way === 'left' ? 'Back to' : 'On to'} ${dayName(to)}` : way === 'left' ? 'Nothing earlier' : 'Nothing later'}
      aria-disabled={!to}
      disabled={!to}
      onPress={() => {
        if (!to) return;
        haptic.step();
        onDay(to);
      }}
      style={({ pressed }) => [styles.way, { opacity: pressed ? 0.5 : 1 }]}>
      <Arrow way={way} faint={!to} />
    </Pressable>
  );
}

function Spreading({ there, from, page, at, late, undated, picked, onPick }: {
  there: readonly Happening[];
  from: Box;
  page: Box;
  at: SharedValue<number>;
  late: ReturnType<typeof useAnimatedStyle>;
  undated: boolean;
  picked?: string;
  onPick: (one: Happening, at: Box, event: GestureResponderEvent) => void;
}) {
  const reduced = useReducedMotion();
  const { k: scale } = useLarger();
  const k = grown(scale, 1.6);
  const label = Math.round((k > 1 ? 56 : 38) * k);
  const note = undated ? 74 * grown(scale, PLAIN) ** 1.5 : 0;
  const room = page.h - HEAD;
  const spread = useMemo(() => spreadOver(there.length, page.w - 12, room - note - 10, label, k), [there.length, page.w, room, note, label, k]);
  const lying = useMemo(() => new Map(lyingOn(heapsOf(there), from.w, from.h).map((one): [Happening, Lying] => [one.heap.top, one])), [there, from.w, from.h]);
  // Small enough for the longest word among them to go in whole.
  const lettering = useMemo(() => {
    const longest = Math.max(...there.slice(0, 60).map(({ item }) => Math.max(...item.title.split(/\s+/).map((word) => word.length))));
    return Math.max(11.5, Math.min(14 * k, (spread.cell.w - 8) / (longest * 0.61)));
  }, [there, spread.cell.w, k]);
  const [drawn, setDrawn] = useState(AT_FIRST);
  const [scrolled, setScrolled] = useState(0);
  return (
    <Animated.View entering={reduced ? undefined : FadeIn.duration(160)} style={styles.fill}>
      <ScrollView
        style={styles.fill}
        scrollEventThrottle={32}
        onScroll={({ nativeEvent: { contentOffset, layoutMeasurement } }) => {
          setScrolled(contentOffset.y);
          const seen = Math.ceil((contentOffset.y + layoutMeasurement.height * 2) / spread.cell.h) * spread.columns;
          if (seen > drawn) setDrawn(seen);
        }}
        showsVerticalScrollIndicator={spread.height > room}
        contentContainerStyle={{ height: spread.height + note + 10 }}>
        {undated ? (
          <Animated.View style={late}>
            <Text maxFontSizeMultiplier={PLAIN} style={[styles.undated, { minHeight: note }]}>
              Ticked off without saying when. {there.length === 1 ? 'It counts' : 'They count'} all the same. If a date comes back to you, open one and add it.
            </Text>
          </Animated.View>
        ) : null}
        {there.slice(0, drawn).map((one, index) => {
          const { x, y } = spread.at(index);
          const was = lying.get(one);
          const left = 6 + x + (spread.cell.w - spread.size) / 2;
          const top = note + y + 8;
          return (
            <Pressable
              key={one.key}
              nativeID={thingId(one.key)}
              accessibilityRole="button"
              accessibilityLabel={thingSpoken(one)}
              aria-current={picked === one.key || undefined}
              onPress={(event) => {
                opens(event);
                haptic.tap();
                onPick(one, { x: page.x + left, y: page.y + HEAD + top - scrolled, w: spread.size, h: spread.size }, event);
              }}
              style={({ pressed }) => [styles.cell, { left: 6 + x, top: note + y, width: spread.cell.w, height: spread.cell.h }, picked === one.key && styles.picked, pressed && styles.pressed]}>
              <Out
                at={at}
                size={spread.size}
                left={left - 6 - x}
                from={was
                  ? { x: from.x + was.x - left, y: from.y - HEAD + was.y - top, size: was.size, hidden: false }
                  : { x: from.x + from.w / 2 - left, y: from.y - HEAD + from.h / 2 - top, size: 8, hidden: true }}
                tilt={((index * 37) % 7) - 3}>
                <Drawing collection={one.collection} item={one.item} size={spread.size} />
              </Out>
              <Animated.View style={[styles.label, { top: 8 + spread.size + 4 }, late]}>
                <Text numberOfLines={k > 1 ? 3 : 2} allowFontScaling={false} style={[styles.title, { fontSize: lettering, lineHeight: Math.round(lettering * 1.29) }]}>{one.item.title}</Text>
              </Animated.View>
            </Pressable>
          );
        })}
      </ScrollView>
    </Animated.View>
  );
}

/** One object on its way from where it lay on the square. */
function Out({ at, size, left, from, tilt, children }: {
  at: SharedValue<number>;
  size: number;
  left: number;
  from: { x: number; y: number; size: number; hidden: boolean };
  tilt: number;
  children: React.ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const p = at.get();
    return {
      opacity: from.hidden ? interpolate(p, [0.1, 0.5], [0, 1], 'clamp') : 1,
      transform: [
        { translateX: interpolate(p, [0, 1], [from.x, 0]) },
        { translateY: interpolate(p, [0, 1], [from.y, 0]) },
        { scale: interpolate(p, [0, 1], [from.size / size, 1]) },
        { rotate: `${tilt * p}deg` },
      ],
    };
  });
  return <Animated.View pointerEvents="none" style={[styles.object, { left, width: size, height: size }, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  over: { position: 'absolute' },
  panel: { ...StyleSheet.absoluteFill, transformOrigin: '0% 0%', backgroundColor: PAGE.paper, boxShadow: '0px 3px 12px rgba(12,26,21,0.4)' },
  head: { height: HEAD, paddingLeft: 8, paddingRight: 4 },
  ways: { flexDirection: 'row', justifyContent: 'space-between', height: 46 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44, paddingHorizontal: 6 },
  backText: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 20, color: PAGE.ink, textDecorationLine: 'underline' },
  nearest: { flexDirection: 'row' },
  way: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  name: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 70, marginHorizontal: 8, borderBottomWidth: 2, borderBottomColor: PAGE.ink },
  numeral: { fontFamily: font.dmSerif.regular, fontSize: 60, lineHeight: 68, letterSpacing: -1.6, color: PAGE.red },
  words: { flex: 1, minWidth: 0 },
  weekday: { fontFamily: font.dmSerif.regular, fontSize: 23, lineHeight: 28, color: PAGE.ink },
  month: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 20, color: LEAF.quiet },
  undated: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: PAGE.ink, paddingHorizontal: 16, paddingTop: 10 },
  cell: { position: 'absolute', borderRadius: 3 },
  picked: { backgroundColor: PAGE.picked },
  pressed: { backgroundColor: PRESSED },
  object: { position: 'absolute', top: 8, transformOrigin: '0% 0%' },
  label: { position: 'absolute', left: 4, right: 4 },
  title: { fontFamily: font.inter.semibold, fontSize: 14, lineHeight: 18, color: PAGE.ink, textAlign: 'center' },
});
