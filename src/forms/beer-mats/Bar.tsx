import { memo, useCallback, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type FlatList } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, type AnimatedRef, type SharedValue } from 'react-native-reanimated';

import type { ItemId } from '@/core';
import { font } from '@/theme/fonts';

import type { BoardSlot } from '../engines/board';
import { Plate } from './Brass';
import { stainSheet } from './draw/fittings';
import { widthOf } from './fitText';
import type { BarRow } from './lay';
import { Mat } from './Mat';
import type { Metrics, Rect } from './metrics';
import { C } from './palette';
import { Printed, Words } from './Printed';
import { seededFrom } from './seed';
import type { Hand } from './useFlipping';
import { PLANK, Wood } from './Wood';
import type { BarWords } from './wording';

export interface MatHandlers {
  onPressIn(slot: BoardSlot): void;
  onPressOut(): void;
  onPress(slot: BoardSlot): void;
  onFlip(slot: BoardSlot): void;
  onLand(rect: Rect): void;
  onSettled(slot: BoardSlot): void;
}

export interface BarProps {
  list: AnimatedRef<FlatList<BarRow>>;
  rows: BarRow[];
  /** Bare wood after the last of them. */
  tail: number;
  scrollY: SharedValue<number>;
  metrics: Metrics;
  wording: BarWords;
  hand: Hand | null;
  awayId: ItemId | null;
  mats: MatHandlers;
  /** Chalked on the wood above everything. */
  chalked: ReactNode;
  lead: number;
  /** The row to open on. */
  first?: number;
  /** Nothing past the end of the bar in front of you yet: that is still being painted. */
  near: boolean;
  /** Nothing may slide while the light is running or a mat is in the air. */
  held: boolean;
  onScroll: ReturnType<typeof import('react-native-reanimated').useAnimatedScrollHandler>;
}

