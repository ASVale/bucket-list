import IconX from '@tabler/icons-react-native/IconX';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { memoryWords, type Memory } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useItem } from '@/state/useList';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Drawing } from '../calendar/art/Drawing';
import { Photo } from '../calendar/Photo';
import { useLarger } from '../shell/larger';
import { openOnList } from '../shell/openOnList';
import { colors, minTouch, space } from '../tokens';
import { feltWords } from './album';

const PICTURE = 64;

export interface MemoryCardProps {
  memory: Memory;
  width: number;
  /** It arrives on a page that is already there, and makes room for itself. Otherwise it is simply there. */
  opens: boolean;
  onPutAway: () => void;
}

/**
 * One thing done around this day in an earlier year: a small picture of it, when it
 * was, and what was written. It never jolts what is below: it is there from the start
 * or makes room gently, and closes up again when put away.
 */
export default function MemoryCard({ memory, width, opens, onPutAway }: MemoryCardProps) {
  const reduced = useReducedMotion();
  const { lines } = useLarger();
  const collection = useStore((state) => state.lists[memory.collectionId]);
  const item = useItem(memory.collectionId, memory.itemId)?.item;
  const [tall, setTall] = useState(0);
  /** Lying still, it is as tall as what is on it; moving, its place is given a height. */
  const [still, setStill] = useState(!opens);
  const shown = useSharedValue(opens ? 0 : 1);

  useEffect(() => {
    if (still || tall === 0) return;
    shown.set(reduced ? 1 : withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) }));
    // Not when it stops being still: that is it being put away.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tall, reduced, shown]);

  const putAway = () => {
    haptic.tap();
    if (reduced) onPutAway();
    else {
      setStill(false);
      shown.set(
        withTiming(0, { duration: 200, easing: Easing.in(Easing.cubic) }, (finished) => {
          if (finished) scheduleOnRN(onPutAway);
        }),
      );
    }
  };

  const place = useAnimatedStyle(() => ({ height: tall * shown.value }));
  const leaf = useAnimatedStyle(() => ({
    opacity: Math.min(1, shown.value * 1.6),
    transform: [{ translateY: (1 - shown.value) * -16 }],
  }));

  if (!collection || !item) return null;
  const words = memoryWords(memory, collection);
  const felt = memory.note ? null : feltWords(memory, item);

  return (
    <Animated.View style={[{ width }, still ? null : place]}>
      <Animated.View
        style={[styles.card, still ? null : styles.measured, leaf]}
        onLayout={({ nativeEvent }) => setTall(Math.ceil(nativeEvent.layout.height))}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${words.sentence}.${memory.note ? ` You wrote: ${memory.note}` : felt ? ` ${felt}.` : ''}`}
          accessibilityHint="Opens it"
          onPress={() => {
            haptic.tap();
            openOnList(memory.collectionId, memory.itemId);
          }}
          style={({ pressed }) => [styles.body, { opacity: pressed ? 0.7 : 1 }]}>
          {/* Their own photograph of it, or the thing as it lies on the calendar. */}
          {item.picture ? (
            <View style={styles.photo}><Photo picture={item.picture} width={PICTURE} height={PICTURE} /></View>
          ) : (
            <Drawing collection={collection} item={item} size={PICTURE} big={false} />
          )}
          <View style={styles.words}>
            <Text style={styles.when} maxFontSizeMultiplier={PLAIN}>
              {words.when}
              {words.verb ? ` ${words.verb}` : ''}
            </Text>
            <Text style={styles.title} numberOfLines={lines(2)} maxFontSizeMultiplier={PLAIN}>
              {words.title}
            </Text>
            {memory.note || felt ? (
              <Text style={styles.note} numberOfLines={lines(1)} maxFontSizeMultiplier={PLAIN}>
                {memory.note ? `“${memory.note}”` : felt}
              </Text>
            ) : null}
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hide this memory for today"
          onPress={putAway}
          style={({ pressed }) => [styles.close, { opacity: pressed ? 0.5 : 1 }]}>
          <IconX size={17} color={colors.pencil} strokeWidth={2} />
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 10 },
  // Measured where it lies, then its place opens to that height, or closes from it.
  measured: { position: 'absolute', left: 0, right: 0, top: 0 },
  body: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.md, paddingLeft: space.lg, paddingRight: minTouch },
  photo: { borderRadius: 4, overflow: 'hidden' },
  words: { flex: 1, minWidth: 0 },
  when: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 19, color: colors.pencil },
  title: { fontFamily: font.inter.bold, fontSize: 18, lineHeight: 23, letterSpacing: -0.3, color: colors.ink },
  note: { marginTop: 2, fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
  close: { position: 'absolute', right: 0, top: 0, width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
});
