import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import type { Interest } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { Lined } from '../Lined';
import { InterestSticker } from '../onboarding/InterestSticker';
import { useLarger, wholeWords } from '../shell/larger';
import { PencilButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { topicColour } from './look';
import { inRows, topicsFor } from './words';

const GAP = 10;
const NAME = 15;
/** What a tile keeps clear on each side of its name and picture. */
const LEFT = 13;
const RIGHT = 8;
/** How many are shown on a phone before the rest are asked for. */
const FIRST = 10;

/** How many tiles stand side by side: always a number that every topic divides into. */
function tilesAcross(width: number, k: number): number {
  const fit = Math.floor((width + GAP) / ((width >= 560 ? 164 : 136) * k));
  return [6, 4, 3, 2].find((count) => count <= fit) ?? 1;
}

/** Every topic, each in its own colour with its own picture. Yours come first. */
export function Topics({ width, mine, onOpen }: { width: number; mine: readonly string[]; onOpen: (topic: string) => void }) {
  const { k } = useLarger();
  const [all, setAll] = useState(false);
  const topics = topicsFor(mine);
  const across = tilesAcross(width, k);
  const shown = all || across > 2 ? topics : topics.slice(0, FIRST);
  const tile = (width - GAP * (across - 1)) / across;
  return (
    <View style={styles.all}>
      {inRows(shown, across).map((row) => (
        <View key={row[0]!.id} style={styles.row}>
          {row.map((topic) => <Tile key={topic.id} topic={topic} width={tile} sticker={tile / k < 150 ? 40 : 58} onOpen={onOpen} />)}
        </View>
      ))}
      {across <= 2 ? (
        <PencilButton label={all ? 'Show fewer topics' : `Show all ${topics.length} topics`} onPress={() => setAll(!all)} style={styles.more} />
      ) : null}
    </View>
  );
}

function Tile({ topic, width, sticker, onOpen }: { topic: Interest; width: number; sticker: number; onOpen: (topic: string) => void }) {
  const reduced = useReducedMotion();
  const { k, lines } = useLarger();
  const size = wholeWords(topic.name, NAME * k, width - LEFT - RIGHT - 4 - sticker, 0.6);
  const press = useSharedValue(0);
  const picture = useAnimatedStyle(() => ({ transform: [{ rotate: `${-5 - press.get() * 7}deg` }, { scale: 1 + press.get() * 0.1 }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={topic.name}
      accessibilityHint="Shows the lists in this topic"
      onPressIn={() => {
        haptic.tap();
        if (!reduced) press.set(withTiming(1, { duration: 140 }));
      }}
      onPressOut={() => press.set(withSpring(0, { damping: 13, stiffness: 190 }))}
      onPress={() => onOpen(topic.id)}
      style={({ pressed }) => [styles.tile, { width, backgroundColor: topicColour(topic.id), opacity: reduced && pressed ? 0.7 : 1 }]}>
      <Lined style={[styles.name, { fontSize: size, lineHeight: size * 1.27 }]} numberOfLines={lines(3)} allowFontScaling={false}>{topic.name}</Lined>
      <Animated.View style={picture}><InterestSticker id={topic.id} size={sticker} /></Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  all: { gap: GAP },
  row: { flexDirection: 'row', gap: GAP },
  tile: { minHeight: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4, borderRadius: 10, paddingLeft: LEFT, paddingRight: RIGHT, paddingVertical: 7 },
  name: { flex: 1, minWidth: 0, fontFamily: font.inter.semibold, letterSpacing: -0.2, color: colors.ink },
  more: { marginTop: space.xs },
});
