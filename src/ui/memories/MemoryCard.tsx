import IconX from '@tabler/icons-react-native/IconX';
import { useRouter } from 'expo-router';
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

import { HAND_ROOM } from '../launcher/format';
import { useLarger } from '../shell/larger';
import { openOnList } from '../shell/openOnList';
import { album, feltWords } from './album';
import { Leaf } from './Leaf';
import { Mounted, mountedSize } from './Mounted';

const BINDING = 26;
const WIDEST = 580;

export interface MemoryCardProps {
  memory: Memory;
  width: number;
  /** It arrives on a desk that is already out, and makes room for itself. Otherwise it is simply there. */
  opens: boolean;
  onPutAway: () => void;
}

/**
 * A leaf of the album lying on the desk, open at one thing. It never jolts what
 * is below: it is there from the start or makes room gently, and closes up again
 * when put away.
 */
export default function MemoryCard({ memory, width: room, opens, onPutAway }: MemoryCardProps) {
  // One leaf, however wide the desk is.
  const width = Math.min(room, WIDEST);
  const router = useRouter();
  const reduced = useReducedMotion();
  const { big, lines } = useLarger();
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
    transform: [{ translateY: (1 - shown.value) * -24 }, { rotate: `${(1 - shown.value) * -1.5}deg` }],
  }));

  if (!collection || !item) return null;
  const words = memoryWords(memory, collection);
  const wide = width >= 480;
  const picture = wide ? { width: 224, height: 172 } : { width: Math.min(158, width * 0.44), height: 150 };
  const mounted = mountedSize(collection, item, picture);
  const felt = memory.note ? null : feltWords(memory, item);

  return (
    <Animated.View style={[{ width }, still ? null : place]}>
      <Animated.View
        style={[styles.holder, still ? null : styles.measured, leaf]}
        onLayout={({ nativeEvent }) => setTall(Math.ceil(nativeEvent.layout.height))}>
        <View style={styles.under} />
        <Leaf holes={BINDING} style={styles.leaf}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${words.sentence}.${memory.note ? ` You wrote: ${memory.note}` : felt ? ` ${felt}.` : ''}`}
            accessibilityHint="Opens it"
            onPress={() => {
              haptic.tap();
              openOnList(memory.collectionId, memory.itemId);
            }}
            style={({ pressed }) => [styles.body, wide && styles.bodyWide, big && !wide && styles.bodyTall, { opacity: pressed ? 0.8 : 1 }]}>
            <View style={{ width: mounted.width, transform: [{ rotate: '-2.2deg' }] }}>
              <Mounted collection={collection} item={item} room={picture} />
            </View>
            <View style={big && !wide ? styles.wordsUnder : [styles.words, wide && styles.wordsWide]}>
              <Text style={[styles.when, wide && styles.whenWide]} maxFontSizeMultiplier={PLAIN}>
                {words.when}
                {words.verb ? ` ${words.verb}` : ''}
              </Text>
              <Text style={[styles.title, wide && styles.titleWide]} numberOfLines={lines(3)} maxFontSizeMultiplier={PLAIN}>
                {words.title}
              </Text>
              {memory.note || felt ? (
                <Text style={styles.note} numberOfLines={lines(wide ? 3 : 2)} maxFontSizeMultiplier={PLAIN}>
                  {memory.note ? `“${memory.note}”` : felt}
                </Text>
              ) : null}
            </View>
          </Pressable>
          <View style={styles.foot}>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Look back through the album"
              onPress={() => {
                haptic.tap();
                router.push('/memories');
              }}
              style={({ pressed }) => [styles.link, { opacity: pressed ? 0.6 : 1 }]}>
              <Text style={styles.linkText} maxFontSizeMultiplier={PLAIN}>
                Look back further
              </Text>
              <View style={styles.underline} />
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Put this memory away for today"
            onPress={putAway}
            style={({ pressed }) => [styles.close, { opacity: pressed ? 0.5 : 1 }]}>
            <IconX size={18} color={album.soft} strokeWidth={2} />
          </Pressable>
        </Leaf>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  holder: { paddingTop: 4, paddingBottom: 20 },
  // Measured where it lies, then its place opens to that height, or closes from it.
  measured: { position: 'absolute', left: 0, right: 0, top: 0 },
  under: {
    position: 'absolute',
    left: 3,
    right: -2,
    top: 8,
    bottom: 15,
    backgroundColor: album.under,
    borderRadius: 3,
    transform: [{ rotate: '0.6deg' }],
    boxShadow: '1px 5px 10px rgba(40,28,10,0.32)',
  },
  leaf: { borderRadius: 3, paddingLeft: BINDING, overflow: 'hidden' },
  body: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingTop: 22, paddingLeft: 14, paddingRight: 16 },
  bodyWide: { gap: 26, paddingLeft: 26, paddingRight: 30, paddingBottom: 6 },
  // Larger: what is written goes under the picture, and has the width of the leaf.
  bodyTall: { flexDirection: 'column', alignItems: 'flex-start' },
  wordsUnder: { alignSelf: 'stretch', gap: 1 },
  words: { flex: 1, gap: 1, paddingTop: 12 },
  wordsWide: { maxWidth: 560 },
  when: { fontFamily: font.caveat.bold, fontSize: 19, lineHeight: 23, color: album.soft, paddingRight: HAND_ROOM },
  whenWide: { fontSize: 23, lineHeight: 28 },
  title: { fontFamily: font.caveat.bold, fontSize: 28, lineHeight: 30, color: album.pencil, paddingRight: HAND_ROOM },
  titleWide: { fontSize: 36, lineHeight: 39 },
  note: { marginTop: 4, fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: album.soft },
  foot: { flexDirection: 'row', justifyContent: 'flex-end', paddingRight: 16, paddingBottom: 2 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { fontFamily: font.inter.medium, fontSize: 14, color: album.pencil },
  underline: { height: 1, marginTop: 1, backgroundColor: album.line },
  close: { position: 'absolute', right: 0, top: 0, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
