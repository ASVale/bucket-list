import IconBookmark from '@tabler/icons-react-native/IconBookmark';
import IconBookmarkFilled from '@tabler/icons-react-native/IconBookmarkFilled';
import IconDots from '@tabler/icons-react-native/IconDots';
import IconGripVertical from '@tabler/icons-react-native/IconGripVertical';
import IconNote from '@tabler/icons-react-native/IconNote';
import IconToolsKitchen2 from '@tabler/icons-react-native/IconToolsKitchen2';
import { memo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { hasRecipe, type ItemView } from '@/core';
import { dayMonthYear, score } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';
import { LATE } from '@/ui/sheets/CalendarStub';
import { Print } from '@/ui/pictures/Print';
import { dueMark, dueSentence } from '@/ui/sheets/futureDates';
import { Sketch } from '@/ui/sketch/Sketch';
import { colors, space, type } from '@/ui/tokens';

import { armedWords, lost, MAX_FONT_SCALE, SUBTITLE_LINES, TITLE_LINES } from './metrics';
import { usePage, usePageState } from './pageStore';
import { PencilTick, TICK_MS } from './PencilTick';
import { makeNextLabel } from './wording';

/** A beat on the finished tick before the row leaves for the done section. */
const SETTLE_MS = 220;

export interface RowProps {
  item: ItemView;
  /** What sits at the right-hand end. 'space' leaves room for a grip laid over it. */
  control: 'grip' | 'space' | 'dots' | 'none';
}

const seedOf = (id: string) => {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum = (sum * 31 + id.charCodeAt(i)) % 9973;
  return sum;
};

function RowBase({ item, control }: RowProps) {
  const page = usePage();
  const { metrics, wording, ranked } = page;
  const circled = usePageState((state) => state.circled === item.id);
  const selected = usePageState((state) => state.selected === item.id);
  const armed = usePageState((state) => state.armed === item.id);
  const lifted = usePageState((state) => state.dragging === item.id);
  /** Mid-stroke: the tick is being drawn, or rubbed out. */
  const [stroke, setStroke] = useState<'drawing' | 'rubbing' | null>(null);

  const done = item.status === 'done';
  const next = ranked && item.rank === 1 && item.shortlisted === true;

  const ticking = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const pressBox = () => {
    // Tapped again before the tick has settled: it never happened.
    if (stroke === 'drawing') {
      clearTimeout(ticking.current);
      setStroke(null);
      haptic.warned();
      return;
    }
    if (stroke) return;
    if (!done) {
      haptic.tap();
      setStroke('drawing');
      ticking.current = setTimeout(() => {
        setStroke(null);
        page.tick(item.id);
      }, TICK_MS + SETTLE_MS);
    } else if (!armed && !page.instant) {
      haptic.tap();
      page.arm(item.id);
    } else {
      setStroke('rubbing');
      page.arm(null);
      setTimeout(() => {
        setStroke(null);
        page.untick(item.id);
      }, TICK_MS);
    }
  };

  const boxLabel = done && page.instant
    ? `Put ${item.title} back, ${wording.todo}`
    : !done
    ? `Tick ${item.title} as ${wording.done}`
    : armed
      ? `Tap again to rub out the tick on ${item.title}; ${lost(item)}`
      : `Rub out the tick on ${item.title}`;

  const rowLabel = [
    item.title,
    next ? 'do next' : done ? `${wording.done} ${dayMonthYear(item.doneAt)}` : wording.todo,
    item.dueOn ? dueSentence({ on: item.dueOn, at: item.dueAt }, new Date()).toLowerCase() : null,
    item.subtitle,
    item.score === undefined ? null : `scored ${score(item.score)}`,
    item.note ? 'has a note' : null,
    page.shortlist && item.shortlisted ? 'on the shortlist' : null,
    hasRecipe(item) ? 'has a recipe' : null,
    item.picture ? 'has a picture' : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View
      style={[
        styles.row,
        { height: metrics.rowHeight },
        lifted && styles.lifted,
        selected && styles.selected,
      ]}>
      <Pressable
        accessibilityRole="checkbox"
        aria-checked={done}
        accessibilityLabel={boxLabel}
        onPress={pressBox}
        style={[styles.box, { width: metrics.margin }]}>
        <PencilTick
          seed={seedOf(item.id)}
          ticked={stroke === 'drawing' || (done && stroke !== 'rubbing')}
          fading={armed}
        />
        {done ? null : <DueInMargin item={item} />}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={rowLabel}
        accessibilityHint="Opens it"
        onPress={() => page.open(item.id)}
        style={({ pressed }) => [styles.body, { opacity: pressed ? 0.55 : 1 }]}>
        <View style={styles.block}>
          {circled ? (
            <Sketch
              mark="ring"
              color={colors.ink}
              strokeWidth={2}
              seed={4}
              drawAfter={0}
              style={styles.ring}
            />
          ) : null}
          {/* In big words there is only room for one of them. */}
          {armed && metrics.large ? null : (
            <View style={styles.titleWrap}>
              {next ? (
                <Sketch
                  mark="swipe"
                  color={colors.highlighter}
                  seed={seedOf(item.id)}
                  style={styles.swipe}
                />
              ) : null}
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                numberOfLines={metrics.large ? TITLE_LINES : armed ? 1 : 2}
                style={[styles.title, next && styles.titleNext, done && styles.titleDone]}>
                {item.title}
              </Text>
            </View>
          )}
          {armed ? (
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} numberOfLines={metrics.large ? undefined : 2} style={styles.armed}>
              {armedWords(item)}
            </Text>
          ) : (
            <SecondLine item={item} next={next} />
          )}
        </View>
      </Pressable>

      {item.picture ? <Print picture={item.picture} size={34} tilt={seedOf(item.id) % 2 ? 2.5 : -2.5} /> : null}
      {done && item.score !== undefined && !(armed && metrics.large) ? (
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.score}>
          {score(item.score)}
        </Text>
      ) : null}
      {page.shortlist && !done ? <ChooseMark item={item} /> : null}
      {control === 'grip' || control === 'dots' ? (
        <RowControl item={item} grip={control === 'grip'} />
      ) : (
        <View style={{ width: control === 'space' ? metrics.control : space.md }} />
      )}
    </View>
  );
}

