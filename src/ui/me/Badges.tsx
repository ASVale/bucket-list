import { useRouter } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BADGES, nextUp } from '@/core/rewards';
import { haptic } from '@/forms/shared/haptics';
import { useRewards } from '@/state/rewards';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';

import { useLayout } from '../layout';
import { Award, Badge, LevelObject } from '../rewards/art';
import { CellLabel } from '../rewards/BadgeCell';
import { BADGE_TOPICS, TOPIC_NAMES } from '../rewards/words';
import { Sketch } from '../sketch/Sketch';
import { BackButton, useBack } from '../social/bits';
import { useLarger } from '../shell/larger';
import { colors, minTouch, space } from '../tokens';
import { badgeRows, spoken, type Cell, type Row, type Show } from './badgeRows';
import { sage, SagePaper } from './look';
import { detailPath, TrophyDetail } from './TrophyDetail';

const FILTERS: readonly { id: Show; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'earned', label: 'Earned' },
  { id: 'started', label: 'Under way' },
  ...BADGE_TOPICS.map((topic) => ({ id: topic, label: TOPIC_NAMES[topic] })),
];

/** Every badge and award, in groups by what they are for. On a wide screen, what you pick is shown beside them. */
export function Badges() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const back = useBack('/me');
  const { width: screen, gutter } = useLayout();
  const hydrated = useStore((state) => state.hydrated);
  const state = useRewards();
  const { k, big } = useLarger();
  const [show, setShow] = useState<Show>('all');
  const [picked, setPicked] = useState<string | null>(null);

  const beside = screen >= 900;
  const side = beside ? (screen >= 1100 ? 390 : 340) : 0;
  const width = Math.min(screen - insets.left - insets.right - gutter * 2 - (beside ? side + 32 : 0), 900);
  const across = Math.max(big ? 2 : 3, Math.min(7, Math.floor(width / (112 * k))));
  const rows = useMemo(() => badgeRows(state, show, across), [state, show, across]);
  // With nothing in it yet, what is nearest is shown instead of what is newest.
  const nearest = useMemo(() => (state.counts.badges === 0 ? nextUp(state, 5).find(({ kind }) => kind === 'badge') : undefined), [state]);
  const chosen = picked ?? (beside ? state.unlocks.filter(({ kind }) => kind === 'badge').sort((a, b) => (b.at ?? 0) - (a.at ?? 0))[0]?.refId ?? nearest?.refId ?? 'level-1' : null);

  const pick = useCallback(
    (cell: Cell) => {
      haptic.tap();
      if (beside) setPicked(cell.id);
      else router.push(detailPath(cell.id));
    },
    [beside, router],
  );

  const list = (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.key}
      renderItem={({ item }) => (
        <View style={[styles.centre, { width }]}>
          <BadgeRow row={item} across={across} width={width} onPick={pick} picked={beside ? chosen : null} />
        </View>
      )}
      // Rows are made as they come into view: there are over a hundred drawings here.
      initialNumToRender={6}
      windowSize={5}
      maxToRenderPerBatch={4}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: insets.bottom + space.xxxl }}
      ListHeaderComponent={
        <View style={[styles.centre, { width, paddingTop: insets.top + space.sm }]}>
          <BackButton onPress={back} label="Me" />
          <Text style={styles.title} accessibilityRole="header">Badges</Text>
          <Text style={styles.line}>
            {nearest
              ? `${BADGES.length} badges and ${state.awards.length} awards to earn. Tick things off and they turn up by themselves.`
              : `${state.counts.badges} of ${BADGES.length} badges, ${state.counts.awards} of ${state.awards.length} awards earned. The plain ones are still to come.`}
          </Text>
          {nearest && !beside ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Nearest: ${nearest.name}. ${nearest.how}`}
              onPress={() => {
                haptic.tap();
                router.push(detailPath(nearest.refId));
              }}
              style={({ pressed }) => [styles.nearest, { opacity: pressed ? 0.75 : 1 }]}>
              <Badge id={nearest.refId} tier={1} size={58} state="blind" />
              <View style={styles.fillRow}>
                <Text style={styles.tally}>Nearest</Text>
                <Text style={styles.nearestName}>{nearest.name}</Text>
                <Text style={styles.headLine}>{nearest.how}</Text>
              </View>
            </Pressable>
          ) : null}
          <Filters show={show} onShow={setShow} wrap={width > 560 || big} />
        </View>
      }
    />
  );

  return (
    <View style={styles.fill}>
      <SagePaper />
      {!hydrated ? null : beside ? (
        <View style={[styles.fill, styles.row, { paddingLeft: insets.left + gutter, paddingRight: insets.right + gutter }]}>
          <View style={{ width }}>{list}</View>
          <ScrollView
            style={{ width: side, flexGrow: 0 }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: insets.top + 56, paddingBottom: insets.bottom + space.xxl, paddingHorizontal: 10 }}>
            {chosen ? <TrophyDetail key={chosen} id={chosen} onLevel={(n) => setPicked(`level-${n}`)} /> : null}
          </ScrollView>
        </View>
      ) : (
        list
      )}
    </View>
  );
}

function Filters({ show, onShow, wrap }: { show: Show; onShow: (show: Show) => void; wrap: boolean }) {
  const words = FILTERS.map(({ id, label }) => {
    const on = id === show;
    return (
      <Pressable
        key={id}
        accessibilityRole="tab"
        aria-selected={on}
        accessibilityLabel={label}
        onPress={() => {
          if (!on) haptic.step();
          onShow(id);
        }}
        style={({ pressed }) => [styles.filter, { opacity: pressed ? 0.6 : 1 }]}>
        {on ? <Sketch mark="swipe" color={colors.highlighter} seed={label.length} style={styles.swipe} /> : null}
        <Text style={[styles.filterText, on && styles.filterOn]}>{label}</Text>
      </Pressable>
    );
  });
  if (wrap) return <View style={[styles.filters, styles.wrap]} accessibilityRole="tablist">{words}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={styles.filterScroll} contentContainerStyle={styles.filters}>
      {words}
    </ScrollView>
  );
}

const BadgeRow = memo(function BadgeRow({ row, across, width, onPick, picked }: {
  row: Row; across: number; width: number; onPick: (cell: Cell) => void; picked: string | null;
}) {
  const state = useRewards();
  if (row.type === 'empty') return <Text style={styles.empty}>Nothing here just yet.</Text>;
  if (row.type === 'head') {
    return (
      <View style={styles.head}>
        <View style={styles.headRow}>
          <Text style={styles.headName} accessibilityRole="header">{row.name}</Text>
          <Text style={styles.tally}>{row.tally}</Text>
        </View>
        <Text style={styles.headLine}>{row.line}</Text>
        <View style={styles.track} aria-hidden>
          {row.part ? <View style={[styles.filled, { width: `${row.part * 100}%` }]} /> : null}
        </View>
      </View>
    );
  }
  const room = width / across;
  const size = Math.min(96, room - 20);
  return (
    <View style={styles.cells}>
      {row.cells.map((cell) => (
        <Pressable
          key={cell.key}
          accessibilityRole="button"
          accessibilityLabel={spoken(cell, state)}
          onPress={() => onPick(cell)}
          style={({ pressed }) => [styles.cell, { width: room, opacity: pressed ? 0.7 : 1 }]}>
          {cell.kind === 'badge' ? (
            <Badge id={cell.id} tier={cell.tier} size={size} state={cell.state} />
          ) : cell.kind === 'award' ? (
            <Award id={cell.id} size={size} state={cell.state === 'earned' ? 'earned' : 'blind'} />
          ) : (
            <LevelObject level={Number(cell.id.slice(6))} size={size} inked={cell.inked} />
          )}
          <CellLabel room={room - 10} note={cell.note} marked={cell.id === picked} muted={cell.state !== 'earned'}>{cell.name}</CellLabel>
        </Pressable>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: sage.paper },
  row: { flexDirection: 'row', gap: 32, justifyContent: 'center', backgroundColor: 'transparent' },
  centre: { alignSelf: 'center' },
  title: { fontFamily: font.inter.bold, fontSize: 34, lineHeight: 41, letterSpacing: -1, color: colors.ink },
  line: { fontFamily: font.inter.regular, fontSize: 15.5, lineHeight: 22, color: sage.pencil },
  nearest: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.card, borderRadius: 10, padding: space.md, marginTop: space.lg },
  nearestName: { fontFamily: font.inter.semibold, fontSize: 16.5, lineHeight: 22, color: colors.ink },
  fillRow: { flex: 1, minWidth: 0 },
  filterScroll: { marginTop: space.md, marginHorizontal: -8 },
  filters: { flexDirection: 'row' },
  wrap: { flexWrap: 'wrap', marginTop: space.md, marginLeft: -8 },
  filter: { minHeight: minTouch, paddingHorizontal: 11, justifyContent: 'center' },
  swipe: { top: 9, bottom: 9 },
  filterText: { fontFamily: font.inter.medium, fontSize: 15.5, lineHeight: 21, color: sage.pencil },
  filterOn: { color: colors.ink, fontFamily: font.inter.bold },
  head: { marginTop: 32, marginBottom: 12 },
  headRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: space.md },
  headName: { flexShrink: 1, fontFamily: font.inter.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.4, color: colors.ink },
  tally: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 20, color: colors.ink },
  headLine: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 20, color: sage.pencil },
  empty: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 23, color: sage.pencil, marginTop: space.xl },
  track: { height: 4, borderRadius: 2, backgroundColor: sage.rule, marginTop: 10, overflow: 'hidden' },
  filled: { height: 4, borderRadius: 2, backgroundColor: colors.tickGreen },
  cells: { flexDirection: 'row' },
  cell: { alignItems: 'center', paddingTop: space.sm, paddingBottom: space.md, paddingHorizontal: 5 },
});
