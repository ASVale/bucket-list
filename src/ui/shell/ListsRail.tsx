import { memo, useLayoutEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View, type FlatListInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Collection } from '@/core';
import { preloadForm } from '@/forms/registry';
import { haptic } from '@/forms/shared/haptics';
import { useCollections } from '@/state/useList';
import { font } from '@/theme/fonts';
import { useObjectFonts } from '@/theme/loading';
import { PLAIN } from '@/ui/a11y/textScale';

import { spineHeight } from '../home/Spine';
import { spineLook } from '../home/spineLook';
import { fitWords } from '../launcher/format';
import { Paper } from '../launcher/Paper';
import { useOurs } from '../launcher/useOurs';
import { TextButton } from '../sketch/buttons';
import { colors, minTouch, space } from '../tokens';
import { useLarger } from './larger';

export const LISTS_RAIL = { narrow: 124, wide: 268 } as const;
const GAP = 10;
/** How far the open list is pulled out towards the page. */
const OUT = 12;
const LEADING = 1.16;
/** Handwriting and italics lean out past the end of the line. */
const LEAN = 5;

/** Kept between lists: choosing one opens a new screen, and the rail with it. */
let scrolledTo = 0;
/** How much of the rail shows at once. 0 until it has been measured. */
let showing = 0;

/**
 * Where to have the rail so that a row can be seen: where it is, if the whole
 * row shows already, and otherwise no further than it takes, with a little of
 * its neighbour. `at` is where the rail is, `row` the top of the row in it.
 */
export function railOffset(at: number, height: number, row: number, rowHeight: number): number {
  const peek = rowHeight / 2;
  if (row < at) return Math.max(0, row - peek);
  if (row + rowHeight > at + height) return row + rowHeight + peek - height;
  return at;
}

/** Your other lists, on edge down the side, the open one pulled out. */
export const ListsRail = memo(function ListsRail({ current, wide, onChoose, onHome }: {
  current: string;
  wide: boolean;
  onChoose: (id: string) => void;
  onHome: () => void;
}) {
  const insets = useSafeAreaInsets();
  const collections = useCollections();
  const list = useRef<FlatListInstance>(null);
  const width = wide ? LISTS_RAIL.wide : LISTS_RAIL.narrow;
  const { k } = useLarger();
  const rowHeight = spineHeight(!wide, k) + GAP;

  // On arrival, put it where it was, or where the open list can be seen. After
  // that the rail is the reader's to scroll.
  const window = useWindowDimensions();
  const [start] = useState(() => {
    const at = collections.findIndex(({ id }) => id === current);
    // Not measured yet: all but its head.
    const height = showing || window.height - 60;
    return { x: 0, y: at < 0 ? scrolledTo : railOffset(scrolledTo, height, space.sm + at * rowHeight, rowHeight) };
  });
  // Before anything is painted: choosing a list draws the rail anew, and it must not be seen at the top first.
  useLayoutEffect(() => {
    if (start.y > 0) list.current?.scrollToOffset({ offset: start.y, animated: false });
  }, [start]);

  return (
    <View style={[styles.rail, { width: width + insets.left, paddingLeft: insets.left }]}>
      <Paper />
      <View style={[styles.head, { paddingTop: insets.top + space.sm }]}>
        <TextButton
          label={wide ? 'All your lists' : 'All lists'}
          accessibilityLabel="Back to all your lists"
          onPress={onHome}
        />
      </View>
      <FlatList
        ref={list}
        data={collections}
        keyExtractor={({ id }) => id}
        getItemLayout={(_, index) => ({ length: rowHeight, offset: rowHeight * index, index })}
        initialNumToRender={Math.max(14, Math.ceil((start.y + (showing || window.height)) / rowHeight) + 1)}
        contentOffset={start}
        onLayout={({ nativeEvent }) => {
          showing = nativeEvent.layout.height;
        }}
        showsVerticalScrollIndicator={false}
        onScroll={({ nativeEvent }) => {
          scrolledTo = nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={64}
        style={styles.list}
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, space.lg) }]}
        renderItem={({ item }) => (
          <Row collection={item} on={item.id === current} wide={wide} width={width - space.md} onChoose={onChoose} />
        )}
      />
    </View>
  );
});