/** The bar top, going away from you: as long as it needs to be for the mats on it. */
export function Bar({ list, rows, tail, scrollY, metrics: m, wording, hand, awayId, mats, chalked, lead, first, near, held, onScroll }: BarProps) {
  const reduced = useReducedMotion();
  const planks = Math.max(6, Math.ceil(m.stage.h / PLANK));
  const turn = planks * PLANK;
  // The timber goes by with the mats and comes round again, a whole number of planks later.
  const timber = useAnimatedStyle(() => {
    const y = scrollY.get();
    return { transform: [{ translateY: -(((y % turn) + turn) % turn) }] };
  });
  const renderItem = useCallback(
    ({ item: row }: { item: BarRow }) => {
      const has = (id: ItemId | null | undefined) => id != null && row.mats.some(({ slot }) => slot.id === id);
      return <Row row={row} metrics={m} wording={wording} hand={has(hand?.id) ? hand : null} awayId={has(awayId) ? awayId : null} mats={mats} />;
    },
    [awayId, hand, m, mats, wording],
  );
  return (
    <View style={[styles.stage, { top: m.stage.y, height: m.stage.h + 14 }]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, timber]}>
        <Wood width={m.width} height={m.stage.h + 14 + turn} planks={planks} />
      </Animated.View>
      <Animated.View entering={reduced ? undefined : FadeIn.duration(200)} style={StyleSheet.absoluteFill}>
        <Animated.FlatList
          ref={list}
          data={rows}
          keyExtractor={(row) => row.key}
          renderItem={renderItem}
          getItemLayout={(_, index) => ({ length: rows[index].height, offset: rows[index].top, index })}
          ListHeaderComponent={<View style={{ height: lead }}>{chalked}</View>}
          ListFooterComponent={<View style={{ height: tail }} />}
          initialScrollIndex={first}
          // The rest follow in turns of their own, so that opening is not one long wait.
          initialNumToRender={3}
          maxToRenderPerBatch={1}
          updateCellsBatchingPeriod={16}
          windowSize={near ? 1 : 3}
          // A mat turning over hops out of its own row.
          removeClippedSubviews={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          scrollEnabled={!held}
          showsVerticalScrollIndicator={false}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

interface RowProps {
  row: BarRow;
  metrics: Metrics;
  wording: BarWords;
  hand: Hand | null;
  awayId: ItemId | null;
  mats: MatHandlers;
}

/**
 * On the web, one row's insides cannot move anything outside it. Said out loud,
 * a row that comes in or goes does not have the whole list laid out again.
 */
const ALONE = Platform.OS === 'web' ? ({ contain: 'layout style' } as object) : undefined;

const Row = memo(function Row({ row, metrics: m, wording, hand, awayId, mats }: RowProps) {
  if (row.name) return <View style={{ height: row.height }}><LotName {...row.name} metrics={m} /></View>;
  return (
    <View style={[{ height: row.height }, ALONE]}>
      <Stain at={row.key} metrics={m} height={row.height} />
      {row.mats.map(({ slot, rect }) => (
        <Mat
          key={slot.id}
          slot={slot}
          rect={rect}
          rowTop={row.top}
          wording={wording}
          hand={hand?.id === slot.id ? hand : null}
          away={awayId === slot.id}
          {...mats}
        />
      ))}
    </View>
  );
});

/** What the mats below have in common: chalked on the wood, or on brass let into it. */
function LotName({ title, tally, hand, before, metrics: m }: { title: string; tally: string; hand: 'chalk' | 'brass'; before?: string; metrics: Metrics }) {
  if (hand === 'chalk') {
    return (
      <View accessible accessibilityRole="header" accessibilityLabel={[title, tally].filter(Boolean).join(', ')} style={styles.chalkRow}>
        <Words style={[styles.chalk, { fontSize: 24 * m.grown, lineHeight: 26 * m.grown }]}>{title}</Words>
        {tally ? <Words style={[styles.chalkTally, { fontSize: 20 * m.grown, lineHeight: 24 * m.grown }]}>{tally}</Words> : null}
        <View style={styles.chalkLine} />
      </View>
    );
  }
  const size = Math.max(16, Math.min(16 * m.grown, (m.width * 0.6 - 28) / Math.max(1, widthOf(title, 1, 0.05))));
  const w = Math.min(m.width * 0.6, Math.round(widthOf(title, size, 0.05)) + 28);
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={[before, title, tally].filter(Boolean).join(', ')} style={styles.brassRow}>
      {before ? <Words style={[styles.chalk, { fontSize: 24 * m.grown, lineHeight: 28 * m.grown }]}>{before}</Words> : null}
      <Plate width={w} height={Math.round(26 * m.grown)} tone="tarnished">
        <Words numberOfLines={1} style={[styles.brass, { fontSize: size, lineHeight: (size * 19) / 16 }]}>{title}</Words>
      </Plate>
      <View style={styles.inlay} />
      <Words style={[styles.brassTally, { fontSize: 19 * m.grown, lineHeight: 23 * m.grown }]}>{tally}</Words>
    </View>
  );
}

/** The ring of a wet glass on the wood, by some of the rows. */
function Stain({ at, metrics: m, height }: { at: string; metrics: Metrics; height: number }) {
  const random = seededFrom(`${at}/stain`);
  if (random() > 0.6) return null;
  const size = Math.round(m.mat * 0.74);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Printed sheet={stainSheet(size, Math.floor(random() * 3))} x={random() * m.width - size * 0.4} y={(random() - 0.3) * height * 0.7} opacity={0.4 + random() * 0.45} />
    </View>
  );
}

/** Rings on a bar with no mats to go between. */
export function Stains({ metrics: m, index }: { metrics: Metrics; index: number }) {
  const random = seededFrom(`stains${index}`);
  const size = Math.round(m.mat * 0.74);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {[0, 1, 2, 3].map((i) => (
        <Printed key={i} sheet={stainSheet(size, i % 3)} x={random() * m.width - size * 0.4} y={m.stage.y + ((i + random()) / 4) * (m.stage.h - size * 0.5)} opacity={0.45 + random() * 0.5} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { position: 'absolute', left: 0, right: 0, overflow: 'hidden', backgroundColor: C.wood },
  chalkRow: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 14, paddingBottom: 3, gap: 8 },
  chalk: { fontFamily: font.caveat.bold, color: C.chalk },
  chalkTally: { fontFamily: font.caveat.bold, color: C.chalk },
  chalkLine: { position: 'absolute', left: 12, right: 14, bottom: 1, height: 1.8, borderRadius: 1, backgroundColor: C.chalk, opacity: 0.55, transform: [{ rotate: '-0.35deg' }] },
  brassRow: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 9 },
  brass: { fontFamily: font.barlow.bold, letterSpacing: 0.8, textTransform: 'uppercase', color: '#FFF3D2' },
  // A strip of brass let into the wood.
  inlay: { flex: 1, height: 3, backgroundColor: '#A98338', borderTopWidth: 1, borderTopColor: '#5C4313', borderBottomWidth: 0.8, borderBottomColor: '#E7C873' },
  brassTally: { fontFamily: font.caveat.bold, color: C.chalk },
});