/** The due date, pencilled under the circle. */
function DueInMargin({ item }: { item: ItemView }) {
  const { today, metrics: { large } } = usePage();
  const mark = dueMark(item, today);
  if (!mark) return null;
  return (
    <View style={[styles.due, large && styles.dueLarge]}>
      {mark.status === 'today' ? (
        <Sketch mark="swipe" color={colors.highlighter} seed={6} style={styles.dueSwipe} />
      ) : null}
      <Text
        // Bigger, it goes on two short lines: there is only the margin to write in.
        numberOfLines={large ? 2 : 1}
        maxFontSizeMultiplier={PLAIN}
        style={[
          styles.dueText,
          mark.status === 'overdue' && styles.dueLate,
          mark.status === 'today' && styles.dueToday,
        ]}>
        {mark.text}
      </Text>
    </View>
  );
}

function SecondLine({ item, next }: { item: ItemView; next: boolean }) {
  const { ranked, instant, metrics: { large } } = usePage();
  // In a shop, when it was got is noise; how much to get is not.
  const qty = instant ? item.facts?.qty : undefined;
  const date = item.status === 'done' && !instant ? dayMonthYear(item.doneAt) : '';
  const recipe = hasRecipe(item);
  if (!next && !item.subtitle && !date && !item.note && !qty && !recipe) return null;
  return (
    <View style={[styles.second, large && styles.secondLarge]}>
      {next ? (
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.nextWords}>
          {makeNextLabel(ranked)}
        </Text>
      ) : null}
      {date ? (
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.date}>
          {date}
        </Text>
      ) : null}
      {qty ? (
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.date}>
          {qty}
        </Text>
      ) : null}
      {item.subtitle ? (
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} numberOfLines={large ? SUBTITLE_LINES : 1} style={styles.subtitle}>
          {item.subtitle}
        </Text>
      ) : null}
      {recipe ? <IconToolsKitchen2 size={14} color={colors.pencil} strokeWidth={1.8} /> : null}
      {item.note ? <IconNote size={14} color={colors.pencil} strokeWidth={1.8} /> : null}
    </View>
  );
}

