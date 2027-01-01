import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';

import { paper } from './palette';
import { project } from './range/eye';
import { namesInView, type Named } from './range/find';
import { metresOf, type Range } from './range/model';
import { useMoved, type Flight } from './useFlight';

interface Props {
  range: Range | null;
  flight: Flight;
  items: ReadonlyMap<string, ItemView>;
  /** The one whose card is up: always named. */
  must: string | null;
  /** Names are written between these, and no more than this many at once. */
  top: number;
  bottom: number;
  right?: number;
  /** Where a card stands over the picture. */
  clear?: { x0: number; x1: number; y0: number; y1: number } | null;
  most: number;
}

const MAX_W = 168;
/** As wide as a height is, for a top with a name as short as K2. */
const LEAST_W = 56;
const TAG_H = 30;
const widthFor = (title: string, text: number) => Math.min(MAX_W, Math.max(62, title.length * 6.9 + 18)) * text;

/**
 * The names of the nearest great tops, on paper tags that ride above them as
 * the eye moves and are changed for others as those come nearer.
 */
export const Names = memo(function Names({ range, flight, items, must, top, bottom, right, clear, most }: Props) {
  const moved = useMoved(flight);
  const text = grown(useWindowDimensions().fontScale, PAINTED);
  const favoured = useMemo(() => {
    const out = new Set<string>();
    for (const [id, item] of items) if (item.status === 'done' || item.shortlisted) out.add(id);
    return out;
  }, [items]);

  const named = useMemo(() => {
    if (!range || !moved || most <= 0) return [];
    return namesInView(range, moved, flight.lens, {
      widthOf: (id) => widthFor(items.get(id)?.title ?? '', text),
      tall: TAG_H * text,
      must,
      favoured,
      top,
      bottom,
      right,
      clear,
      most,
    });
  }, [range, flight.lens, items, must, favoured, top, bottom, right, clear, most, moved, text]);

  // They roll with the picture, about the horizon, as it banks into a turn.
  const { bank, horizon, lens } = flight;
  const roll = useAnimatedStyle(() => {
    const down = horizon.get() - lens.height / 2;
    return { transform: [{ translateY: down }, { rotate: `${bank.get()}deg` }, { scale: 1 + Math.abs(bank.get()) * 0.012 }, { translateY: -down }] };
  });

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, roll]} aria-hidden importantForAccessibility="no-hide-descendants">
      {named.map((one) => {
        const item = items.get(one.id);
        return item ? <Name key={one.id} at={one} item={item} text={text} flight={flight} chosen={one.id === must} /> : null;
      })}
    </Animated.View>
  );
});

const Name = memo(function Name({ at, item, text, flight, chosen }: { at: Named; item: ItemView; text: number; flight: Flight; chosen: boolean }) {
  const { x, z, zoom, horizon, drop, lens } = flight;
  const { across, depth, heightM, lift } = at;
  const width = widthFor(item.title, text);
  const tall = TAG_H * text;
  const seen = useSharedValue(0);
  useEffect(() => {
    seen.set(withTiming(1, { duration: 240 }));
  }, [seen]);

  const style = useAnimatedStyle(() => {
    const spot = project({ x: x.get(), z: z.get(), zoom: zoom.get(), horizon: horizon.get(), drop: drop.get() }, lens.focal, lens.width, across, depth, heightM);
    return {
      opacity: seen.get() * Math.min(1, spot.shown * 1.4),
      transform: [{ translateX: Math.round(spot.x - width / 2) }, { translateY: Math.round(spot.y - lift - tall) }],
    };
  });

  const done = item.status === 'done';
  const metres = metresOf(item);
  return (
    <Animated.View style={[styles.name, { width }, style]}>
      <View style={[styles.tag, { height: tall, minWidth: LEAST_W * text, maxWidth: MAX_W * text }, done && styles.tagDone, chosen && styles.tagChosen]}>
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.title, chosen && styles.titleChosen]}>{item.title}</Text>
        {metres ? <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.metres, chosen && styles.metresChosen]}>{metres} m</Text> : null}
      </View>
      <View style={[styles.leader, { height: lift - 2 }]} />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  name: { position: 'absolute', left: 0, top: 0, alignItems: 'center' },
  tag: {
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, borderRadius: 2,
    backgroundColor: 'rgba(243,236,218,0.93)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(16,28,29,0.45)',
  },
  tagDone: { borderBottomWidth: 2, borderBottomColor: paper.gold },
  tagChosen: { backgroundColor: paper.ink, borderColor: paper.ink },
  title: { fontFamily: font.sofia.bold, fontSize: 12.5, lineHeight: 14, letterSpacing: 0.9, textTransform: 'uppercase', color: paper.ink },
  titleChosen: { color: paper.sheet },
  metres: { fontFamily: font.dmMono.medium, fontSize: 9.5, lineHeight: 11, color: paper.soft, letterSpacing: -0.2 },
  metresChosen: { color: paper.goldWash },
  leader: { width: 1, backgroundColor: 'rgba(16,28,29,0.6)' },
});
