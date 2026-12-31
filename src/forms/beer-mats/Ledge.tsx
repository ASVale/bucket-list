import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import type { Collection, Stats } from '@/core';
import { font } from '@/theme/fonts';

import { ChromeButton } from '../shared/ChromeButton';
import { haptic } from '../shared/haptics';
import type { FormTabs } from '../shared/tabs';
import { Plate } from './Brass';
import { Clips } from './Clips';
import { fitText, typed } from './fitText';
import type { Stop } from './lay';
import type { Metrics } from './metrics';
import { C } from './palette';
import { Words } from './Printed';
import { Wood } from './Wood';

export interface LedgeProps {
  collection: Collection;
  stats: Stats;
  tabs: FormTabs;
  /** A mat is in the air, so the tabs wait. */
  busy: boolean;
  /** The lots of mats down the bar, and which of them is passing under the ledge. */
  stops: readonly Stop[];
  at: number;
  metrics: Metrics;
  onBack(): void;
  onAdd(): void;
  onTurnOver(): void;
  onStop(index: number): void;
}

/**
 * The raised back of the bar: the pub sign in brass, the two hand pumps that are
 * the tabs, and a plaque for each part of town. It stays put while the bar goes
 * by beneath it.
 */
export function Ledge({ collection, stats, tabs, busy, stops, at, metrics: m, onBack, onAdd, onTurnOver, onStop }: LedgeProps) {
  const plateW = m.plate.w;
  const one = fitText(collection.title, { width: plateW - 46, maxLines: 1, max: (m.compact ? 23 : 25) * m.grown, min: 15 });
  const title = one.lines[0]?.endsWith('…')
    ? fitText(collection.title, { width: plateW - 40, maxLines: 2, max: 14 * m.grown, min: 10 }) : one;
  const { wording } = collection;
  const said =
    stats.total === 0
      ? 'nothing on the bar yet'
      : stats.todo === 0
        ? `all ${stats.total} ${wording.done}`
        : `${stats.done} of ${stats.total} ${wording.done} · ${stats.todo} to go`;
  // On a narrow sign, the first half of it: the pumps say how many are left.
  const line = said.length * 11 * 0.62 > plateW - 24 ? said.split(' · ')[0] : said;
  const small = typed(line, 11, plateW - 24, m.grown);
  return (
    <View style={[styles.ledge, { height: m.ledge }]}>
      <View style={[StyleSheet.absoluteFill, styles.clip]} pointerEvents="none">
        <Wood width={m.width} height={m.ledge} from={-420} late />
        <LinearGradient colors={['rgba(18,7,1,0.82)', 'rgba(24,10,3,0.52)', 'rgba(24,10,3,0.60)']} locations={[0, 0.7, 1]} style={StyleSheet.absoluteFill} />
        <View style={styles.arris} />
      </View>
      <LinearGradient pointerEvents="none" colors={['rgba(10,3,0,0.75)', 'rgba(10,3,0,0.28)', 'rgba(10,3,0,0)']} style={[styles.cast, { top: m.ledge }]} />

      <Clips tabs={tabs} metrics={m} still={busy} />
      <ChromeButton kind="back" onPress={onBack} color={C.cream} style={[styles.back, { top: m.plate.y + (m.plate.h - 40) / 2 }]} />
      <ChromeButton kind="add" onPress={onAdd} color={C.cream} style={[styles.add, { top: m.plate.y + (m.plate.h - 40) / 2 }]} />
      <ChromeButton kind="flip" onPress={onTurnOver} color={C.cream} style={[styles.over, { top: m.plate.y + (m.plate.h - 40) / 2 }]} />
      <View style={{ position: 'absolute', top: m.plate.y, left: m.plate.x }}>
        <Plate width={plateW} height={m.plate.h} screws>
          <Words
            accessibilityRole="header"
            numberOfLines={2}
            style={[styles.title, { fontSize: title.size, lineHeight: title.size * 1.04, letterSpacing: title.size * 0.06 }]}>
            {title.lines.join('\n')}
          </Words>
          <Words numberOfLines={1} style={[styles.count, { fontSize: small, lineHeight: (small * 14) / 11 }]}>
            {line}
          </Words>
        </Plate>
      </View>
      {m.plaques.h > 0 && stops.length > 1 ? <Plaques stops={stops} active={at} metrics={m} onStop={onStop} /> : null}
    </View>
  );
}

