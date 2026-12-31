import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';

import type { CalendarDate } from '@/core';
import { bestOf, nearest, pictureOf, squaresOf, type DayKey, type Days, type Happening, type Page } from '@/core/calendar';
import { monthName } from '@/core/schedule/calendar';
import { font } from '@/theme/fonts';

import { InkButton, TextButton } from '../sketch/buttons';
import { Drawing } from './art/Drawing';
import { Markup } from './art/Markup';
import { SILL, viewOf } from './art/view';
import { gridTop, squareBox, type Box, type WallLayout } from './layout';
import { LEAF, PAGE, PRESSED } from './look';
import { Photo } from './Photo';
import { OnSquare, printed } from './Squares';
import { TitleRow } from './TitleRow';
import { dayNumber, daySpoken, FIRST, monthYear, plainDate, theDay } from './words';

/** What pressing something on a page does. `at` is where it was on the page. */
export interface PageActions {
  day: (day: CalendarDate, at: Box, event: GestureResponderEvent) => void;
  thing: (one: Happening, at: Box, event: GestureResponderEvent) => void;
  /** To the month of a day. */
  go: (day: CalendarDate) => void;
  showAll: () => void;
  pick: () => void;
}

export interface MonthPageProps {
  page: Extract<Page, { kind: 'month' }>;
  days: Days;
  layout: WallLayout;
  today: CalendarDate;
  before: boolean;
  after: boolean;
  /** Some lists are left out. */
  filtered: boolean;
  /** Nothing anywhere, on any list. */
  bare: boolean;
  /** The day whose leaf is hanging beside the page. */
  picked?: CalendarDate;
  /** One of a riffle, gone before it can be read: only its printing. */
  passing?: boolean;
  actions: PageActions;
}

/** Where the focus goes back to, in a browser. */
export const dayId = (day: DayKey) => `calendar-day-${day}`;

/** Between the sides of the page and the picture. */
const PICTURE_X = 10;

export const MonthPage = memo(function MonthPage(props: MonthPageProps) {
  const { page, days, layout, today, before, after, filtered, bare, picked, passing = false, actions } = props;
  const { picture, page: box } = layout;
  const first = `${page.key}-01`;
  const mine = days.byMonth.get(page.key) ?? NOTHING;
  return (
    <View style={[styles.page, { width: box.w, height: box.h }]}>
      {picture ? <Top month={mine} first={first} layout={layout} passing={passing} actions={actions} /> : <View style={{ height: 4 }} />}
      <TitleRow name={monthName(first)} year={first.slice(0, 4)} layout={layout} before={before} after={after} opens={!bare} />
      {bare ? <First today={today} layout={layout} actions={actions} /> : (
        <>
          <Grid page={page.key} layout={layout} today={today} picked={picked} />
          {passing ? null : <Things page={page.key} days={days} layout={layout} actions={actions} />}
          {mine.length || passing ? null : <Nothing first={first} days={days} layout={layout} filtered={filtered} actions={actions} />}
        </>
      )}
    </View>
  );
});

const NOTHING: readonly Happening[] = [];

