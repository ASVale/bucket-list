import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Collection } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLayout } from '../layout';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { colors, space } from '../tokens';
import { BackBar } from './BackBar';
import { ItemObject } from './objects/ItemObject';
import { sizeIn } from './objects/shared';
import type { Chosen } from './chosen';
import { TurnCard } from './TurnCard';
import { capital, stampWords } from './words';
import { useLive } from '../a11y/Live';

/** Short pencil strokes flying out from behind the winner. */
function burst(w: number, h: number): string {
  let path = '';
  const count = 26;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const wobble = 1 + ((i * 7) % 5) * 0.035;
    const from = [Math.cos(a) * (w / 2 + 16), Math.sin(a) * (h / 2 + 16)];
    const reach = (i % 2 ? 12 : h < 180 ? 17 : 26) * wobble;
    path += `M${w / 2 + from[0]} ${h / 2 + from[1]}l${Math.cos(a) * reach} ${Math.sin(a) * reach}`;
  }
  return path;
}

/** What was settled on, and what to do about it. */
export function Winner({ collection, chosen, choosers, more, onMakeNext, onOpen, onAnother, onDealAgain, onDone, width }: {
  collection: Collection;
  chosen: Chosen;
  choosers: number;
  /** Whether there is another to draw from the same hat. */
  more: boolean;
  onMakeNext: () => void;
  onOpen: () => void;
  onAnother: () => void;
  onDealAgain: () => void;
  onDone: () => void;
  width: number;
}) {
  const { item } = chosen;
  const { size, height } = useLayout();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const regular = size === 'regular';
  const short = height < 620;
  const [taken, setTaken] = useState(false);
  const room = {
    width: Math.min(width - 64, regular ? 440 : 320),
    height: regular ? Math.min(400, height * 0.42) : height * (short ? 0.27 : 0.38),
  };
  const card = sizeIn(collection.formId, room);

  const turn = useSharedValue(reduced ? 1 : 0);
  const rays = useSharedValue(0);
  const stamp = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) {
      rays.set(1);
      haptic.thud();
      return;
    }
    turn.set(withDelay(160, withTiming(1, { duration: 420, easing: Easing.inOut(Easing.quad) })));
    rays.set(withDelay(520, withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) })));
    stamp.set(withDelay(980, withTiming(1, { duration: 150, easing: Easing.in(Easing.cubic) })));
    const timer = setTimeout(haptic.slam, 1120);
    return () => clearTimeout(timer);
  }, [reduced, rays, stamp, turn]);

  const out = useAnimatedStyle(() => ({ opacity: rays.value, transform: [{ scale: 0.8 + rays.value * 0.2 }] }));
  const landed = useAnimatedStyle(() => ({
    opacity: Math.min(1, stamp.value * 2.5),
    transform: [{ rotate: '-9deg' }, { scale: 2 - stamp.value }],
  }));

  const words = stampWords(chosen.yes, choosers);
  const todo = item.status === 'todo';
  const live = useLive(item.title);
  return (
    <View style={[styles.fill, { width }]}>
      <BackBar label="Back to the list" onPress={onDone} />
      <View style={[styles.middle, { gap: short ? 34 : 30 }]}>
        <View style={[card, short ? null : { marginBottom: 18 }]}>
          <Animated.View style={[styles.rays, out]}>
            <Svg width={card.width} height={card.height} style={styles.over}>
              <Path d={burst(card.width, card.height)} stroke="#3D3A33" strokeWidth={2.2} strokeLinecap="round" />
            </Svg>
          </Animated.View>
          <TurnCard size={card} turn={turn} index={0} loves={chosen.loves}>
            <ItemObject collection={collection} item={item} room={room} />
          </TurnCard>
          <Animated.View pointerEvents="none" style={[styles.stamp, landed]}>
            <Text style={styles.stampText} allowFontScaling={false}>
              {words}
            </Text>
          </Animated.View>
        </View>
        <Animated.View
          entering={reduced ? undefined : FadeIn.delay(620).duration(220)}
          style={styles.words}
          {...live}>
          <Text
            style={[styles.title, regular && styles.titleLarge, short && styles.titleShort]}
            accessibilityRole="header"
            maxFontSizeMultiplier={PLAIN}
            numberOfLines={3}>
            {item.title}
          </Text>
          {taken ? (
            <View style={styles.taken}>
              <Sketch mark="swipe" color={colors.highlighter} seed={3} />
              <Text style={styles.takenText} maxFontSizeMultiplier={PLAIN}>
                Now at the top of {collection.title}
              </Text>
            </View>
          ) : (
            <Text style={styles.lead} maxFontSizeMultiplier={PLAIN}>
              {choosers === 1
                ? 'Nobody to argue with, so that is that.'
                : chosen.yes < choosers
                  ? 'Not a landslide, but a decision.'
                  : todo
                    ? 'Settled, and nobody had to say it first.'
                    : `Already ${collection.wording.done}, and worth having again.`}
            </Text>
          )}
        </Animated.View>
      </View>
      <Animated.View
        entering={reduced ? undefined : FadeInDown.delay(760).duration(220)}
        style={[styles.buttons, { paddingBottom: insets.bottom + (regular ? 96 : 14), width: Math.min(width - 32, 420) }]}>
        <View style={styles.row}>
          {taken || !todo ? (
            <>
              {todo ? null : <InkButton label="Open it" accessibilityLabel={`Open ${item.title}`} onPress={onOpen} style={styles.button} />}
              {taken ? <InkButton label="Go to the list" onPress={onDone} style={styles.button} /> : null}
              {taken ? <PencilButton label="Open it" accessibilityLabel={`Open ${item.title}`} onPress={onOpen} style={styles.button} /> : null}
            </>
          ) : (
            <>
              <InkButton
                label="Make it next"
                accessibilityLabel={`Make ${item.title} next`}
                onPress={() => {
                  haptic.thud();
                  setTaken(true);
                  onMakeNext();
                }}
                style={styles.button}
              />
              <PencilButton label="Open it" accessibilityLabel={`Open ${item.title}`} onPress={onOpen} style={styles.button} />
            </>
          )}
        </View>
        {taken ? (
          // Keeps the buttons where they were.
          <View style={styles.under} />
        ) : (
          <View style={styles.under}>
            {more ? <TextButton label="Draw another" onPress={onAnother} /> : null}
            <TextButton label={capital(choosers === 1 ? 'pick again' : 'deal again')} onPress={onDealAgain} />
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const STAMP_INK = '#A3162A';

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center' },
  over: { overflow: 'visible' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  rays: { ...StyleSheet.absoluteFill },
  stamp: {
    position: 'absolute',
    left: -18,
    bottom: -22,
    borderWidth: 3,
    borderColor: STAMP_INK,
    borderRadius: 5,
    padding: 3,
    backgroundColor: 'rgba(255,253,248,0.92)',
  },
  stampText: {
    fontFamily: font.inter.bold,
    fontSize: 18,
    lineHeight: 23,
    letterSpacing: -0.2,
    color: STAMP_INK,
    borderWidth: 1,
    borderColor: STAMP_INK,
    borderRadius: 3,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  words: { alignItems: 'center', gap: 6, paddingHorizontal: 26, maxWidth: 560 },
  title: { fontFamily: font.inter.bold, fontSize: 30, lineHeight: 36, letterSpacing: -1, color: colors.ink, textAlign: 'center' },
  titleLarge: { fontSize: 44, lineHeight: 51, letterSpacing: -1.8 },
  titleShort: { fontSize: 24, lineHeight: 29 },
  lead: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: '#3D3A33', textAlign: 'center' },
  taken: { paddingHorizontal: 12, paddingVertical: 4 },
  takenText: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink, textAlign: 'center' },
  buttons: { gap: space.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  button: { flexGrow: 1, flexBasis: 128, minHeight: 54 },
  under: { flexDirection: 'row', justifyContent: 'center', gap: space.xl, minHeight: 44 },
});
