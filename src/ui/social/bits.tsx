/** Small pieces every friends page is made of. */
import { useRouter, type Href } from 'expo-router';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, FadeOut, ReduceMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Grain } from '@/forms/shared/Grain';
import { haptic } from '@/forms/shared/haptics';
import type { BackendError, Result } from '@/services/backend/types';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { colors, minTouch, space, type } from '../tokens';
import { page } from './look';
import { problemOf, type Problem } from './words';
import { LiveView, useLive, wordsIn } from '../a11y/Live';

/** The rose sugar paper everything is stuck to. */
export function SugarPaper() {
  return (
    <View pointerEvents="none" style={styles.sugar}>
      <Grain opacity={0.2} frequency={0.55} blendMode="srcOver" style={styles.grain} />
    </View>
  );
}

/** Go back, or somewhere sensible if this page was opened from an address. */
export function useBack(home: Href = '/friends' as Href): () => void {
  const router = useRouter();
  return useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace(home);
  }, [router, home]);
}

export function BackButton({ onPress, label = 'Back' }: { onPress: () => void; label?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.back, { opacity: pressed ? 0.5 : 1 }]}>
      <Svg width={24} height={18}>
        <Path d="M22 9.4Q12 8 3 9.2M10 2L2.4 9.2L10.6 16.2" fill="none" stroke={colors.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
      <Text style={styles.backText}>{label}</Text>
    </Pressable>
  );
}

export function Heading({ children, note }: { children: string; note?: string }) {
  return (
    <View style={styles.headingRow}>
      <Text style={styles.heading} accessibilityRole="header">{children}</Text>
      {note ? <Text style={styles.headingNote}>{note}</Text> : null}
    </View>
  );
}

/** A strip of paper tape holding something on. */
export function Tape({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.tape, style]} />;
}

/** A card stuck to the page. */
export function Stuck({ children, tilt = 0, tape = true, style }: {
  children: ReactNode; tilt?: number; tape?: boolean; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.stuck, tilt ? { transform: [{ rotate: `${tilt}deg` }] } : null, style]}>
      {tape ? <Tape style={styles.stuckTape} /> : null}
      {children}
    </View>
  );
}

/** Something went wrong, said where it happened, with what to do about it. */
export function ProblemSlip({ error, onAgain }: { error: BackendError; onAgain?: () => void }) {
  const { title, text, again } = problemOf(error);
  return (
    <Stuck>
      <Text style={styles.slipTitle} accessibilityRole="alert">{title}</Text>
      <Text style={styles.slipText}>{text}</Text>
      {again && onAgain ? <TextButton label="Try again" onPress={onAgain} /> : null}
    </Stuck>
  );
}

/** Pencil outlines of what is about to be stuck in: there from the first frame, so a page never opens empty. */
export function Pencilled({ rows = 3, height = 84, label }: { rows?: number; height?: number; label: string }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={{ gap: space.md }}>
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={{ height }}>
          <Sketch mark="box" dashed color="#B49F91" seed={index + 2} />
        </View>
      ))}
    </View>
  );
}

export interface Act {
  busy: boolean;
  problem: BackendError | null;
  /** Runs it unless one is already running. True if it worked. */
  run<T>(action: () => Promise<Result<T>>): Promise<Result<T> | null>;
  clear(): void;
}

/** One thing being done at a time, and what went wrong with it if it did. */
export function useAct(): Act {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<BackendError | null>(null);
  const running = useRef(false);
  const run = useCallback(async <T,>(action: () => Promise<Result<T>>) => {
    if (running.current) return null;
    running.current = true;
    setBusy(true);
    setProblem(null);
    const result = await action();
    running.current = false;
    setBusy(false);
    if (!result.ok) {
      haptic.warned();
      setProblem(result.error);
    }
    return result;
  }, []);
  const clear = useCallback(() => setProblem(null), []);
  return { busy, problem, run, clear };
}

/** Why the last thing did not work, small enough to sit under a button. */
export function ProblemLine({ error }: { error: BackendError | null }) {
  if (!error) return null;
  const { text }: Problem = problemOf(error);
  return (
    <LiveView style={styles.line} accessibilityRole="alert">
      <Text style={styles.bang} aria-hidden>!</Text>
      <Text style={styles.lineText}>{text}</Text>
    </LiveView>
  );
}

