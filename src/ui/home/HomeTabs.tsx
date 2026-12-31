import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type ViewInstance } from 'react-native';
import Animated, { interpolate, useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { LIST_SORTS } from '../listSorts';
import { colors, minTouch } from '../tokens';
import { useHome, type HomeTab } from './homeStore';
import { swipePath } from './swipe';

export const TABS: readonly HomeTab[] = ['lookBack', 'errands'];
const AnimatedPath = Animated.createAnimatedComponent(Path);

const SIZE = 25;
const GAP = 22;
/** How wide the names come out at `SIZE`, for the first drawing: they are measured after it. */
const GUESS: Record<HomeTab, number> = { lookBack: 142, errands: 93 };

/** The size at which both names go in a width, as a share of the usual. */
export const tabScale = (room: number) => Math.max(0.7, (room - GAP) / (GUESS.lookBack + GUESS.errands));

/**
 * The page's title is its two tabs. The highlighter follows the finger from one
 * to the other: `progress` is 0 on the first and 1 on the second.
 */
export function HomeTabs({ progress, scale, onGo }: {
  progress: SharedValue<number>;
  scale: number;
  onGo: (tab: HomeTab) => void;
}) {
  const tab = useHome((state) => state.tab);
  const [measured, setMeasured] = useState<Partial<Record<HomeTab, number>>>({});
  const first = measured.lookBack ?? GUESS.lookBack * scale;
  const second = measured.errands ?? GUESS.errands * scale;
  const stroke = useAnimatedProps(() => {
    const at = Math.min(1, Math.max(0, progress.get()));
    return { d: swipePath(interpolate(at, [0, 1], [0, first + GAP]), interpolate(at, [0, 1], [first + 14, second + 14]), scale) };
  }, [first, second, scale]);

  const box = useRef<ViewInstance>(null);
  useEffect(() => {
    const row = box.current as unknown as HTMLElement | null;
    if (Platform.OS !== 'web' || !row?.addEventListener) return;
    const onKey = (event: KeyboardEvent) => {
      const to = event.key === 'ArrowRight' || event.key === 'End' ? 1 : event.key === 'ArrowLeft' || event.key === 'Home' ? 0 : null;
      if (to === null) return;
      event.preventDefault();
      onGo(TABS[to]);
      row.querySelectorAll<HTMLElement>('[role="tab"]')[to]?.focus();
    };
    row.addEventListener('keydown', onKey);
    return () => row.removeEventListener('keydown', onKey);
  }, [onGo]);

  return (
    <View ref={box} accessibilityRole="tablist" accessibilityLabel="Your lists" style={styles.row}>
      <Svg pointerEvents="none" width={first + second + GAP + 14} height={54 * scale} style={styles.stroke}>
        <AnimatedPath animatedProps={stroke} fill={colors.highlighter} />
      </Svg>
      {TABS.map((one) => {
        const on = one === tab;
        return (
          <Pressable
            key={one}
            accessibilityRole="tab"
            accessibilityLabel={LIST_SORTS[one].many}
            aria-selected={on}
            // One stop on the way through the page: the arrow keys go between them.
            tabIndex={on ? 0 : -1}
            onPress={() => {
              haptic.step();
              onGo(one);
            }}
            hitSlop={{ left: 8, right: 8 }}
            onLayout={({ nativeEvent: { layout } }) =>
              setMeasured((was) => (Math.abs((was[one] ?? 0) - layout.width) < 0.5 ? was : { ...was, [one]: layout.width }))
            }
            style={[styles.tab, { minHeight: Math.max(minTouch, 54 * scale) }]}>
            <Text
              allowFontScaling={false}
              numberOfLines={1}
              style={[styles.name, { fontSize: SIZE * scale, lineHeight: 32 * scale, letterSpacing: -scale }, on && styles.on]}>
              {LIST_SORTS[one].many}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: GAP },
  stroke: { position: 'absolute', left: -7, top: 0, overflow: 'visible' },
  tab: { justifyContent: 'center' },
  name: { fontFamily: font.inter.bold, color: '#716B5F' },
  on: { color: colors.ink },
});