const GAP = 5;
const SIDE = 8;
const ACTIVE = 1.7;

/** Where on the bar you are, and the way to anywhere else on it. */
function Plaques({ stops, active, metrics: m, onStop }: { stops: readonly Stop[]; active: number; metrics: Metrics; onStop(index: number): void }) {
  const scroller = useRef<ScrollViewInstance>(null);
  const room = Math.min(m.width, 660) - SIDE * 2 - GAP * (stops.length - 1);
  // Shared out if they all fit; otherwise a readable size, and the row slides.
  const share = Math.floor(room / (stops.length - 1 + ACTIVE));
  const small = share < 56 * m.grown ? Math.round(74 * m.grown) : Math.min(Math.round(130 * m.grown), share);
  const big = Math.floor(small * ACTIVE);
  const total = small * (stops.length - 1) + big + GAP * (stops.length - 1) + SIDE * 2;
  const overflows = total > m.width + 1;

  useEffect(() => {
    if (!overflows) return;
    scroller.current?.scrollTo({ x: Math.max(0, active * (small + GAP) - (m.width - big) / 2), animated: true });
  }, [active, big, m.width, overflows, small]);

  return (
    <ScrollView
      ref={scroller}
      horizontal
      scrollEnabled={overflows}
      showsHorizontalScrollIndicator={false}
      style={[styles.plaques, { top: m.plaques.y - 7, height: Math.max(44, m.plaques.h + 14) }]}
      contentContainerStyle={[styles.row, { minWidth: m.width }]}>
      {stops.map((stop, index) => {
        const on = index === active;
        const width = on ? big : small;
        // "3 of 14" is "3/14" on something this small.
        const count = stop.tally.replace(' of ', '/');
        const fitted = fitText(stop.title, { width: width - (on ? count.length * 6.4 * m.grown + 20 : 9), maxLines: 1, max: 15.5 * m.grown, min: 9.5 });
        return (
          <Pressable
            key={stop.key}
            accessibilityRole="button"
            aria-current={on ? 'location' : undefined}
            accessibilityLabel={`${stop.title}, ${stop.tally}`}
            accessibilityHint="Goes to it on the bar"
            style={styles.tab}
            onPress={() => {
              haptic.tap();
              onStop(index);
            }}>
            <Plate width={width} height={m.plaques.h} tone={on ? 'polished' : 'tarnished'}>
              <View style={styles.plaque}>
                <Words numberOfLines={1} style={[styles.area, { fontSize: fitted.size }, !on && styles.dull]}>
                  {fitted.lines[0]}
                </Words>
                {on ? <Words style={[styles.tally, { fontSize: 10 * m.grown }]}>{count}</Words> : null}
              </View>
            </Plate>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // First, so that it is read before the bar; over it all the same.
  ledge: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: 1 },
  clip: { overflow: 'hidden', backgroundColor: C.woodDeep },
  arris: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(214,158,96,0.34)', borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.5)' },
  cast: { position: 'absolute', left: 0, right: 0, height: 20 },
  back: { position: 'absolute', left: 8 },
  add: { position: 'absolute', right: 48 },
  over: { position: 'absolute', right: 8 },
  title: {
    textAlign: 'center',
    fontFamily: font.barlow.bold,
    textTransform: 'uppercase',
    color: C.engraved,
    textShadowColor: 'rgba(255,246,210,0.7)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 0,
  },
  count: { fontFamily: font.mono.medium, color: C.engraved },
  plaques: { position: 'absolute', left: 0, right: 0 },
  row: { justifyContent: 'center', gap: GAP, paddingHorizontal: SIDE },
  // The plate is 27 to 30 deep; the touch takes in the wood around it.
  tab: { minHeight: 44, paddingVertical: 7 },
  plaque: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  area: { fontFamily: font.barlow.bold, textTransform: 'uppercase', letterSpacing: 0.4, color: C.engraved },
  dull: { color: '#FFF3D2' },
  tally: { fontFamily: font.mono.bold, color: C.engraved },
});
