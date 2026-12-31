import { useRouter } from 'expo-router';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { flags } from '@/config/flags';
import { dateIn, datedDone, timelineOf } from '@/core';
import { hasMap } from '@/maps';
import { Paper } from '@/forms/plain/Paper';
import { haptic } from '@/forms/shared/haptics';
import type { ListState } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLayout } from '../../layout';
import { InkButton } from '../../sketch/buttons';
import { Sketch } from '../../sketch/Sketch';
import { useWordSize } from '../../sketch/useWordSize';
import { colors, minTouch, space } from '../../tokens';
import { ExampleNote } from '../ExampleNote';
import { OfferCorner } from '../OfferCorner';
import { ViewFrame } from '../ViewFrame';
import { PaceCard } from './PaceCard';
import { undatedWords } from './paceWords';
import { MAX_SCALE, PieceRow, type PieceActions } from './Pieces';
import { StampPanel } from './StampPanel';
import { stripOf, YEAR_MAP } from './strip';
import { TargetPanel } from './TargetPanel';
import { BucketLoad } from '@/ui/brand/BucketLoad';

// The small map at the head of each year, and the shapes of the world with it,
// are fetched only by a list that has places.
const YearMap = lazy(() => import('@/maps/mini/YearMap'));

/** Pieces are drawn this far beyond each edge of the screen. */
const OVERSCAN = 500;
const STEP = 200;

export function TimelineView({ listId }: { listId: string }) {
  return (
    <ViewFrame listId={listId} view="timeline" paper={<Paper />}>
      {(list) => (list.stats.total === 0 ? <Blank listId={listId} /> : <Timeline list={list} />)}
    </ViewFrame>
  );
}

function Blank({ listId }: { listId: string }) {
  const router = useRouter();
  return (
    <View style={styles.blank}>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.blankTitle}>Nothing to measure</Text>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.blankText}>
        This tape shows {flags.dueDates ? 'when things are due and ' : ''}when things were done. Write something on the list first.
      </Text>
      <InkButton label="Go to the list" onPress={() => router.dismissTo(`/list/${listId}?side=back`)} />
    </View>
  );
}

function Timeline({ list }: { list: ListState }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { size, gutter, width: room } = useLayout();
  const { scale, large } = useWordSize();
  const wide = size === 'regular';
  // Beside the tape on a wide screen: its dates to come, so nothing while those are off.
  const aside = wide && (flags.dueDates || large);
  const { collection, tracker, items, todo } = list;
  const today = dateIn(new Date());
  const [openYears, setOpenYears] = useState<ReadonlySet<string>>(new Set());
  const [panel, setPanel] = useState<'target' | 'stamp' | null>(null);

  const mapped = useMemo(() => hasMap({ id: collection.id, items }), [collection.id, items]);
  // About how many letters of a note fit on a line beside the tape.
  const column = Math.min((aside ? room - 350 : room) - 2 * (wide ? gutter : Math.min(gutter, 20)), 640);
  const noteChars = Math.max(14, Math.floor((column - (large ? 94 : 118)) / (7.1 * scale)));
  const strip = useMemo(
    () => stripOf({ timeline: timelineOf(tracker, collection), items, today, openYears, scale, noteChars, yearMaps: mapped, column: large ? column : undefined }),
    [tracker, collection, items, today, openYears, scale, noteChars, mapped, large, column],
  );
  const lastDone = useMemo(() => datedDone(items).at(-1)?.on ?? null, [items]);
  const undated = todo.filter((item) => !item.dueOn).length;

  const actions = useMemo<PieceActions>(
    () => ({
      open: (itemId) => router.push(`/list/${collection.id}/item/${itemId}`),
      editTarget: () => setPanel('target'),
      toggleYear: (year) =>
        setOpenYears((open) => {
          const next = new Set(open);
          if (!next.delete(year)) next.add(year);
          return next;
        }),
      yearMap: mapped
        ? (ids, year) => {
            const marked = ids.flatMap((itemId) => items.find((item) => item.id === itemId) ?? []);
            const names = marked.slice(0, 6).map((item) => item.title).join(', ');
            return (
              <Suspense fallback={<BucketLoad label="Drawing the map" quiet size={72} height={YEAR_MAP - 12} />}>
                <YearMap
                  collection={{ id: collection.id, items }}
                  items={marked}
                  height={YEAR_MAP - 12}
                  label={`A map of ${year}: ${names}${marked.length > 6 ? ` and ${marked.length - 6} more` : ''}`}
                />
              </Suspense>
            );
          }
        : undefined,
    }),
    [router, collection.id, mapped, items],
  );

  // ---- scrolling: only what is near the screen is drawn ----

  const scroll = useRef<ScrollViewInstance>(null);
  const sizes = useRef({ y: 0, view: 0, head: -1 });
  const [near, setNear] = useState({ from: 0, to: 1600 });
  const [away, setAway] = useState<'above' | 'below' | null>(null);
  const settled = useRef(false);

  const measure = () => {
    const { y, view, head } = sizes.current;
    if (view === 0 || head < 0) return;
    const from = Math.floor((y - head - OVERSCAN) / STEP) * STEP;
    const to = Math.ceil((y - head + view + OVERSCAN) / STEP) * STEP;
    setNear((now) => (now.from === from && now.to === to ? now : { from, to }));
    const now = head + strip.todayTop + 50;
    setAway(now < y ? 'above' : now > y + view - 20 ? 'below' : null);
  };
  const goToday = (animated: boolean) => {
    const { view, head } = sizes.current;
    scroll.current?.scrollTo({ y: Math.max(0, head + strip.todayTop - view * 0.55), animated });
  };
  const laidOut = () => {
    measure();
    const { view, head } = sizes.current;
    if (settled.current || view === 0 || head < 0) return;
    settled.current = true;
    // Start with today in sight. If it is already, start at the top.
    if (head + strip.todayTop + 60 > view) setTimeout(() => goToday(false), 0);
  };
  useEffect(measure, [strip]);

  const head = (
    <View style={wide ? styles.sideInner : styles.head}>
      {large ? <ExampleNote tracker={tracker} onPage /> : null}
      {flags.dueDates ? <PaceCard list={list} lastDone={lastDone} onEdit={() => setPanel('target')} /> : null}
      {flags.dueDates && undated > 0 ? (
        <UndatedPile count={undated} noun={collection.wording.noun} onPress={() => setPanel('stamp')} />
      ) : null}
    </View>
  );

  return (
    <View style={styles.body}>
      {aside ? (
        <ScrollView style={styles.side} contentContainerStyle={{ padding: gutter, paddingTop: space.lg }}>
          {head}
        </ScrollView>
      ) : null}
      <View style={styles.fill}>
        <ScrollView
          ref={scroll}
          style={styles.fill}
          scrollEventThrottle={16}
          onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) => {
            sizes.current.y = event.nativeEvent.contentOffset.y;
            measure();
          }}
          onLayout={(event) => {
            sizes.current.view = event.nativeEvent.layout.height;
            laidOut();
          }}
          contentContainerStyle={[
            styles.column,
            { paddingHorizontal: wide ? gutter : Math.min(gutter, 20), paddingBottom: insets.bottom + 72 },
          ]}>
          <View
            onLayout={(event) => {
              sizes.current.head = event.nativeEvent.layout.height;
              laidOut();
            }}
            style={wide ? styles.headGap : undefined}>
            {wide ? null : head}
          </View>
          <View style={{ height: strip.height }}>
            {strip.pieces
              .filter(({ top, height }) => top + height > near.from && top < near.to)
              .map((placed) => (
                <View key={placed.key} style={[styles.piece, { top: placed.top, height: placed.height }]}>
                  <PieceRow
                    placed={placed}
                    today={today}
                    wording={collection.wording}
                    undated={undated}
                    actions={actions}
                  />
                </View>
              ))}
          </View>
        </ScrollView>
        {away ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go to today"
            onPress={() => {
              haptic.tap();
              goToday(!reduced);
            }}
            style={({ pressed }) => [
              styles.toToday,
              { bottom: insets.bottom + space.lg, transform: [{ translateY: pressed ? 2 : 0 }] },
            ]}>
            <Text maxFontSizeMultiplier={PLAIN} style={styles.toTodayText}>{away === 'above' ? '↑' : '↓'} Today</Text>
          </Pressable>
        ) : null}
      </View>
      <OfferCorner place="timeline" above={space.lg} />
      {panel === 'target' ? <TargetPanel list={list} onClose={() => setPanel(null)} /> : null}
      {panel === 'stamp' ? <StampPanel list={list} onClose={() => setPanel(null)} /> : null}
    </View>
  );
}

