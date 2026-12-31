import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { memoryWords, type Memory } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import { useItem } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { HAND_ROOM } from '../launcher/format';
import { useLarger } from '../shell/larger';
import { openOnList } from '../shell/openOnList';
import { album, dayWords, feltWords } from './album';
import { Mounted, mountedSize } from './Mounted';

/** One thing in the album, with what is written under it. */
export const Picture = memo(function Picture({ memory, width, index, saysWhen = false }: {
  memory: Memory;
  width: number;
  index: number;
  /** "A year ago this week" over it, where the page does not say so already. */
  saysWhen?: boolean;
}) {
  const collection = useStore((state) => state.lists[memory.collectionId]);
  const item = useItem(memory.collectionId, memory.itemId)?.item;
  const { lines } = useLarger();
  if (!collection || !item) return null;
  const words = memoryWords(memory, collection);
  const felt = feltWords(memory, item);
  const room = { width, height: width * 0.86 };
  const mounted = mountedSize(collection, item, room);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${saysWhen ? words.sentence : memory.title}, ${dayWords(memory.on)}, ${collection.title}.${felt ? ` ${felt}.` : ''}${memory.note ? ` You wrote: ${memory.note}` : ''}`}
      accessibilityHint="Opens it"
      onPress={() => {
        haptic.tap();
        openOnList(memory.collectionId, memory.itemId);
      }}
      style={({ pressed }) => [styles.picture, { width, opacity: pressed ? 0.8 : 1 }]}>
      <View style={{ width: mounted.width, alignSelf: 'center', transform: [{ rotate: `${[-1.8, 1.4, 0.9, -1.2, 2][index % 5]}deg` }] }}>
        <Mounted collection={collection} item={item} room={room} />
      </View>
      <View style={styles.words}>
        <Text style={[styles.title, width > 230 && styles.titleLarge]} numberOfLines={lines(3)} maxFontSizeMultiplier={PLAIN}>
          {saysWhen ? `${words.when}${words.verb ? ` ${words.verb}` : ':'} ` : ''}
          {memory.title}
        </Text>
        <Text style={styles.small} maxFontSizeMultiplier={PLAIN}>
          {dayWords(memory.on)}
          {/* Under it rather than after it where it would break in the middle. */}
          {felt ? `${width > 230 ? '. ' : '\n'}${felt}` : ''}
        </Text>
        {memory.note ? (
          <Text style={styles.note} numberOfLines={lines(5)} maxFontSizeMultiplier={PLAIN}>
            “{memory.note}”
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  picture: { gap: 12 },
  words: { alignItems: 'center', gap: 2 },
  title: {
    fontFamily: font.caveat.bold,
    fontSize: 23,
    lineHeight: 26,
    color: album.pencil,
    textAlign: 'center',
    paddingHorizontal: HAND_ROOM,
  },
  titleLarge: { fontSize: 29, lineHeight: 33 },
  small: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 18, color: album.soft, textAlign: 'center' },
  note: { marginTop: 2, fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: album.pencil, textAlign: 'center' },
});
