import { memo, useCallback, useMemo, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInUp, ReduceMotion } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { examplesOn, type Collection, type FormId } from '@/core';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { useList } from '@/state/useList';
import { grown, PAINTED, PLAIN } from '@/ui/a11y/textScale';

import { progressLine, shortProgress } from '../launcher/format';
import { ListObject } from '../launcher/ListObject';
import { wholeWords } from '../shell/larger';
import { colors } from '../tokens';
import { BlankCard } from './BlankCard';
import { pack } from './pack';
import { footprint, growth, unitsAcross } from './sizes';

const GAP = { x: 14, y: 20 } as const;
const BLANK = 'blank card';
/** Their last thing has its name at the very bottom, so the tag hangs clear of it. */
const PILES: ReadonlySet<FormId> = new Set<FormId>(['tape-shelf', 'bedside-books']);
/** Put down on the desk, one after another. */
const putDown = (order: number) =>
  FadeInUp.duration(320).delay(120 + order * 110).springify().damping(15).reduceMotion(ReduceMotion.System);

/**
 * Every list as an object on the desk, packed together: the ones in use large,
 * the rest small, with a blank card for the next one at the end of the pile.
 */
export const DeskObjects = memo(function DeskObjects({ collections, big, pinned, arrived, width, blank, onHold }: {
  collections: readonly Collection[];
  big: ReadonlySet<string>;
  pinned: readonly string[];
  /** Lists added a moment ago: they are seen being put down. */
  arrived: readonly string[];
  width: number;
  /** Whether to end with a card for a new list. */
  blank: boolean;
  onHold?: () => void;
}) {
  const { fontScale } = useWindowDimensions();
  const units = unitsAcross(width);
  const unit = (width + GAP.x) / units;
  // Taller, not wider, for larger text.
  const stretch = growth(unit) * (1 + (grown(fontScale, PAINTED) - 1) * 0.7);
  // The lettering on the objects goes no larger than `PAINTED`. For anyone who needs
  // more, each has its name on a paper caption as well, and is given the width for it.
  const captions = fontScale > PAINTED;
  const k = grown(fontScale, PLAIN);
  const [tall, setTall] = useState<Readonly<Record<string, number>>>({});
  const measured = useCallback((id: string, height: number) => {
    setTall((old) => (old[id] === height ? old : { ...old, [id]: height }));
  }, []);

  const { placed, height, captioned } = useMemo(() => {
    const least = captions ? Math.min(units / 2, Math.ceil((CAPTION.least + GAP.x) / unit)) : 0;
    const captioned = new Map<string, { width: number; height: number }>();
    const parcels = collections.map((list) => {
      const size = footprint(list.formId, big.has(list.id));
      const across = Math.max(least, size.units);
      const object = Math.round(size.height * stretch);
      if (!captions) return { id: list.id, units: across, height: object };
      // Kept to this width even if the object is widened afterwards, so its height holds.
      const wide = across * unit - GAP.x;
      const caption = { width: wide, height: tall[list.id] ?? captionHeight(list.title, wide, k) };
      captioned.set(list.id, caption);
      return { id: list.id, units: across, height: object + caption.height };
    });
    if (blank) parcels.push({ id: BLANK, units: Math.max(least, 2), height: Math.round(104 * stretch + (captions ? 34 * (k - 1) : 0)) });
    return { ...pack(parcels, units, GAP.y), captioned };
  }, [collections, big, blank, units, unit, stretch, captions, k, tall]);

  const byId = useMemo(() => new Map(collections.map((list) => [list.id, list])), [collections]);

  return (
    <View style={{ width, height }}>
      {placed.map((place) => {
        const collection = byId.get(place.id);
        const wide = place.units * unit - GAP.x;
        const order = arrived.indexOf(place.id);
        const caption = captioned.get(place.id);
        return (
          <Animated.View
            key={place.id}
            entering={order >= 0 ? putDown(order) : undefined}
            style={{ position: 'absolute', left: place.x * unit, top: place.y }}>
            {collection ? (
              <>
                <View>
                  <ListObject
                    collection={collection}
                    compact={!big.has(place.id)}
                    width={wide}
                    height={place.height - (caption?.height ?? 0)}
                    reach={caption?.height}
                    onLongPress={onHold}
                  />
                  <ExampleTag listId={place.id} low={PILES.has(collection.formId)} under={Boolean(caption)} />
                  {pinned.includes(place.id) ? <DrawingPin /> : null}
                </View>
                {caption ? <Caption collection={collection} width={caption.width} k={k} onHeight={measured} /> : null}
              </>
            ) : (
              <BlankCard width={wide} height={place.height} />
            )}
          </Animated.View>
        );
      })}
    </View>
  );
});