/** The bookmark: inked in for what is on the shortlist. */
function ChooseMark({ item }: { item: ItemView }) {
  const page = usePage();
  const on = item.shortlisted === true;
  const Mark = on ? IconBookmarkFilled : IconBookmark;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={on ? `Take ${item.title} off the shortlist` : `Put ${item.title} on the shortlist`}
      onPress={() => {
        if (page.store.getState().dragging) return;
        haptic.tap();
        page.choose(item);
      }}
      style={({ pressed }) => [styles.control, { width: page.metrics.control, height: page.metrics.rowHeight, opacity: pressed ? 0.5 : 1 }]}>
      <Mark size={21} color={on ? colors.ink : colors.pencil} strokeWidth={1.7} />
    </Pressable>
  );
}

/** Opens the row's actions; a grip can also be dragged by whatever holds it. */
export function RowControl({ item, grip }: { item: ItemView; grip: boolean }) {
  const page = usePage();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={grip ? `Move ${item.title}` : `More for ${item.title}`}
      accessibilityHint={grip ? 'Drag to rank it, or tap for the same moves as buttons' : undefined}
      onPress={() => {
        // Letting go of a drag also counts as a press on web.
        if (page.store.getState().dragging) return;
        haptic.tap();
        page.select(item.id);
      }}
      style={[styles.control, { width: page.metrics.control, height: page.metrics.rowHeight }]}>
      {grip ? (
        <IconGripVertical size={20} color={colors.pencil} strokeWidth={1.8} />
      ) : (
        <IconDots size={20} color={colors.pencil} strokeWidth={1.8} />
      )}
      {grip && page.ranked && item.rank !== undefined ? (
        <Text maxFontSizeMultiplier={PLAIN} style={styles.rank}>
          {item.rank}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Views are rebuilt on every change to the list, so compare what is drawn. */
export const Row = memo(RowBase, (before, after) => {
  const [a, b] = [before.item, after.item];
  return (
    before.control === after.control &&
    a.id === b.id &&
    a.title === b.title &&
    a.subtitle === b.subtitle &&
    a.status === b.status &&
    a.rank === b.rank &&
    a.shortlisted === b.shortlisted &&
    a.doneAt === b.doneAt &&
    a.score === b.score &&
    a.note === b.note &&
    a.picture === b.picture &&
    a.dueOn === b.dueOn &&
    a.dueAt === b.dueAt &&
    a.due === b.due &&
    hasRecipe(a) === hasRecipe(b)
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  lifted: { backgroundColor: colors.card, borderBottomColor: 'transparent' },
  selected: { backgroundColor: colors.card },
  box: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  due: { minHeight: 14, paddingHorizontal: 3, justifyContent: 'center', marginTop: -1 },
  dueLarge: { paddingHorizontal: 0 },
  dueSwipe: { left: -2, right: -2 },
  dueText: { fontFamily: font.mono.medium, fontSize: 10.5, lineHeight: 13, color: colors.pencil, textAlign: 'center' },
  dueLate: { fontFamily: font.mono.bold, color: LATE },
  dueToday: { fontFamily: font.mono.bold, color: colors.ink },
  body: { flex: 1, alignSelf: 'stretch', justifyContent: 'center', paddingLeft: space.md },
  block: { alignSelf: 'flex-start', maxWidth: '100%' },
  titleWrap: { alignSelf: 'flex-start', maxWidth: '100%' },
  title: {
    fontFamily: font.inter.medium,
    fontSize: type.body,
    lineHeight: 20,
    color: colors.ink,
  },
  titleNext: { fontFamily: font.inter.semibold },
  titleDone: { color: colors.pencil },
  swipe: { left: -7, right: -9, top: -2, bottom: -2 },
  ring: { left: -11, right: -16, top: -10, bottom: -9 },
  second: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 1 },
  secondLarge: { flexWrap: 'wrap', rowGap: 0 },
  nextWords: { fontFamily: font.inter.semibold, fontSize: type.label, color: colors.ink },
  subtitle: {
    fontFamily: font.inter.regular,
    fontSize: type.label,
    lineHeight: 17,
    color: colors.pencil,
    flexShrink: 1,
  },
  date: { fontFamily: font.mono.regular, fontSize: 12, lineHeight: 17, color: colors.pencil },
  armed: { fontFamily: font.inter.medium, fontSize: 12, lineHeight: 15, color: colors.ink },
  score: {
    fontFamily: font.mono.medium,
    fontSize: type.body,
    color: colors.ink,
    paddingLeft: space.sm,
  },
  control: { alignItems: 'center', justifyContent: 'center' },
  rank: {
    fontFamily: font.mono.regular,
    fontSize: type.small,
    lineHeight: 14,
    color: colors.pencil,
  },
});
