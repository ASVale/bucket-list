import { useEffect, type RefObject } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewInstance } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { haptic } from '../shared/haptics';
import type { FormTabs } from '../shared/tabs';
import { SwelledRule } from './Drawn';
import type { Box } from './layout';
import { C } from './palette';
import { face, fitLine, widthOf } from './type';

/** Two names on one gold rule; its lozenge stands under whichever is on the screen. */
export function Tabs({ tabs, box, scale, landing, target }: { tabs: FormTabs; box: Box; scale: number; landing: SharedValue<number>; target: RefObject<ViewInstance | null> }) {
  const reduced = useReducedMotion();
  const at = useSharedValue(tabs.tab === 'todo' ? 0 : 1);
  const to = tabs.tab === 'todo' ? 0 : 1;
  useEffect(() => {
    at.set(withTiming(to, { duration: reduced ? 0 : 340, easing: Easing.inOut(Easing.cubic) }));
  }, [at, to, reduced]);
  const half = box.w / 2;
  const room = (count: number) => (scale > 1 ? Math.max(half - 58, half - 16 - widthOf(String(count), 'italic', 16.5 * scale)) : half - 58);
  const sliding = useAnimatedStyle(() => ({ transform: [{ translateX: at.get() * half }] }));
  const lit = useAnimatedStyle(() => ({ transform: [{ scale: 1 + landing.get() * 0.12 }] }));
  return (
    <View {...tabs.listProps} style={[styles.tabs, { left: box.x, top: box.y, width: box.w, height: box.h }]}>
      {[tabs.todo, tabs.done].map((one) => (
        <Pressable
          key={one.id}
          {...one.props}
          onPress={() => {
            haptic.tap();
            one.props.onPress();
          }}
          style={styles.tab}>
          <Animated.View style={[styles.label, one.id === 'done' && lit]}>
            <View ref={one.id === 'done' ? target : undefined} collapsable={false} style={styles.label}>
              <Text allowFontScaling={false} style={[styles.word, { fontSize: fitLine(one.label, room(one.count), 16.5 * scale, 0.08) }, one.selected ? styles.on : styles.off]}>{one.label}</Text>
              <Text allowFontScaling={false} style={[styles.count, { fontSize: 16.5 * scale }, one.selected && styles.countOn]}>{one.count}</Text>
            </View>
          </Animated.View>
        </Pressable>
      ))}
      <View pointerEvents="none" style={styles.line} />
      <Animated.View pointerEvents="none" style={[styles.mark, { width: half }, sliding]}>
        <View style={styles.gap} />
        <View><SwelledRule width={Math.min(150, half - 10)} /></View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { position: 'absolute', flexDirection: 'row' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 6 },
  label: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  // The room round it is for its glow, which the edge of the text would cut.
  word: { fontFamily: face.name, letterSpacing: 1.3, paddingHorizontal: 12, paddingVertical: 9, marginHorizontal: -12, marginVertical: -9 },
  on: { color: C.lamp, textShadowColor: 'rgba(255,244,214,0.45)', textShadowRadius: 10, textShadowOffset: { width: 0, height: 0 } },
  off: { color: C.dim },
  count: { fontFamily: face.aside, color: C.dim, paddingRight: 2 },
  countOn: { color: C.lit },
  line: { position: 'absolute', left: 0, right: 0, bottom: 5.5, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(217,191,122,0.28)' },
  mark: { position: 'absolute', left: 0, bottom: 0, alignItems: 'center' },
  gap: { position: 'absolute', top: 0, height: 12, width: 34, backgroundColor: C.screen },
});
