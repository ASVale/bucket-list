import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { useGrown } from '../engines/useGrown';
import { haptic } from '../shared/haptics';
import type { Metrics } from './metrics';
import { C } from './palette';

const [W, H] = [44, 56];

/** A bookmark in the edge of a long list: take hold of it and go straight to anywhere in the pile. */
export function Scrubber({ m, progress, label, whereAt, onSeek }: {
  m: Metrics;
  /** How far down the list is, from 0 to 1. */
  progress: SharedValue<number>;
  label: string;
  whereAt(share: number): { title: string; at: string };
  onSeek(share: number): void;
}) {
  const [told, setTold] = useState<{ title: string; at: string } | null>(null);
  const slip = Math.min(210 * useGrown(), m.width - 60);
  const start = useSharedValue(0);
  const [top, run] = [m.listTop + 26, m.height - m.listTop - 26 - H - Math.max(m.bottom, 12)];
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: progress.value * run }] }));
  const seek = (share: number) => {
    onSeek(share);
    const next = whereAt(share);
    setTold((now) => {
      if (now?.at === next.at) return now;
      haptic.step();
      return next;
    });
  };
  const pan = usePanGesture({
    onBegin: (event) => {
      'worklet';
      start.set(progress.get() - event.absoluteY / run);
    },
    onUpdate: (event) => {
      'worklet';
      const share = Math.min(1, Math.max(0, start.get() + event.absoluteY / run));
      progress.set(share);
      scheduleOnRN(seek, share);
    },
    onFinalize: () => {
      'worklet';
      scheduleOnRN(setTold, null);
    },
  });
  const step = (by: number) => {
    const share = Math.min(1, Math.max(0, progress.get() + by));
    progress.set(share);
    onSeek(share);
  };
  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => step(nativeEvent.actionName === 'increment' ? 0.1 : -0.1)}
        style={[{ position: 'absolute', right: 0, top, width: W, height: H }, style]}>
        <Svg width={W} height={H} style={styles.all}>
          <Path d="M24 7H44V53H24L31 30Z" fill="#050302" opacity={0.45} transform="translate(-1 3)" />
          <Path d="M22 5H44V51H22L29 28Z" fill={C.ribbon} />
          <Path d="M24.5 7.3H44M24.5 48.7H44" stroke="#FFF0CC" strokeOpacity={0.5} strokeWidth={0.8} strokeDasharray="2.4 1.8" />
          <Path d="M33.5 23L37 19L40.5 23M33.5 33L37 37L40.5 33" stroke={C.cream} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
        {told ? (
          <View pointerEvents="none" style={[styles.slip, { width: slip }]}>
            <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.told}>{told.title}</Text>
            <Text maxFontSizeMultiplier={PAINTED} style={[styles.told, styles.at]}>{told.at}</Text>
          </View>
        ) : null}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  all: { position: 'absolute', left: 0, top: 0 },
  slip: { position: 'absolute', right: 40, top: 4, minHeight: 44, paddingHorizontal: 14, paddingVertical: 8, justifyContent: 'center', backgroundColor: C.paper, boxShadow: '0px 6px 14px rgba(0,0,0,0.5)', transform: [{ rotate: '-1deg' }] },
  told: { fontFamily: font.jost.medium, fontSize: 15, lineHeight: 19, color: C.print, userSelect: 'none' },
  at: { fontSize: 13, lineHeight: 17, color: '#6A5A43' },
});
