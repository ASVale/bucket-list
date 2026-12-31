import { useRouter } from 'expo-router';
import { memo } from 'react';
import { Pressable, type AccessibilityActionEvent, type GestureResponderEvent } from 'react-native';
import { useReducedMotion, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';

import { examplesOn, type Collection } from '@/core';
import { preloadForm } from '@/forms/registry';
import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import { useList } from '@/state/useList';

import { listPath } from '../shell/openOnList';
import { miniatureFor } from './miniatures';
import { useOurs } from './useOurs';

/** What a list is called, spoken. */
export function useSpokenList(collection: Collection): string {
  const example = useStore((state) => examplesOn(state.trackers[collection.id]) > 0);
  return example ? `${collection.title}, example` : collection.title;
}

const MENU = [{ name: 'menu', label: 'Move, pin, archive or settings' }];

/** One list as the thing it looks like, wired to its data and to the route. */
export const ListObject = memo(function ListObject({
  collection,
  width,
  height,
  reach = 0,
  also,
  press: shared,
  onMenu,
}: {
  collection: Collection;
  width: number;
  height: number;
  /** How far to the right of it a press still counts: over its name, where that is written beside it. */
  reach?: number;
  /** Anything else to say of it, after its name. */
  also?: string | null;
  /** 0 at rest, 1 held down, for whoever draws round it. */
  press?: SharedValue<number>;
  /** Pressed and held, or asked for by a screen reader (then with no event). */
  onMenu?: (event?: GestureResponderEvent) => void;
}) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const list = useList(collection.id);
  const label = useSpokenList(collection);
  const ours = useOurs(collection.id);
  const own = useSharedValue(0);
  const press = shared ?? own;
  const { Component } = miniatureFor(collection.formId);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={also ? `${label}, ${also}` : label}
      accessibilityHint={onMenu ? 'Opens this list. Press and hold to move, pin or archive it' : 'Opens this list'}
      accessibilityActions={onMenu ? MENU : undefined}
      onAccessibilityAction={({ nativeEvent }: AccessibilityActionEvent) => {
        if (nativeEvent.actionName === 'menu') onMenu?.();
      }}
      onPressIn={() => {
        haptic.tap();
        // Its form is on its way before the finger is lifted.
        preloadForm(collection.formId);
        if (!reduced) press.set(withTiming(1, { duration: 150 }));
      }}
      onPressOut={() => press.set(withSpring(0, { damping: 13, stiffness: 190 }))}
      onPress={() => router.push(listPath(collection.id))}
      onLongPress={onMenu}
      delayLongPress={420}
      hitSlop={reach ? { right: reach } : undefined}
      style={({ pressed }) => ({ width, height, opacity: reduced && pressed ? 0.7 : 1 })}>
      <Component
        collection={collection}
        stats={list?.stats ?? null}
        next={list?.next ?? null}
        todo={list?.todo}
        latest={list?.done[0] ?? null}
        done={list?.done}
        ours={ours}
        width={width}
        height={height}
        press={press}
      />
    </Pressable>
  );
});
