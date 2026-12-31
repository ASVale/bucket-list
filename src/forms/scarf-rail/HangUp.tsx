import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming,
} from 'react-native-reanimated';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { LiveView } from '@/ui/a11y/Live';
import { PAINTED } from '@/ui/a11y/textScale';

import { haptic } from '../shared/haptics';
import { SheetImage } from '../shared/SheetImage';
import { useSheet, type Sheet } from '../shared/sheets';
import { NOW } from '../shared/turns';
import { useClubhouse } from './clubhouse';
import { rowsOf } from './draw/knit';
import { AGES, tagSheet } from './draw/paper';
import { boardSheet, hookSheet, knobSheet } from './draw/room';
import { fringeOf, fringeSheet, hangingSheet, LABEL } from './draw/scarves';
import type { Metrics } from './metrics';
import { weave, type Look } from './pattern';
import { DateLabel } from './Scarf';
import { nameSize } from './Tag';
import { labelDate } from './wording';

/** The roll drops, slowly to begin with: it has to start turning. */
const DROP_MS = 980;
const BOARD = 24;

function sizes(m: Metrics) {
  const w = m.wide ? 112 : m.height < 640 ? 78 : 96;
  const top = m.header.title + 34;
  const length = Math.round(Math.min(m.height - top - 120, w * 5.4));
  return { w, top, length };
}
const sheetFor = (look: Look, m: Metrics, face: Parameters<typeof hangingSheet>[3]): Sheet => {
  const { w, length } = sizes(m);
  return hangingSheet(look, w, length, face, 2.5);
};

/**
 * One more for the rail. The lights go down, its tag drops off the hook, and
 * the scarf unrolls down the wall: the roll turning and shrinking as it goes,
 * the tassels flung out at the bottom, the whole length of it swinging until it
 * hangs still and the date is sewn on. Only then is it ticked. Afterwards it
 * goes off to join the others.
 */
