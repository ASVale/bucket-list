import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { CollectionId } from '@/core';
import type { Happening } from '@/core/calendar';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { PencilTick } from '../onboarding/PencilTick';
import { useLarger } from '../shell/larger';
import { Sketch } from '../sketch/Sketch';
import { Drawing } from './art/Drawing';
import { LEAF, PAGE } from './look';
import { doneCount } from './words';

/** The lists with something on the calendar, to pick from. */
export function PickLists({ all, picked, onPick }: { all: readonly Happening[]; picked: ReadonlySet<CollectionId>; onPick: (id: CollectionId) => void }) {
  const { width } = useWindowDimensions();
  const { k } = useLarger();
  const one = k > 1.15 || width < 360;
  const lists = useMemo(() => {
    const by = new Map<CollectionId, { first: Happening; n: number }>();
    for (const one of all) {
      const there = by.get(one.collection.id);
      if (there) there.n += 1;
      else by.set(one.collection.id, { first: one, n: 1 });
    }
    return [...by.values()].sort((a, b) => b.n - a.n);
  }, [all]);
  return (
    <View style={styles.lists}>
      {lists.map(({ first, n }) => {
        const { id, title } = first.collection;
        const on = picked.has(id);
        return (
          <Pressable
            key={id}
            accessibilityRole="checkbox"
            aria-checked={on}
            accessibilityLabel={`${title}, ${doneCount(n, first.collection)}`}
            onPress={() => {
              haptic.step();
              onPick(id);
            }}
            style={({ pressed }) => [styles.list, { width: one ? '100%' : '50%', opacity: pressed ? 0.6 : 1 }]}>
            {on ? <Sketch mark="swipe" color="#FFE14D" seed={title.length} style={styles.swipe} /> : null}
            <View><Drawing collection={first.collection} item={first.item} size={40} /></View>
            <View style={styles.words}>
              <Text maxFontSizeMultiplier={PLAIN} style={styles.name}>{title}</Text>
              <Text maxFontSizeMultiplier={PLAIN} style={styles.count}>{doneCount(n, first.collection)}</Text>
            </View>
            <View style={styles.box}>
              <Sketch mark="box" color={PAGE.ink} strokeWidth={1.5} seed={id.length} />
              {on ? <PencilTick size={18} color={PAGE.ink} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  lists: { flexDirection: 'row', flexWrap: 'wrap' },
  list: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 60, paddingHorizontal: 5, paddingVertical: 6 },
  swipe: { left: 1, right: 1, top: 5, bottom: 5 },
  words: { flex: 1, minWidth: 0 },
  name: { fontFamily: font.inter.semibold, fontSize: 14, lineHeight: 18, color: PAGE.ink },
  count: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 17, color: LEAF.quiet },
  box: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
});
