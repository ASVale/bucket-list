import IconChevronsUp from '@tabler/icons-react-native/IconChevronsUp';
import { useId } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeOut, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { font } from '@/theme/fonts';
import { useLive } from '@/ui/a11y/Live';

import { haptic } from '../shared/haptics';
import { printedWidth } from './hand';
import { Hand } from './Ink';
import type { PadLayout } from './layout';
import { colour } from './palette';

/** How far the foot must be pulled up before letting go tears the sheet off. */
const PULL = 230;
const LET_GO = 0.52;

export interface StripWords {
  title: string;
  note: string;
  /** Read out in place of the two. */
  label?: string;
}

/** The printed strip at the foot of the sheet. Pull it up, or press it. */
export function Strip({ words, layout, lift, canPull, disabled, armed, onArmed, onPulling, onPress, onTear }: {
  words: StripWords;
  layout: PadLayout;
  /** 0 flat, 1 pulled right up. */
  lift: SharedValue<number>;
  canPull: boolean;
  /** There is nothing to do here yet: a label, not a button. */
  disabled: boolean;
  /** Pulled far enough that letting go will tear. */
  armed: boolean;
  onArmed: (armed: boolean) => void;
  /** A pull has begun (true), or been let go of however far it got (false). */
  onPulling: (pulling: boolean) => void;
  onPress: () => void;
  onTear: () => void;
}) {
  const { pad, foot, scale, grow, text } = layout;
  const arm = (on: boolean) => {
    if (on) haptic.thud();
    else haptic.step();
    onArmed(on);
  };
  const pan = usePanGesture({
    enabled: canPull,
    activeOffsetY: [-8, 100000],
    onActivate: () => {
      'worklet';
      scheduleOnRN(onPulling, true);
    },
    onUpdate: (event) => {
      'worklet';
      const before = lift.value >= LET_GO;
      // It gets heavier the further it is pulled.
      const pulled = Math.max(0, -event.translationY) / PULL;
      lift.set(Math.min(1, pulled / (1 + pulled * 0.25)));
      const now = lift.value >= LET_GO;
      if (now !== before) scheduleOnRN(arm, now);
    },
    onFinalize: () => {
      'worklet';
      scheduleOnRN(onPulling, false);
      if (lift.value >= LET_GO) scheduleOnRN(onTear);
      else lift.set(withSpring(0, { damping: 15, stiffness: 190 }));
    },
  });
  const size = Math.min(17 * scale * grow, (pad.w - text - 46) / printedWidth(words.title, 1));
  const note = 16.5 * scale * grow;
  return (
    <GestureDetector gesture={pan} touchAction="none">
      <Pressable
        accessibilityRole={disabled ? 'text' : 'button'}
        accessibilityLabel={words.label ?? `${words.title}. ${words.note}`}
        disabled={disabled}
        onPress={onPress}
        style={[styles.strip, { height: foot, paddingLeft: Math.max(10, text - 26) }]}>
        <Perforation width={pad.w} />
        {disabled ? <View style={{ width: 20 }} /> : <IconChevronsUp size={20} color={colour.print} strokeWidth={2.2} />}
        <View style={styles.words}>
          <Text allowFontScaling={false} numberOfLines={1} style={[styles.title, { fontSize: size, lineHeight: size * 1.25 }]}>
            {armed ? 'Let go to tear it off' : words.title}
          </Text>
          <Hand size={note} weight="semibold" tone={colour.note} numberOfLines={grow > 1 ? 2 : 1} style={grow > 1 && { lineHeight: note }}>
            {words.note}
          </Hand>
        </View>
        <Curl size={Math.round(foot * 0.68)} />
      </Pressable>
    </GestureDetector>
  );
}

/** Dashes along the top of the strip. Drawn: one-sided dashed borders are not dependable. */
function Perforation({ width }: { width: number }) {
  return (
    <Svg width={width} height={3} style={styles.perforation}>
      <Path d={`M0 1.5H${width}`} stroke={colour.print} strokeWidth={1.6} strokeDasharray="6 4.5" />
    </Svg>
  );
}

/** The corner that never lies flat. */
function Curl({ size: s }: { size: number }) {
  const id = `curl${useId().replace(/\W/g, '')}`;
  return (
    <Svg width={s + 8} height={s + 8} style={styles.curl}>
      <Defs>
        <LinearGradient id={id} x1="1" y1="1" x2="0" y2="0">
          <Stop offset="0.48" stopColor="#BDB6A2" />
          <Stop offset="0.62" stopColor="#EDE8DA" />
          <Stop offset="0.82" stopColor="#FFFEF9" />
          <Stop offset="1" stopColor="#E4DECD" />
        </LinearGradient>
      </Defs>
      <Path d={`M${s + 8} 8L8 ${s + 8}H${s + 8}Z`} fill="#EDE8DB" />
      <Path d={`M${s + 8} 4Q${s * 0.5} ${s * 0.18} 5 5Q${s * 0.2} ${s * 0.55} 4 ${s + 8}Z`} fill="#4A3C20" opacity={0.08} />
      <Path d={`M${s + 8} 8Q${s * 0.55} ${s * 0.3} 9 9Q${s * 0.3} ${s * 0.6} 8 ${s + 8}Z`} fill={`url(#${id})`} />
    </Svg>
  );
}

/** Asked when the strip is pressed: what tearing off will do, in as many words. */
export function AskSlip({ question, consequence, yes, layout, onYes, onNo }: {
  question: string;
  consequence: string;
  yes: string;
  layout: PadLayout;
  onYes: () => void;
  onNo: () => void;
}) {
  const { grow, text } = layout;
  const print = { fontSize: 18 * grow };
  const answer = { fontSize: 16 * grow };
  const live = useLive(`${question} ${consequence}`);
  return (
    <Animated.View
      entering={FadeIn.duration(150)}
      exiting={FadeOut.duration(120)}
      {...live}
      style={[styles.ask, { paddingLeft: Math.min(text, 24) }]}>
      <Perforation width={layout.pad.w} />
      <Text allowFontScaling={false} accessibilityRole="header" style={[styles.title, print]}>{question}</Text>
      <Hand size={19 * grow} weight="semibold" tone={colour.note} style={{ marginTop: 2 }}>{consequence}</Hand>
      <View style={styles.answers}>
        <Pressable accessibilityRole="button" onPress={onYes} style={({ pressed }) => [styles.yes, pressed && styles.pressed]}>
          <Text allowFontScaling={false} style={[styles.title, styles.yesText, answer]}>{yes}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onNo} style={({ pressed }) => [styles.no, pressed && styles.pressed]}>
          <Text allowFontScaling={false} style={[styles.title, answer]}>Not yet</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  strip: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  perforation: { position: 'absolute', left: 0, top: -1 },
  words: { flex: 1, paddingRight: 44 },
  title: { fontFamily: font.yeseva.regular, color: colour.print, includeFontPadding: false },
  curl: { position: 'absolute', right: 0, bottom: 0 },
  ask: {
    position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 14, paddingRight: 16, paddingBottom: 14,
    backgroundColor: colour.paper, boxShadow: '0px -6px 14px rgba(70,56,28,0.14)',
  },
  answers: { flexDirection: 'row', gap: 10, marginTop: 10 },
  yes: { flex: 1.4, minHeight: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: colour.print, borderRadius: 3 },
  no: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderWidth: 1.6, borderColor: colour.print, borderRadius: 3 },
  pressed: { opacity: 0.7 },
  yesText: { color: '#FFFDF6' },
});