const Row = memo(function Row({ collection, on, wide, width, onChoose }: {
  collection: Collection;
  on: boolean;
  wide: boolean;
  width: number;
  onChoose: (id: string) => void;
}) {
  const { k, big } = useLarger();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={collection.title}
      aria-selected={on}
      onPressIn={() => preloadForm(collection.formId)}
      onPress={() => {
        if (on) return;
        haptic.tap();
        onChoose(collection.id);
      }}
      style={({ pressed }) => [
        styles.row,
        { transform: [{ translateX: on ? OUT : pressed ? 6 : 0 }] },
        on && styles.rowOn,
      ]}>
      <Strip collection={collection} width={width - OUT} height={spineHeight(!wide, k)} wide={wide} />
      {on ? (
        <View style={[styles.marker, big && (wide ? styles.markerLow : styles.markerHigh)]}>
          <Text style={styles.markerText} maxFontSizeMultiplier={PLAIN}>
            Open
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
});

/**
 * The size for a list's name, before the device's own scale `k`: as large as goes in with
 * every word whole, over up to that many lines. The faces that are drawn larger, by `scale`,
 * are the narrow ones.
 */
export function nameSize(name: string, { width, height, lines, k, caps, scale }: {
  width: number;
  height: number;
  lines: number;
  k: number;
  caps: boolean;
  scale: number;
}): number {
  const sizes = Array.from({ length: lines }, (_, i) =>
    fitWords(name, width / k, caps ? 0.74 : 0.62, 6, Math.min(17, height / ((i + 1) * LEADING * scale * k)), i + 1));
  return Math.max(...sizes) * scale;
}

/** A list on edge: what it is made of, and its name. */
function Strip({ collection, width, height, wide }: { collection: Collection; width: number; height: number; wide: boolean }) {
  const lettered = useObjectFonts(collection.formId);
  const { k } = useLarger();
  const look = spineLook(collection, useOurs(collection.id));
  const band = wide ? 34 : 7;
  const side = wide ? 11 : 6;
  const lines = wide ? 2 : 4;
  // Cinzel has no small letters, only small capitals.
  const caps = !!look.caps || look.family === font.cinzel.bold;
  const size = nameSize(collection.title, { width: width - band - side * 2 - LEAN, height: height - 10, lines, k, caps, scale: look.scale });
  return (
    <View style={[styles.strip, { width, height, backgroundColor: look.body }]}>
      <View style={[styles.band, { width: band, backgroundColor: look.band, borderRightColor: look.trim }]} />
      <Text
        style={[styles.name, {
          marginHorizontal: side,
          fontFamily: lettered ? look.family : font.inter.bold,
          fontSize: size,
          lineHeight: size * LEADING,
          color: look.ink,
          textTransform: look.caps ? 'uppercase' : 'none',
        }]}
        numberOfLines={lines}
        maxFontSizeMultiplier={PLAIN}>
        {collection.title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', alignItems: 'center', borderRadius: 4, overflow: 'hidden' },
  band: { alignSelf: 'stretch', borderRightWidth: 1.5 },
  name: { flex: 1, paddingRight: LEAN },
  rail: { zIndex: 2, backgroundColor: colors.paper, boxShadow: '4px 0px 16px rgba(20,14,4,0.32)' },
  head: { paddingHorizontal: space.md, minHeight: minTouch },
  list: { flex: 1 },
  content: { paddingTop: space.sm, paddingLeft: space.sm },
  row: { marginBottom: GAP, borderRadius: 4, alignSelf: 'flex-start', boxShadow: '1px 3px 6px rgba(50,40,20,0.22)' },
  rowOn: { boxShadow: '2px 6px 12px rgba(50,40,20,0.36)' },
  // A sticky flag on the open one, so it is not only its place that says so.
  marker: {
    position: 'absolute',
    right: -4,
    top: -5,
    backgroundColor: colors.highlighter,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 1,
    transform: [{ rotate: '3deg' }],
    boxShadow: '1px 2px 3px rgba(50,40,20,0.3)',
  },
  // Larger, it keeps off the name.
  markerLow: { top: undefined, bottom: -5 },
  markerHigh: { top: -16 },
  markerText: { fontFamily: font.inter.bold, fontSize: 10, lineHeight: 13, color: colors.ink },
});
