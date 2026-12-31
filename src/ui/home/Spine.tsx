import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Collection } from '@/core';
import { useList } from '@/state/useList';
import { font } from '@/theme/fonts';
import { useObjectFonts } from '@/theme/loading';
import { PLAIN } from '@/ui/a11y/textScale';

import { cardLook } from '../launcher/cardLook';
import { Doodle } from '../launcher/Doodle';
import { fitWords, progressLine, shortProgress } from '../launcher/format';
import { useLarger } from '../shell/larger';
import { spineLook } from './spineLook';

export const SPINE_HEIGHT = 58;
/** Where every one has to be as tall as the next, for a text size: room for the name over two lines, or three on a tile. */
export const spineHeight = (tile: boolean, k: number) => Math.round(tile ? 74 + 54 * (k - 1) : SPINE_HEIGHT + 58 * (k - 1));

/**
 * A list seen edge-on: a strip of what it is made of with its name along it.
 * Used where there is no room for the whole object: arranging, the drawer, and
 * the rail beside an open list on iPad. Dressing only; whatever holds it adds
 * the press and the spoken label.
 */
export function Spine({
  collection,
  width,
  tile = false,
  height = tile ? 74 : SPINE_HEIGHT,
  fixed = false,
  start,
}: {
  collection: Collection;
  width: number;
  height?: number;
  /** Narrow: the name over two lines and the count beneath. */
  tile?: boolean;
  /** Exactly that tall, whatever the text size. Otherwise it is taller for larger text. */
  fixed?: boolean;
  /** Something at the front end, over the band (a grip). */
  start?: ReactNode;
}) {
  const stats = useList(collection.id)?.stats ?? null;
  const lettered = useObjectFonts(collection.formId);
  const look = spineLook(collection);
  const { k, big, lines } = useLarger();
  const band = tile ? 7 : 34;
  const room = width - band - (tile ? 14 : 24);
  const size = k > 1
    ? Math.min(tile ? 14 : 17, fitWords(collection.title, room / k, look.caps ? 0.7 : 0.6, 7, 17, tile ? 3 : 2)) * look.scale
    : tile
    ? Math.min(15, fitWords(collection.title, room, 0.56, 10.5, 14) * look.scale)
    : Math.min(17, fitWords(collection.title, room, 0.55, 12.5, 17, 1)) * look.scale;
  const family = lettered ? look.family : font.inter.bold;
  return (
    <View style={[styles.spine, { width, backgroundColor: look.body }, fixed || k === 1 ? { height } : { minHeight: height }]}>
      <View style={[styles.band, { width: band, backgroundColor: look.band, borderRightColor: look.trim }]}>
        {start ?? (!tile && collection.formId === 'plain' ? <Doodle name={cardLook(collection).doodle} size={20} /> : null)}
      </View>
      <View style={[styles.words, { paddingHorizontal: tile ? 6 : 11 }, k > 1 && !fixed && styles.airy]}>
        <Text
          style={{
            fontFamily: family,
            fontSize: size,
            lineHeight: size * 1.16,
            color: look.ink,
            // Handwriting and italics lean out past the end of the line.
            paddingRight: 5,
            textTransform: look.caps ? 'uppercase' : 'none',
          }}
          numberOfLines={fixed && k > 1 ? (tile ? 3 : 2) : lines(tile ? 2 : 1)}
          maxFontSizeMultiplier={PLAIN}>
          {collection.title}
        </Text>
        <Text style={[styles.count, { color: look.ink }]} numberOfLines={fixed ? 1 : lines(1)} maxFontSizeMultiplier={PLAIN}>
          {tile || (fixed && big) ? shortProgress(stats) : progressLine(stats, collection.wording)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  spine: { flexDirection: 'row', borderRadius: 4, overflow: 'hidden' },
  band: { alignItems: 'center', justifyContent: 'center', borderRightWidth: 1.5 },
  words: { flex: 1, justifyContent: 'center' },
  airy: { paddingVertical: 6 },
  count: { fontFamily: font.mono.medium, fontSize: 11, lineHeight: 16, opacity: 0.82 },
});
