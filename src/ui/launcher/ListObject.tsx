import { useRouter } from 'expo-router';
import { memo } from 'react';
import { Pressable } from 'react-native';
import { useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { examplesOn, type Collection } from '@/core';
import { preloadForm } from '@/forms/registry';
import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import { useList } from '@/state/useList';

import { progressLine } from './format';
import { listPath } from '../shell/openOnList';
import { miniatureFor } from './miniatures';

/** What a list is called, how far along it is and what is next, spoken. */
export function useSpokenList(collection: Collection): string {
  const list = useList(collection.id);
  const example = useStore((state) => examplesOn(state.trackers[collection.id]) > 0);
  return [
    collection.title,
    example ? 'example' : null,
    list ? progressLine(list.stats, collection.wording) : null,
    list?.next ? `next: ${list.next.title}` : null,
  ]
    .filter(Boolean)
    .join(', ');
}

/** One list on the desk: its object, wired to its data and to the route. */
export const ListObject = memo(function ListObject({
  collection,
  width,
  height,
  compact = false,
  reach = 0,
  onLongPress,
}: {
  collection: Collection;
  width: number;
  height: number;
  compact?: boolean;
  /** How far below it a press still counts: over a caption, where it has one. */
  reach?: number;
  onLongPress?: () => void;
}) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const list = useList(collection.id);
  const label = useSpokenList(collection);
  const press = useSharedValue(0);
  const { Component } = miniatureFor(collection.formId);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={onLongPress ? 'Opens this list. Press and hold to arrange your lists' : 'Opens this list'}
      onPressIn={() => {
        haptic.tap();
        // Its form is on its way before the finger is lifted.
        preloadForm(collection.formId);
        if (!reduced) press.set(withTiming(1, { duration: 150 }));
      }}
      onPressOut={() => press.set(withSpring(0, { damping: 13, stiffness: 190 }))}
      onPress={() => router.push(listPath(collection.id))}
      onLongPress={onLongPress}
      delayLongPress={420}
      hitSlop={reach ? { bottom: reach } : undefined}
      style={({ pressed }) => ({ width, height, opacity: reduced && pressed ? 0.7 : 1 })}>
      <Component
        collection={collection}
        stats={list?.stats ?? null}
        next={list?.next ?? null}
        todo={list?.todo}
        latest={list?.done[0] ?? null}
        done={list?.done}
        compact={compact}
        width={width}
        height={height}
        press={press}
      />
    </Pressable>
  );
});