/** Everything still to do that is not on the tape: a small stack of blank tags. */
function UndatedPile({ count, noun, onPress }: { count: number; noun: string; onPress: () => void }) {
  const { large } = useWordSize();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${undatedWords(count, noun)}. Give them dates`}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.pile, large && styles.pileLarge, { opacity: pressed ? 0.6 : 1 }]}>
      {(count > 2 ? [2, 1, 0] : count > 1 ? [1, 0] : [0]).map((depth) => (
        <View
          key={depth}
          style={[
            styles.pileCard,
            large && { height: 'auto', bottom: -depth * 4 },
            { top: depth * 4, left: depth * 3, right: -depth * 3, transform: [{ rotate: `${depth * 0.7 - 0.4}deg` }] },
          ]}
        />
      ))}
      <Sketch mark="box" color={colors.faint} strokeWidth={1} seed={12} />
      <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.pileText}>
        {undatedWords(count, noun)}
      </Text>
      <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.pileAction}>
        Stamp
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  body: { flex: 1, flexDirection: 'row' },
  side: { flexGrow: 0, width: 350, borderRightWidth: 1, borderRightColor: colors.rule },
  sideInner: { gap: space.xl },
  head: { gap: space.lg, paddingTop: space.xs, paddingBottom: space.xl },
  headGap: { height: space.lg },
  column: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  piece: { position: 'absolute', left: 0, right: 0 },
  toToday: {
    position: 'absolute',
    alignSelf: 'center',
    minHeight: minTouch,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    backgroundColor: colors.highlighter,
    borderRadius: 3,
    boxShadow: '1px 4px 10px rgba(60,48,24,0.3)',
  },
  toTodayText: { fontFamily: font.inter.semibold, fontSize: 14, color: colors.ink },
  pile: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, paddingHorizontal: space.lg, marginRight: 6 },
  pileLarge: { paddingVertical: space.sm, marginBottom: space.sm },
  pileCard: {
    position: 'absolute',
    height: 52,
    backgroundColor: colors.card,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: colors.rule,
  },
  pileText: { flex: 1, fontFamily: font.inter.medium, fontSize: 15, lineHeight: 20, color: colors.ink },
  pileAction: {
    fontFamily: font.inter.semibold,
    fontSize: 14,
    color: colors.ink,
    textDecorationLine: 'underline',
    textDecorationColor: colors.faint,
  },
  blank: { flex: 1, justifyContent: 'center', alignSelf: 'center', maxWidth: 420, padding: space.xl, gap: space.md },
  blankTitle: { fontFamily: font.inter.bold, fontSize: 28, lineHeight: 34, color: colors.ink },
  blankText: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 24, color: colors.pencil },
});
