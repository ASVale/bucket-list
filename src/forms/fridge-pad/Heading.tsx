import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { Collection, Stats } from '@/core';
import { font } from '@/theme/fonts';
import { useLive } from '@/ui/a11y/Live';

import { ringPath, strikePath } from './biro';
import { printedWidth, widthOf } from './hand';
import { catalogue } from '../catalogue';
import { Hand } from './Ink';
import type { PadLayout } from './layout';
import { colour } from './palette';

/** The printed head of the sheet, with what is left ringed in biro: the number that matters. */
export function Heading({ layout, tab, collection, stats }: { layout: PadLayout; tab: 'todo' | 'done'; collection: Collection; stats: Stats }) {
  const { pad, bind, head, text, scale, grow, howTo } = layout;
  const { wording, sharedWith, title } = collection;
  const { todo, done, total } = stats;
  const count = total === 0 ? '' : todo === 0 ? `all ${wording.done}` : tab === 'todo' ? `${todo} ${wording.todo}` : `${done} ${wording.done}`;
  // The name over the rest, which is as tall as the ring.
  const large = grow > 1;
  const size = 25 * scale * grow;
  const words = widthOf(count, size);
  const ring = count ? { w: words + 32, h: size * 1.6 } : { w: 0, h: 0 };
  const room = pad.w - text - (large ? 0 : ring.w) - 18;
  // The size at which it fills the room on one line, with a little to spare.
  const one = room / Math.max(1.5, printedWidth(title, 1.03));
  const single = one >= (large ? 20 * scale : 15);
  const print = Math.min(26 * scale * grow, single ? one : large ? Math.min(21.5 * scale, one * 1.7) : Math.max(13, one * 1.7));
  const live = useLive(count, { arrives: false });

  const still = useReducedMotion();
  const pop = useSharedValue(1);
  useEffect(() => {
    if (!still) pop.set(withSequence(withTiming(1.13, { duration: 90 }), withSpring(1, { damping: 9, stiffness: 240 })));
  }, [todo, pop, still]);
  const popping = useAnimatedStyle(() => ({ transform: [{ rotate: '-5deg' }, { scale: pop.value }] }));
  const key = 15 * scale * grow;
  const name = 50 * scale;

  return (
    <View style={{ position: 'absolute', left: 0, top: bind, width: pad.w, height: head }}>
      <View style={{ position: 'absolute', left: text, top: 7, bottom: 8 + howTo, width: room, justifyContent: large ? undefined : 'center' }}>
        <Text
          accessibilityRole="header"
          allowFontScaling={false}
          numberOfLines={single ? 1 : 2}
          style={[styles.title, { fontSize: print, lineHeight: print * 1.16 }]}>
          {title}
        </Text>
        {sharedWith ? (
          <View style={[styles.key, large && { position: 'absolute', left: 0, top: name, width: pad.w - text - ring.w - 18, flexDirection: 'column', alignItems: 'flex-start', gap: 0 }]} accessible accessibilityLabel={`Your strikes are blue, ${sharedWith}’s are red`}>
            <View style={styles.whose}>
              <Hand size={key} weight="semibold" tone={colour.blue}>you</Hand>
              <Svg width={34} height={14} viewBox="0 6 34 14"><Path d={strikePath(20, 3)} fill={colour.blue} /></Svg>
            </View>
            <View style={styles.whose}>
              {/* Reenie Beanie is small for its size. */}
              <Hand
                size={key * 1.22}
                tone={colour.red}
                numberOfLines={1}
                style={{ fontFamily: font.reenie.regular, lineHeight: key * 1.25, marginLeft: large ? 0 : 6, paddingRight: 3, flexShrink: 1 }}>
                {sharedWith}
              </Hand>
              <Svg width={34} height={14} viewBox="0 6 34 14"><Path d={strikePath(20, 9, true)} fill={colour.red} /></Svg>
            </View>
          </View>
        ) : null}
      </View>
      {count ? (
        <Animated.View
          accessible
          accessibilityLabel={count}
          {...live}
          style={[{ position: 'absolute', right: 9, top: large ? 7 + name - 2 * scale : (head - howTo - ring.h) / 2 + 1, width: ring.w, height: ring.h }, popping]}>
          <Svg width={ring.w} height={ring.h} style={StyleSheet.absoluteFill}>
            <Path d={ringPath(ring.w, ring.h, total)} fill={colour.blue} />
          </Svg>
          <Hand size={size} tone={colour.blue} numberOfLines={1} style={{ textAlign: 'center', lineHeight: ring.h, top: 1 }}>
            {count}
          </Hand>
        </Animated.View>
      ) : null}
      {tab === 'todo' ? (
        <Hand size={(pad.w < 300 ? 12.5 : 14.5) * grow} weight="semibold" tone={colour.note} numberOfLines={2} style={{ position: 'absolute', left: text, right: 8, bottom: 5, lineHeight: 14 * grow }}>
          {catalogue['fridge-pad'].howToTick}
        </Hand>
      ) : null}
      <View style={[styles.rule, { left: text, height: 2, bottom: 4 }]} />
      <View style={[styles.rule, { left: text, height: 1, bottom: 0.5 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: font.yeseva.regular, color: colour.print, includeFontPadding: false },
  key: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: -1 },
  whose: { flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 1 },
  rule: { position: 'absolute', right: 12, backgroundColor: colour.print },
});
