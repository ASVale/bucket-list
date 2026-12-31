import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';

import { SheetImage } from '../shared/SheetImage';
import { swing, useClubhouse } from './clubhouse';
import { rowsOf } from './draw/knit';
import { labelSheet } from './draw/paper';
import { knobSheet } from './draw/room';
import { flatSheet, fringeOf, fringeSheet, hangingSheet, LABEL } from './draw/scarves';
import { RAIL } from './metrics';
import { C } from './palette';
import { weave, type Look } from './pattern';
import { labelDate, longDate } from './wording';

/** Where its date is sewn on: just above the bars at the bottom, wherever this pattern's are. */
function labelTop(look: Look, w: number, length: number): number {
  const rows = rowsOf({ w, length });
  return Math.round(((weave(look, rows, LABEL).to + 7) / rows) * length);
}

export function DateLabel({ date, w, scale = 1 }: { date: string; w: number; scale?: number }) {
  const h = Math.round(13.5 * scale);
  return (
    <View style={{ width: w, height: h }}>
      <SheetImage sheet={labelSheet(w, h)} />
      <Text allowFontScaling={false} numberOfLines={1} style={[styles.date, { fontSize: 10.5 * scale, lineHeight: h }]}>{date}</Text>
    </View>
  );
}

/** A scarf over its hook, from the fold down. */
export const HungScarf = memo(function HungScarf({ item, along = 0, still }: { item: ItemView; along?: number; still?: boolean }) {
  const { m, lookOf, face, gust } = useClubhouse();
  const { w, length } = m.scarf;
  const look = lookOf(item);
  const top = useMemo(() => labelTop(look, w, length), [look, w, length]);
  const body = useAnimatedStyle(() => {
    const now = gust.value;
    return { transform: [{ rotate: `${still ? 0 : swing(now, along, 2.1)}deg` }] };
  });
  const tassels = useAnimatedStyle(() => {
    const now = gust.value;
    return { transform: [{ rotate: `${still ? 0 : swing(now, along, 6, 1)}deg` }] };
  });
  const date = labelDate(item.doneAt);
  const long = fringeOf(w);
  return (
    <Animated.View style={[{ width: w, height: length + long, transformOrigin: 'top center' }, body]}>
      <Animated.View style={[styles.at, { top: length - 2, width: w, height: long, transformOrigin: 'top center' }, tassels]}>
        <SheetImage sheet={fringeSheet(look, w, long)} />
      </Animated.View>
      {face ? <SheetImage sheet={hangingSheet(look, w, length, face)} /> : <View style={[styles.at, { width: w, height: length, backgroundColor: look.a }]} />}
      {date ? <View style={[styles.at, { left: 3, top }]}><DateLabel date={date} w={w - 6} /></View> : null}
    </Animated.View>
  );
});

export const ScarfCell = memo(function ScarfCell({ item, along, out }: { item: ItemView; along: number; out: boolean }) {
  const { m, words, ready, take } = useClubhouse();
  const { cell, w, length } = m.scarf;
  const been = longDate(item.doneAt);
  const label = [
    item.title, item.subtitle, [words.been, been].filter(Boolean).join(' '), item.score === undefined ? null : `${item.score.toFixed(1)} out of 10`,
    item.visits?.length ? `and ${item.visits.length} more since` : null, item.picture ? 'has a picture' : null, 'Pull it off the rail',
  ].filter(Boolean).join('. ');
  return (
    <View style={{ width: cell, alignItems: 'center' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPressIn={() => ready(item)}
        onPress={(event) => take(item, event, 'scarf')}
        style={({ pressed }) => ({ marginTop: RAIL.hook, width: w, height: length + fringeOf(w), opacity: out ? 0 : 1, transform: [{ translateY: pressed ? 2 : 0 }] })}>
        <HungScarf item={item} along={along} />
      </Pressable>
      <View pointerEvents="none" style={[styles.at, { left: cell / 2 - 5.5, top: RAIL.hook - 5 }]}>
        <SheetImage sheet={knobSheet()} />
      </View>
    </View>
  );
});

/** Held out flat, the whole of it. */
export function FlatScarf({ look, length, w, sag = 0, first }: { look: Look; length: number; w: number; sag?: number; first?: boolean }) {
  const { face } = useClubhouse();
  if (!face) return <View style={{ width: length, height: w + sag }} />;
  return (
    <View style={{ width: length, height: w + sag }}>
      <SheetImage sheet={flatSheet(look, Math.round(length), w, sag, face)} first={first} />
    </View>
  );
}

const styles = StyleSheet.create({
  at: { position: 'absolute' },
  date: { fontFamily: font.barlow.bold, color: C.ink, textAlign: 'center', letterSpacing: 0.2, includeFontPadding: false },
});
