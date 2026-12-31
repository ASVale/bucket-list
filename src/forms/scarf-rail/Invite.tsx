import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { SheetImage } from '../shared/SheetImage';
import { swing, useClubhouse } from './clubhouse';
import { eyelet, stringSheet, tagSheet } from './draw/paper';
import { RAIL, STRING } from './metrics';
import { C } from './palette';
import { ownScarf } from './pattern';
import { Scrawl } from './Plate';
import { Rail } from './Wall';

const HOUSE = ownScarf('');

/** Nobody has said what they want yet: one tag not written on, and how to fill the rest of the rail. */
export function Invite({ item }: { item: ItemView | null }) {
  const { m, words, gust, list } = useClubhouse();
  const { w, h, across, cell } = m.big;
  const sway = useAnimatedStyle(() => {
    const now = gust.value;
    return { transform: [{ rotate: `${-1.5 + swing(now, 0, 5)}deg` }] };
  });
  const left = (m.list.w - across * cell) / 2;
  return (
    <>
      <Rail width={m.list.w} cell={cell} across={across} />
      <Animated.View aria-hidden style={[{ position: 'absolute', left: left + (cell - w) / 2, top: RAIL.hook + 1, width: w, transformOrigin: 'top center' }, sway]}>
        <View style={{ marginTop: STRING, width: w, height: h }}>
          <SheetImage sheet={tagSheet('yellow', w, h, 0)} />
          <Text maxFontSizeMultiplier={PAINTED} style={[styles.blank, { marginTop: h * 0.38 }]}>?</Text>
          {[0.66, 0.8].map((at) => <View key={at} style={[styles.line, { top: h * at }]} />)}
        </View>
        <View style={{ position: 'absolute', left: w / 2 - 11, top: 0 }}>
          <SheetImage sheet={stringSheet(HOUSE, STRING + Math.round(eyelet(w)))} />
        </View>
      </Animated.View>
      <View style={[styles.words, { left: left + cell + 6, width: Math.min(m.list.w - left * 2 - cell - 12, 340) }]}>
        <Text maxFontSizeMultiplier={PAINTED} style={styles.how}>{words.invite}</Text>
        {item ? <Scrawl label={`Start with ${item.title}`} spoken={`${words.add}: ${item.title}`} colour="#8E2333" onPress={() => list(item)} style={styles.start} /> : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  blank: { fontFamily: font.caveat.bold, fontSize: 30, lineHeight: 32, textAlign: 'center', color: C.biro },
  line: { position: 'absolute', left: 14, right: 14, height: 1, backgroundColor: 'rgba(58,43,6,0.4)' },
  words: { position: 'absolute', top: RAIL.y + RAIL.h + 18 },
  how: { fontFamily: font.caveat.bold, fontSize: 21, lineHeight: 24, color: C.biro },
  start: { alignSelf: 'flex-start', marginTop: 2 },
});