export function HangUp({ item, tag: hung, onHung, onGone }: { item: ItemView; tag: 'big' | 'small'; onHung(): void; onGone(): void }) {
  const { m, lookOf, hookOf, face, words } = useClubhouse();
  const reduced = useReducedMotion();
  const look = lookOf(item);
  const { w, top, length } = sizes(m);
  const sheet = useMemo(() => sheetFor(look, m, face), [look, m, face]);
  const painted = useSheet(sheet, NOW) !== '';
  // Never kept waiting for its picture for long.
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 900);
    return () => clearTimeout(timer);
  }, []);
  const ready = painted || late;

  const lights = useSharedValue(0);
  const drop = useSharedValue(0);
  const tag = useSharedValue(0);
  const fling = useSharedValue(0);
  const swing = useSharedValue(0);
  const label = useSharedValue(0);
  const away = useSharedValue(0);

  const [today] = useState(() => new Date().toISOString());
  const after = useRef({ onHung, onGone });
  useEffect(() => {
    after.current = { onHung, onGone };
  });
  useEffect(() => {
    if (!ready) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, then: () => void) => timers.push(setTimeout(then, ms));
    lights.set(withTiming(1, { duration: 220 }));
    if (reduced) {
      tag.set(1);
      drop.set(1);
      fling.set(1);
      label.set(withTiming(1, { duration: 200 }));
      at(260, () => haptic.thud());
      at(420, () => after.current.onHung());
      at(1300, () => away.set(withTiming(1, { duration: 200 })));
      at(1520, () => after.current.onGone());
    } else {
      const start = 330;
      const landed = start + DROP_MS;
      tag.set(withDelay(120, withTiming(1, { duration: 760, easing: Easing.in(Easing.quad) })));
      drop.set(withDelay(start, withTiming(1, { duration: DROP_MS, easing: Easing.bezier(0.5, 0.05, 0.72, 0.9) })));
      [0.3, 0.55, 0.75, 0.9].forEach((part) => at(start + DROP_MS * part, () => haptic.step()));
      fling.set(withDelay(landed - 70, withSpring(1, { damping: 7, stiffness: 150, mass: 0.7 })));
      swing.set(withDelay(landed - 60, withSequence(
        withTiming(1, { duration: 130, easing: Easing.out(Easing.quad) }),
        withSpring(0, { damping: 4.2, stiffness: 62, mass: 1 }),
      )));
      at(landed, () => haptic.thud());
      label.set(withDelay(landed + 330, withTiming(1, { duration: 190, easing: Easing.in(Easing.cubic) })));
      at(landed + 520, () => haptic.step());
      at(landed + 700, () => after.current.onHung());
      // The sheet that asks how it was is up by now; this is behind it.
      at(landed + 1550, () => away.set(withTiming(1, { duration: 420, easing: Easing.in(Easing.cubic) })));
      at(landed + 2000, () => after.current.onGone());
    }
    return () => timers.forEach(clearTimeout);
  }, [ready, reduced, lights, drop, tag, fling, swing, label, away]);

  const dim = useAnimatedStyle(() => ({ opacity: lights.value * (1 - away.value) }));
  const middle = m.width / 2;
  const target = m.header.tabs.x + m.header.tabs.w * 0.75 - middle;
  const whole = useAnimatedStyle(() => {
    const gone = away.value;
    return {
      opacity: lights.value * (1 - gone * gone),
      transform: [{ translateX: target * gone }, { translateY: -30 * gone }, { scale: 1 - gone * 0.86 }],
    };
  });
  const hanging = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value * 5.5}deg` }] }));
  const shown = useAnimatedStyle(() => ({ height: Math.max(0, drop.value * length) }));
  const big = w * 0.31;
  // The roll: as thick as what is left of it.
  const roll = useAnimatedStyle(() => {
    const now = drop.value;
    const r = Math.max(4, big * Math.sqrt(1 - now * 0.97));
    return { opacity: now >= 0.995 ? 0 : 1, height: r * 2, transform: [{ translateY: now * length - r * 0.7 }] };
  });
  const wound = useAnimatedStyle(() => {
    const now = drop.value;
    // What is on the outside of it is what comes next, going the other way.
    return { transform: [{ translateY: -(length - Math.min(length, now * length + big * 2)) }, { scaleY: -1 }] };
  });
  const tassels = useAnimatedStyle(() => {
    const now = fling.value;
    return { opacity: drop.value > 0.985 ? 1 : 0, transform: [{ scaleY: 0.25 + 0.75 * now }, { rotate: `${swing.value * 13 + (1 - now) * -10}deg` }] };
  });
  const sewn = useAnimatedStyle(() => {
    const now = label.value;
    return { opacity: now === 0 ? 0 : 1, transform: [{ scale: 1.7 - 0.7 * now }, { rotate: `${(1 - now) * -8}deg` }] };
  });
  const falling = useAnimatedStyle(() => {
    const now = tag.value;
    return {
      opacity: now >= 1 ? 0 : 1,
      transform: [{ translateX: now * 58 + Math.sin(now * 9) * 13 }, { translateY: now * m.height * 0.72 }, { rotate: `${now * 78 + Math.sin(now * 11) * 24}deg` }],
    };
  });

  const rows = rowsOf({ w, length });
  const labelY = ((weave(look, rows, LABEL).to + 6) / rows) * length;
  const long = fringeOf(w);
  const large = hung === 'big';
  const size = large ? m.big : m.small;
  const type = nameSize(item.title, (size.w - 10) / m.grown, size.name);
  return (
    <LiveView
      accessible
      accessibilityLabel={`${item.title}: ${words.went}. The scarf goes up.`}
      style={[StyleSheet.absoluteFill, styles.over]}>
      <Animated.View style={[StyleSheet.absoluteFill, dim]}>
        <LinearGradient colors={['rgba(24,9,5,0.72)', 'rgba(24,9,5,0.86)', 'rgba(14,4,2,0.95)']} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top, height: length + 90, transformOrigin: 'top center' }, whole]}>
        <SheetImage sheet={boardSheet(Math.min(m.width - 60, 380), BOARD)} x={middle - Math.min(m.width - 60, 380) / 2} y={-10} />
        <SheetImage sheet={hookSheet(1.8)} x={middle - 14.4} y={-20} />
        <Animated.View style={[{ position: 'absolute', left: middle - w / 2, top: 14, width: w, height: length + long, transformOrigin: 'top center' }, hanging]}>
          <Animated.View style={[{ position: 'absolute', left: 0, top: length - 3, width: w, height: long, transformOrigin: 'top center' }, tassels]}>
            <SheetImage sheet={fringeSheet(look, w, long)} first />
          </Animated.View>
          <Animated.View style={[styles.window, { left: -16, width: w + 40 }, shown]}>
            <SheetImage sheet={sheet} x={16} first />
          </Animated.View>
          <Animated.View style={[styles.roll, { left: -2, width: w + 4 }, roll]}>
            <Animated.View style={[{ width: w + 4, height: length }, wound]}>
              <SheetImage sheet={sheet} x={2} first />
            </Animated.View>
            <LinearGradient
              colors={['rgba(255,245,225,0.10)', 'rgba(255,245,225,0.32)', 'rgba(20,8,4,0.05)', 'rgba(16,6,3,0.62)', 'rgba(16,6,3,0.86)']}
              locations={[0, 0.2, 0.46, 0.82, 1]}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <Animated.View style={[{ position: 'absolute', left: 8, top: labelY }, sewn]}>
            <DateLabel date={labelDate(today)} w={w - 16} scale={1.75} />
          </Animated.View>
        </Animated.View>
        <SheetImage sheet={knobSheet(1.8)} x={middle - 10} y={5} />
        <Animated.View style={[{ position: 'absolute', left: middle - size.w / 2, top: 12, width: size.w, height: size.h, transformOrigin: 'top center' }, falling]}>
          <SheetImage sheet={tagSheet(large ? 'yellow' : 'manila', size.w, size.h, hookOf(item) % AGES)} first />
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={3} style={[styles.name, { width: size.w, fontSize: type, lineHeight: type }]}>{item.title}</Text>
        </Animated.View>
      </Animated.View>
    </LiveView>
  );
}

const styles = StyleSheet.create({
  over: { zIndex: 5, overflow: 'hidden' },
  window: { position: 'absolute', top: 0, overflow: 'hidden' },
  roll: { position: 'absolute', top: 0, overflow: 'hidden', borderRadius: 5, boxShadow: '4px 7px 9px rgba(10,3,1,0.55)' },
  name: { position: 'absolute', top: 40, paddingHorizontal: 6, fontFamily: font.barlow.bold, textAlign: 'center', textTransform: 'uppercase', color: '#3A2B06' },
});