/** What has just happened, said once. */
export function Done({ children }: { children: string }) {
  const live = useLive(wordsIn(children));
  return (
    <Animated.View
      entering={FadeInDown.duration(200).reduceMotion(ReduceMotion.System)}
      exiting={FadeOut.duration(140)}
      {...live}
      style={styles.line}>
      <PencilTick />
      <Text style={styles.lineText}>{children}</Text>
    </Animated.View>
  );
}

export function PencilTick({ size = 18, color = colors.tickGreen }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path d="M3 11.5Q6 13 7.6 17Q11 8 17.6 3" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** A small button for a row: yes in ink, no in pencil. */
export function SmallButton({ label, accessibilityLabel, onPress, ink = false, disabled = false }: {
  label: string; accessibilityLabel?: string; onPress: () => void; ink?: boolean; disabled?: boolean;
}) {
  const Button = ink && !disabled ? InkButton : PencilButton;
  return (
    <Button
      label={label}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      disabled={disabled}
      style={styles.small}
    />
  );
}

/** A choice of a few words, the chosen one run over with highlighter. */
export function Words<T extends string>({ options, value, onChange, label }: {
  options: readonly { id: T; label: string; count?: number }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <View style={styles.words} accessibilityRole="tablist" accessibilityLabel={label}>
      {options.map((option) => {
        const on = option.id === value;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="tab"
            aria-selected={on}
            accessibilityLabel={option.count ? `${option.label}, ${option.count} waiting` : option.label}
            onPress={() => {
              if (!on) haptic.step();
              onChange(option.id);
            }}
            style={({ pressed }) => [styles.word, { opacity: pressed ? 0.6 : 1 }]}>
            {on ? <Sketch mark="swipe" color={colors.highlighter} seed={option.id.length} style={styles.swipe} /> : null}
            <Text style={[styles.wordText, on && styles.wordOn]}>{option.label}</Text>
            {option.count ? (
              <View style={styles.pip}><Text style={styles.pipText} maxFontSizeMultiplier={PLAIN}>{option.count}</Text></View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  sugar: { ...StyleSheet.absoluteFill, backgroundColor: page.paper },
  grain: { opacity: 0.55 },
  back: { minHeight: minTouch, flexDirection: 'row', alignItems: 'center', gap: space.sm, alignSelf: 'flex-start', paddingRight: space.md },
  backText: { fontFamily: font.inter.medium, fontSize: 15, color: colors.ink },
  headingRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.sm, marginBottom: space.md },
  heading: { fontFamily: font.inter.bold, fontSize: type.heading, lineHeight: 26, letterSpacing: -0.4, color: colors.ink },
  headingNote: { fontFamily: font.mono.medium, fontSize: 12, color: page.pencil },
  tape: { width: 62, height: 19, backgroundColor: page.tape, borderLeftWidth: 1, borderRightWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(160,140,90,0.35)', pointerEvents: 'none' },
  stuck: { backgroundColor: colors.card, borderRadius: 2, padding: space.lg, boxShadow: `2px 5px 10px ${page.shadow}` },
  stuckTape: { position: 'absolute', top: -9, alignSelf: 'center', transform: [{ rotate: '-2deg' }] },
  slipTitle: { fontFamily: font.inter.semibold, fontSize: 17, lineHeight: 23, color: colors.ink },
  slipText: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: page.pencil, marginTop: 2 },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, paddingVertical: space.sm },
  bang: { width: 18, textAlign: 'center', fontFamily: font.mono.bold, fontSize: 18, lineHeight: 20, color: '#B3282D' },
  lineText: { flex: 1, fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: colors.ink },
  small: { minHeight: minTouch, paddingVertical: 8, paddingHorizontal: 14 },
  words: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -space.sm },
  word: { minHeight: minTouch, paddingHorizontal: space.md, flexDirection: 'row', alignItems: 'center', gap: 6 },
  swipe: { top: 8, bottom: 8 },
  wordText: { fontFamily: font.inter.medium, fontSize: 17, lineHeight: 22, color: page.pencil },
  wordOn: { fontFamily: font.inter.bold, color: colors.ink },
  pip: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: '#C93A3F', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  pipText: { fontFamily: font.mono.bold, fontSize: 11.5, lineHeight: 15, color: '#FFFFFF' },
});