/** The person's own picture from the month, or the month outside the window with its best things on the sill. */
function Top({ month, first, layout, passing, actions }: { month: readonly Happening[]; first: CalendarDate; layout: WallLayout; passing: boolean; actions: PageActions }) {
  const [w, h] = [layout.page.w - PICTURE_X * 2, layout.picture];
  const shot = useMemo(() => pictureOf(month), [month]);
  const best = useMemo(() => bestOf(month, layout.wide ? 5 : 3), [month, layout.wide]);
  const view = useMemo(() => viewOf(Number(first.slice(5, 7)), w, h), [first, w, h]);
  const at: Box = { x: PICTURE_X, y: 12, w, h };
  if (shot?.picture && shot.on && !passing) {
    const { item, on } = shot;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Your picture from ${plainDate(on)}, ${item.title}`}
        onPress={(event) => actions.thing(shot, at, event)}
        style={({ pressed }) => [styles.picture, { width: w, height: h, opacity: pressed ? 0.85 : 1 }]}>
        <Photo picture={shot.picture} width={w} height={h} />
        <View style={styles.caption}>
          <Text allowFontScaling={false} numberOfLines={2} style={[styles.written, { fontSize: 19 * layout.k, lineHeight: 22 * layout.k }]}>{item.title}, {theDay(on)}</Text>
        </View>
      </Pressable>
    );
  }
  const size = Math.min(h * 0.66, (w - 20) / Math.max(3, best.length));
  return (
    <View style={[styles.picture, { width: w, height: h }]}>
      <View style={StyleSheet.absoluteFill}><Markup inside={view} width={w} height={h} box={[w, h]} /></View>
      {passing ? null : (
        <View style={[styles.sill, { bottom: SILL * 0.6 }]}>
          {best.map((one, index) => (
            <Pressable
              key={one.key}
              accessibilityRole="button"
              accessibilityLabel={`${one.item.title}, ${plainDate(one.on!)}`}
              onPress={(event) => actions.thing(one, { x: PICTURE_X + w / 2 + (index - best.length / 2) * (size + 2), y: 12 + h - SILL * 0.6 - size, w: size, h: size }, event)}
              hitSlop={{ top: Math.max(0, (44 - size) / 2), bottom: Math.max(0, (44 - size) / 2) }}
              style={({ pressed }) => [styles.onSill, { transform: [{ translateY: pressed ? -3 : 0 }] }]}>
              <Drawing collection={one.collection} item={one.item} size={size} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

/** The printed squares: names of the days, rules and numbers, in one drawing. */
const Grid = memo(function Grid({ page, layout, today, picked }: { page: string; layout: WallLayout; today: CalendarDate; picked?: CalendarDate }) {
  const w = layout.page.w;
  const h = layout.week + layout.grid;
  const inside = useMemo(() => {
    const squares = squaresOf(page);
    const top = gridTop(layout) - layout.week;
    const { edge, week, wide, k } = layout;
    const boxOf = (index: number): Box => {
      const box = squareBox(layout, index, squares.length / 7);
      return { ...box, y: box.y - top };
    };
    return printed({ squares, boxOf, width: w, week, edge, wide, k, today, picked });
  }, [page, layout, today, picked, w]);
  return <Markup inside={inside} width={w} height={h} box={[w, h]} />;
});

/** What was done, on the days it was done. A day with nothing on it is only paper. */
const Things = memo(function Things({ page, days, layout, actions }: { page: string; days: Days; layout: WallLayout; actions: PageActions }) {
  const squares = squaresOf(page);
  const rows = squares.length / 7;
  const { wide, k } = layout;
  return squares.map((day, index) => {
    const there = day && days.byDay.get(day);
    if (!there) return null;
    const box = squareBox(layout, index, rows);
    return (
      <Pressable
        key={day}
        nativeID={dayId(day)}
        accessibilityRole="button"
        accessibilityLabel={daySpoken(days, day)}
        onPress={(event) => actions.day(day, box, event)}
        style={({ pressed }) => [styles.day, { left: box.x, top: box.y, width: box.w, height: box.h, backgroundColor: pressed ? PRESSED : undefined }]}>
        <OnSquare there={there} w={box.w} h={box.h} k={k} wide={wide} />
      </Pressable>
    );
  });
});

/** Some months are like that. */
function Nothing({ first, days, layout, filtered, actions }: { first: CalendarDate; days: Days; layout: WallLayout; filtered: boolean; actions: PageActions }) {
  const to = nearest(days, first, -1) ?? nearest(days, first, 1);
  return (
    <View style={[styles.nothing, { top: gridTop(layout) + layout.grid * 0.24 }]}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.35} style={styles.nothingTitle}>Nothing in {monthName(first)}</Text>
      <Text maxFontSizeMultiplier={1.35} style={styles.nothingLine}>{filtered ? 'Not on the lists you have picked.' : 'Some months are like that.'}</Text>
      <View style={styles.ways}>
        {to ? <TextButton label={`Go to ${monthYear(to)}`} onPress={() => actions.go(to)} /> : null}
        {filtered ? <TextButton label="Show all lists" onPress={actions.showAll} /> : null}
      </View>
    </View>
  );
}

/** The very first page: nothing on it yet, and today's square waiting. */
function First({ today, layout, actions }: { today: CalendarDate; layout: WallLayout; actions: PageActions }) {
  // With larger words there is no room for the square as well.
  const tall = layout.grid > 330 && layout.k < 1.1;
  return (
    <View style={[styles.first, { marginHorizontal: layout.edge, height: layout.week + layout.grid }]}>
      {tall ? (
        <View aria-hidden style={styles.square}>
          <Text allowFontScaling={false} style={styles.squareDay}>{dayNumber(today)}</Text>
          <Markup inside={PENCILLED} width={66} height={66} box={[66, 66]} />
        </View>
      ) : null}
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.35} style={styles.firstTitle}>{FIRST.title}</Text>
      <Text maxFontSizeMultiplier={layout.grid > 330 ? 1.5 : 1.35} style={styles.firstLine}>{FIRST.line}</Text>
      <InkButton label={FIRST.action} onPress={actions.pick} />
    </View>
  );
}

const PENCILLED = '<path d="M8 38Q18 44 25 58Q34 26 60 8" fill="none" stroke="#8a7a55" stroke-width="4" stroke-dasharray="7 7" stroke-linecap="round"/>';

const styles = StyleSheet.create({
  page: { backgroundColor: PAGE.paper, overflow: 'hidden', borderBottomLeftRadius: 2, borderBottomRightRadius: 2, borderBottomWidth: 1, borderBottomColor: PAGE.edge },
  picture: { marginTop: 12, marginLeft: PICTURE_X, overflow: 'hidden', backgroundColor: '#CBD8CF' },
  caption: {
    position: 'absolute', left: 10, bottom: 9, maxWidth: '86%', backgroundColor: LEAF.paper, paddingHorizontal: 11, paddingVertical: 4,
    transform: [{ rotate: '-1.2deg' }], boxShadow: '1px 2px 4px rgba(20,12,4,0.35)',
  },
  written: { fontFamily: font.caveat.bold, color: LEAF.pen },
  sill: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: 2 },
  onSill: { minWidth: 44, alignItems: 'center' },
  day: { position: 'absolute' },
  nothing: {
    position: 'absolute', left: '11%', right: '11%', alignItems: 'center', backgroundColor: LEAF.paper, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 8,
    transform: [{ rotate: '-1.1deg' }], boxShadow: '1px 4px 10px rgba(30,20,8,0.24)',
  },
  nothingTitle: { fontFamily: font.dmSerif.regular, fontSize: 23, lineHeight: 28, color: PAGE.ink, textAlign: 'center' },
  nothingLine: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: PAGE.ink, marginTop: 3, textAlign: 'center' },
  ways: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 22 },
  first: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, borderTopWidth: 1.6, borderTopColor: PAGE.ink },
  square: { width: 108, height: 108, borderWidth: 2, borderStyle: 'dashed', borderColor: '#8A7A55', marginBottom: 16, transform: [{ rotate: '-2deg' }], alignItems: 'center', justifyContent: 'center' },
  squareDay: { position: 'absolute', left: 8, top: 3, fontFamily: font.jost.semibold, fontSize: 21, lineHeight: 28, color: PAGE.ink },
  firstTitle: { fontFamily: font.dmSerif.regular, fontSize: 28, lineHeight: 33, color: PAGE.ink, textAlign: 'center' },
  firstLine: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 23, color: PAGE.ink, textAlign: 'center', marginTop: 6, marginBottom: 14, maxWidth: 310 },
});
