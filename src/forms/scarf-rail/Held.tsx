import { StyleSheet, Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { SheetImage } from '../shared/SheetImage';
import { swing, useClubhouse } from './clubhouse';
import { pinSheet } from './draw/room';
import { C } from './palette';
import { ownScarf, type Look } from './pattern';
import { Plate } from './Plate';
import { FlatScarf } from './Scarf';
import { shortDay, shortGroup } from './wording';

/** A scarf held up on the wall by two brass pins, bellying in the middle. */
export function PinnedScarf({ look, length, w, sag, out }: { look: Look; length: number; w: number; sag: number; out?: boolean }) {
  const { gust } = useClubhouse();
  const stir = useAnimatedStyle(() => {
    const now = gust.value;
    return { transform: [{ scaleY: 1 + swing(now, 0, 0.022) }, { rotate: `${swing(now, 0, 0.25)}deg` }] };
  });
  const inset = Math.round(w * 0.3) + 12;
  return (
    <View style={{ width: length, height: w + sag, opacity: out ? 0 : 1, transform: [{ rotate: '-1.1deg' }] }}>
      <Animated.View style={[{ transformOrigin: 'top center' }, stir]}>
        <FlatScarf look={look} length={length} w={w} sag={sag} />
      </Animated.View>
      <SheetImage sheet={pinSheet()} x={inset} y={5} />
      <SheetImage sheet={pinSheet()} x={length - inset - 13} y={5} />
    </View>
  );
}

/** The top of the queue, held up for next time, with the way to say you have been. */
export function Held({ item, chosen, out }: { item: ItemView; chosen: boolean; out: boolean }) {
  const { m, words, lookOf, ready, take, hang } = useClubhouse();
  const { w, length, sag } = m.held;
  const title = chosen ? words.heldUp(shortDay(item.dueOn)) : words.suggested;
  const large = m.grown > 1;
  return (
    <View style={styles.held}>
      <Text maxFontSizeMultiplier={PAINTED} numberOfLines={large && !chosen ? 2 : 1} adjustsFontSizeToFit style={[styles.over, m.width < 360 && { fontSize: 14, letterSpacing: 0.9 }]}>{title}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[title, item.title, item.subtitle].filter(Boolean).join('. ')}
        onPressIn={() => ready(item)}
        onPress={(event) => take(item, event, 'held')}
        style={{ width: length, height: w + sag, marginTop: 6 }}>
        <PinnedScarf look={lookOf(item)} length={length} w={w} sag={sag} out={out} />
      </Pressable>
      <View style={[styles.under, { width: length }]}>
        <View style={styles.where}>
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={large ? 2 : 1} style={styles.ground}>{item.subtitle ?? item.title}</Text>
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={large && m.width < 350 ? 2 : 1} style={styles.group}>{[item.subtitle ? item.title : null, item.group && (m.width < 360 || (large && !m.wide)) ? shortGroup(item.group) : item.group].filter(Boolean).join(' · ')}</Text>
        </View>
        <Plate label={words.went} spoken={`${words.went}: ${item.title}`} tone="green" w={Math.round((m.wide ? 168 : 124) * (1 + (m.grown - 1) * 0.4))} h={46} size={18} onPress={() => hang(item)} />
      </View>
    </View>
  );
}

/** Nothing left to go to. They have knitted one specially. */
export function FullHouse({ total }: { total: number }) {
  const { m, words } = useClubhouse();
  const { w, length, sag } = m.held;
  return (
    <View style={[styles.held, { paddingTop: 34 }]}>
      <PinnedScarf look={ownScarf(words.woven(total), 'zigzag')} length={length} w={w} sag={sag} />
      <Text maxFontSizeMultiplier={PAINTED} style={[styles.ground, { textAlign: 'center', marginTop: 26, fontSize: 25, lineHeight: 28 }]}>{words.allDone}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  held: { alignItems: 'center', paddingTop: 14 },
  over: { fontFamily: font.barlow.bold, fontSize: 16, lineHeight: 21, letterSpacing: 1.7, textTransform: 'uppercase', color: C.claretInk, paddingHorizontal: 12, textAlign: 'center' },
  under: { flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 12, paddingHorizontal: 4 },
  where: { flex: 1 },
  ground: { fontFamily: font.caveat.bold, fontSize: 27, lineHeight: 30, color: C.biro, paddingRight: 6 },
  group: { fontFamily: font.barlow.semibold, fontSize: 14.5, lineHeight: 18, letterSpacing: 0.3, color: C.manilaInk },
});
