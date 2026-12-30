import { memo, useMemo } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInUp, ReduceMotion } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { examplesOn, type Collection, type FormId } from '@/core';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';

import { ListObject } from '../launcher/ListObject';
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
  const stretch = growth(unit) * (1 + (Math.min(1.35, Math.max(1, fontScale)) - 1) * 0.7);

  const { placed, height } = useMemo(() => {
    const parcels = collections.map((list) => {
      const size = footprint(list.formId, big.has(list.id));
      return { id: list.id, units: size.units, height: Math.round(size.height * stretch) };
    });
    if (blank) parcels.push({ id: BLANK, units: 2, height: Math.round(104 * stretch) });
    return pack(parcels, units, GAP.y);
  }, [collections, big, blank, units, stretch]);

  const byId = useMemo(() => new Map(collections.map((list) => [list.id, list])), [collections]);

  return (
    <View style={{ width, height }}>
      {placed.map((place) => {
        const collection = byId.get(place.id);
        const wide = place.units * unit - GAP.x;
        const order = arrived.indexOf(place.id);
        return (
          <Animated.View
            key={place.id}
            entering={order >= 0 ? putDown(order) : undefined}
            style={{ position: 'absolute', left: place.x * unit, top: place.y }}>
            {collection ? (
              <>
                <ListObject
                  collection={collection}
                  compact={!big.has(place.id)}
                  width={wide}
                  height={place.height}
                  onLongPress={onHold}
                />
                <ExampleTag listId={place.id} low={PILES.has(collection.formId)} />
                {pinned.includes(place.id) ? <DrawingPin /> : null}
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

/** On a list that came with things already ticked, since its count is not the person's own. */
function ExampleTag({ listId, low }: { listId: string; low: boolean }) {
  const example = useStore((state) => examplesOn(state.trackers[listId]) > 0);
  if (!example) return null;
  return (
    <View pointerEvents="none" style={[styles.tag, low && styles.tagLow]}>
      <Text style={styles.tagText} maxFontSizeMultiplier={1.2}>Example</Text>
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
  tagLow: { bottom: -14 },
  tagText: { fontFamily: font.mono.medium, fontSize: 10.5, lineHeight: 14, color: colors.pencil },
});