const CAPTION = {
  /** Room for a name of eleven letters or so. */
  least: 150,
  size: 13,
  leading: 1.24,
  count: 10.5,
  padding: { x: 7, y: 4 },
  /** Below the object, clear of the "Example" tag that hangs over its edge. */
  drop: 26,
} as const;
const captionSize = (title: string, width: number, k: number) => wholeWords(title, CAPTION.size * k, width - CAPTION.padding.x * 2 - 2, 0.62);

/** About how tall one will be, until it has been measured. */
function captionHeight(title: string, width: number, k: number): number {
  const size = captionSize(title, width, k);
  const across = Math.max(1, Math.floor((width - CAPTION.padding.x * 2) / (size * 0.56)));
  let lines = 1;
  let used = -1;
  for (const { length } of title.split(/\s+/)) {
    if (used + 1 + length > across && used >= 0) {
      lines += 1;
      used = length;
    } else used += 1 + length;
  }
  return Math.ceil(CAPTION.drop + CAPTION.padding.y * 2 + lines * size * CAPTION.leading + CAPTION.count * 1.35 * k);
}

/**
 * A list's name again in plain type, for a text size its object's own lettering
 * cannot be drawn at. Never spoken: the object is a button that says all this.
 */
function Caption({ collection, width, k, onHeight }: {
  collection: Collection;
  width: number;
  k: number;
  onHeight: (id: string, height: number) => void;
}) {
  const stats = useList(collection.id)?.stats ?? null;
  const size = captionSize(collection.title, width, k);
  const count = CAPTION.count * k;
  return (
    <View
      pointerEvents="none"
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      onLayout={({ nativeEvent }) => onHeight(collection.id, Math.ceil(nativeEvent.layout.height))}
      style={{ width, paddingTop: CAPTION.drop }}>
      <View style={styles.caption}>
        {/* Both sizes have the text size in them already. */}
        <Text allowFontScaling={false} style={[styles.captionName, { fontSize: size, lineHeight: size * CAPTION.leading }]}>
          {collection.title}
        </Text>
        <Text allowFontScaling={false} style={[styles.tagText, { fontSize: count, lineHeight: count * 1.35 }]}>
          {width < 240 ? shortProgress(stats) : progressLine(stats, collection.wording)}
        </Text>
      </View>
    </View>
  );
}

/** On a list that came with things already ticked, since its count is not the person's own. */
function ExampleTag({ listId, low, under }: { listId: string; low: boolean; under: boolean }) {
  const example = useStore((state) => examplesOn(state.trackers[listId]) > 0);
  if (!example) return null;
  return (
    // Its list says so in its own name (`useSpokenList`).
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.tag, low && styles.tagLow, under && styles.tagUnder]}>
      <Text style={styles.tagText} maxFontSizeMultiplier={PLAIN}>Example</Text>
    </View>
  );
}

/** Holds a pinned list in place. */
function DrawingPin() {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: '50%', top: -9, marginLeft: -10 }} aria-hidden>
      <Svg width={24} height={24}>
        <Circle cx={13} cy={14} r={8} fill="#28180A" opacity={0.28} />
        <Circle cx={10} cy={10} r={8} fill="#B42D33" />
        <Circle cx={9.4} cy={9.2} r={5.2} fill="#D8484E" />
        <Circle cx={7.6} cy={7.4} r={1.9} fill="#F5B0AE" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { position: 'absolute', left: 8, bottom: -8, backgroundColor: colors.card, borderRadius: 1, paddingHorizontal: 5, paddingVertical: 1, transform: [{ rotate: '-2deg' }], boxShadow: '1px 2px 3px rgba(60,46,16,0.3)' },
  caption: { alignSelf: 'flex-start', maxWidth: '100%', backgroundColor: colors.card, borderRadius: 1, paddingHorizontal: CAPTION.padding.x, paddingVertical: CAPTION.padding.y, transform: [{ rotate: '-0.7deg' }], boxShadow: '1px 2px 3px rgba(60,46,16,0.3)' },
  captionName: { fontFamily: font.inter.semibold, color: colors.ink },
  tagLow: { bottom: -14 },
  // Larger, it hangs further out so as to hide no more than usual, over the gap above the caption.
  tagUnder: { bottom: -20 },
  tagText: { fontFamily: font.mono.medium, fontSize: 10.5, lineHeight: 14, color: colors.pencil },
});
