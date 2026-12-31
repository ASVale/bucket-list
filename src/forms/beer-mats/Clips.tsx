import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { font } from '@/theme/fonts';

import { haptic } from '../shared/haptics';
import type { FormTab, FormTabs } from '../shared/tabs';
import { clipSheet, STEM } from './draw/clips';
import { fitText, widthOf } from './fitText';
import type { Metrics } from './metrics';
import { C } from './palette';
import { Printed, Words } from './Printed';

/** How far a pulled pump comes down. */
const PULL = 4;

/** The two tabs: a pair of hand pumps. The one that has been pulled is what is on the bar. */
export function Clips({ tabs, metrics: m, still }: { tabs: FormTabs; metrics: Metrics; /** A mat is in the air. */ still: boolean }) {
  const { y, w, h, gap } = m.clips;
  return (
    <View {...tabs.listProps} pointerEvents="box-none" style={[styles.pair, { top: y, height: h, gap }]}>
      {[tabs.todo, tabs.done].map((tab, at) => (
        <Clip key={tab.id} tab={tab} w={w} h={h} handle={at === 0 || (m.width + gap + w) / 2 + 14 < m.plate.x + m.plate.w} grown={m.grown} still={still} />
      ))}
    </View>
  );
}

function Clip({ tab, w, h, handle, grown, still }: { tab: FormTab; w: number; h: number; /** Its handle goes up behind the sign; one with no sign to go behind is left out. */ handle: boolean; grown: number; still: boolean }) {
  const reduced = useReducedMotion();
  const { selected } = tab;
  const pull = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    const to = selected ? 1 : 0;
    pull.set(reduced ? withTiming(to, { duration: 0 }) : withSpring(to, { damping: 11, stiffness: 260, mass: 0.7 }));
  }, [pull, reduced, selected]);
  const pulled = useAnimatedStyle(() => ({ transform: [{ translateY: -PULL / 2 + pull.get() * PULL }] }));

  const count = String(tab.count);
  const countW = count.length * 10.5 * grown;
  const name = fitText(tab.label, { width: w - h * 0.6 - countW - 8, maxLines: 1, max: h * 0.45, min: 12 });
  const line = name.lines[0] ?? '';
  // Clear of the swept top, and of the barley at the foot.
  return (
    <Animated.View style={[{ width: w, height: h }, pulled]}>
      <Pressable
        {...tab.props}
        onPress={() => {
          if (still || selected) return;
          haptic.thud();
          tab.props.onPress();
        }}
        style={StyleSheet.absoluteFill}>
        <View style={[styles.clip, !handle && styles.cut, { bottom: -STEM }]}>
          <Printed sheet={clipSheet(w, h, selected)} x={12} y={handle ? -STEM : -STEM + 2} />
        </View>
        <View pointerEvents="none" style={[styles.face, { paddingBottom: h * 0.04 }]}>
          <Words numberOfLines={1} style={[styles.name, { width: widthOf(line, name.size, 0.045) + 6, fontSize: name.size, lineHeight: name.size * 1.1, letterSpacing: name.size * 0.045, color: selected ? '#7E0F20' : '#EBD9A8' }]}>
            {line}
          </Words>
          <Words style={[styles.count, { fontSize: h * 0.4, lineHeight: h * 0.44, color: selected ? C.ink : '#EBD9A8' }]}>{count}</Words>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pair: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center' },
  clip: { position: 'absolute', left: -12, right: -12, top: 0 },
  cut: { top: -2, overflow: 'hidden' },
  face: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  name: { fontFamily: font.barlow.bold, textTransform: 'uppercase', textAlign: 'center' },
  count: { fontFamily: font.caveat.bold },
});
