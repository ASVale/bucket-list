import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ViewInstance } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { awardById, badgeById, LEVELS, type Rarity, type Unlock } from '@/core/rewards';
import { haptic } from '@/forms/shared/haptics';
import type { BackendError } from '@/services/backend/types';
import { useRewardsStore } from '@/state/rewards';
import { font } from '@/theme/fonts';

import { useLayout } from '../../layout';
import { InkButton, PencilButton } from '../../sketch/buttons';
import { ProblemLine } from '../../social/bits';
import { colors, minTouch, space } from '../../tokens';
import { useWear } from '../wear';
import { levelKey, trophyPath } from '../words';
import { Envelope, Hero } from './Heroes';
import { END, into, LAND, mix, out, over, PRELUDE, ring, span, type Clock } from './time';

/** What the hands feel, and when. */
const CUES: Record<string, readonly [at: number, how: keyof typeof haptic][]> = {
  stamp: [[LAND, 'thud'], [LAND + 420, 'slam']],
  'enamel-pin': [[LAND, 'slam']],
  rosette: [[LAND, 'thud'], [LAND + 500, 'ticked']],
  ribbon: [[LAND - 260, 'tap'], [LAND + 290, 'thud']],
  award: [[420, 'slam'], [LAND + 420, 'ticked']],
  level: [[LAND - 60, 'tap'], [LAND + 200, 'thud']],
  title: [[LAND, 'step'], [LAND + 180, 'step'], [LAND + 360, 'step'], [LAND + 540, 'step'], [LAND + 740, 'ticked']],
  avatar: [[LAND - 260, 'tap'], [LAND + 80, 'step'], [LAND + 420, 'thud']],
};

const SPARK: Partial<Record<Rarity, string>> = { uncommon: '#E9C9A0', scarce: '#D3DBE0', rare: '#F6DC84' };

/** Kept clear round the thing itself, for the rays: they never reach the words. */
const ROOM = 30;

function wordsFor(unlock: Unlock): { over: string; name: string; line: string } {
  const { kind, refId, how, covers } = unlock;
  switch (kind) {
    case 'badge': {
      const badge = badgeById(refId);
      const best = badge && badge.tiers.length > 1 && unlock.tier === badge.tiers.length;
      return { over: badge?.hidden ? 'A surprise' : best ? 'The best there is' : 'A new badge', name: unlock.name, line: how };
    }
    case 'award':
      return { over: 'An award', name: unlock.name, line: awardById(refId)?.citation ?? how };
    case 'level':
      return { over: covers.length > 0 ? `Up ${covers.length + 1} at once` : 'It’s all kept in something new', name: unlock.name, line: LEVELS[Number(refId) - 1]?.line ?? how };
    case 'title':
      return { over: 'A new title', name: unlock.name, line: how };
    case 'avatar':
      return { over: 'Somebody new', name: unlock.name, line: how };
  }
}

export function Stage({ unlock, behind, onGone }: { unlock: Unlock; behind: readonly Unlock[]; onGone: (next: Unlock | null) => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useLayout();
  const reduced = useReducedMotion();
  const wear = useWear();
  const surprise = unlock.kind === 'badge' && (badgeById(unlock.refId)?.hidden ?? false);
  const start = surprise ? PRELUDE : 0;
  const clock = useSharedValue(reduced ? END : start);
  const seen = useSharedValue(0);
  const leaving = useSharedValue(0);
  const [over, setOver] = useState(reduced);
  const [problem, setProblem] = useState<BackendError | null>(null);
  const going = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const words = useMemo(() => wordsFor(unlock), [unlock]);

  const short = height < 640;
  const pageWidth = Math.min(width - 36, 372);
  const heroSize = Math.min(short ? 116 : 200, height * 0.3);

  useEffect(() => {
    seen.set(withTiming(1, { duration: reduced ? 180 : 260 }));
    if (reduced) {
      haptic.ticked();
      return;
    }
    clock.set(withTiming(END, { duration: END - start, easing: Easing.linear }));
    const kind = unlock.kind === 'badge' ? (badgeById(unlock.refId)?.shape ?? 'stamp') : unlock.kind;
    const cues = [...(surprise ? ([[-400, 'thud']] as const) : []), ...CUES[kind]];
    const running = [
      ...cues.map(([at, how]) => setTimeout(haptic[how], at - start)),
      setTimeout(() => setOver(true), LAND + 400 - start),
    ];
    timers.current = running;
    return () => running.forEach(clearTimeout);
    // Once, for this one unlock: the stage is keyed by it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The first tap finishes it; nobody has to sit through anything. */
  const finish = useCallback(() => {
    timers.current.forEach(clearTimeout);
    cancelAnimation(clock);
    clock.set(withTiming(END, { duration: 140 }));
    haptic.thud();
    setOver(true);
  }, [clock]);

  const leave = useCallback(
    (all = false, then?: () => void) => {
      if (going.current) return;
      going.current = true;
      leaving.set(withTiming(1, { duration: reduced ? 120 : 230, easing: Easing.in(Easing.quad) }));
      setTimeout(() => {
        const ids = all ? [unlock.id, ...behind.map(({ id }) => id)] : [unlock.id];
        useRewardsStore.getState().acknowledge(ids);
        onGone(all || then ? null : (behind[0] ?? null));
        then?.();
      }, reduced ? 120 : 230);
    },
    [behind, leaving, onGone, reduced, unlock.id],
  );
  const press = useCallback(() => (over ? leave() : finish()), [over, leave, finish]);

  // Back, or Escape, does what a tap would.
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      press();
      return true;
    });
    if (Platform.OS !== 'web') return () => back.remove();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      press();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      back.remove();
      window.removeEventListener('keydown', onKey, true);
    };
  }, [press]);
  // In a browser the keyboard must not be left behind, under all this.
  const room = useRef<ViewInstance>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const before = document.activeElement as HTMLElement | null;
    (room.current as unknown as HTMLElement | null)?.focus?.();
    return () => before?.focus?.();
  }, []);

  const scrim = useAnimatedStyle(() => ({ opacity: seen.value * (behind.length > 0 ? 1 : 1 - leaving.value) }));
  const pageStyle = useAnimatedStyle(() => {
    const x = span(clock.value, start, start + 330);
    const knock = ring(span(clock.value, LAND, LAND + 300), 1.5);
    return {
      opacity: seen.value * (1 - leaving.value),
      transform: [
        { translateY: mix(height * 0.35, 0, out(x)) + knock * 5 + into(leaving.value) * height * 0.3 },
        { rotate: `${mix(4, -0.6, out(x)) + leaving.value * 4}deg` },
        { scale: 1 - knock * 0.008 - leaving.value * 0.12 },
      ],
    };
  });
  const wearable = unlock.kind === 'title' || unlock.kind === 'avatar';
  const more = behind.length;

  return (
    <View
      ref={room}
      tabIndex={-1}
      style={styles.room}
      accessibilityViewIsModal
      role="dialog"
      aria-modal
      aria-label={`${words.over}: ${words.name}`}
      onAccessibilityEscape={() => leave()}>
      <Animated.View style={[styles.scrim, scrim]} />
      <Pressable accessible={false} tabIndex={-1} aria-hidden style={StyleSheet.absoluteFill} onPress={press} />
      <ScrollView
        style={styles.scroll}
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.centre, { minHeight: height, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }]}>
        <Pressable accessible={false} tabIndex={-1} style={styles.tapRoom} onPress={press}>
          <Animated.View style={[{ width: pageWidth }, pageStyle]}>
            {/* The ones still to come, showing at the edges. */}
            {Array.from({ length: Math.min(more, 3) }, (_, i) => (
              <View key={i} style={[styles.page, styles.under, { transform: [{ rotate: `${[2.4, -2.2, 3.6][i]}deg` }, { translateY: 3 + i * 3 }] }]} />
            ))}
            <View style={[styles.page, { paddingTop: short ? 10 : 30, paddingBottom: short ? 16 : 24 }]}>
              <View style={styles.keyline} />
              <Burst clock={clock} rarity={unlock.kind === 'level' ? 'uncommon' : unlock.rarity} size={heroSize + ROOM * 2 + 20} left={(pageWidth - heroSize - ROOM * 2 - 20) / 2} top={(short ? 10 : 30) - 10} />
              <View style={[styles.hero, { height: heroSize + ROOM * 2 }]}>
                <Hero unlock={unlock} size={heroSize} clock={clock} />
                {surprise ? <View style={styles.envelope}><Envelope size={heroSize} clock={clock} /></View> : null}
              </View>
              {/* On the card as it arrives, so that it is never a blank one. */}
              <Text style={styles.over} maxFontSizeMultiplier={1.3}>{words.over}</Text>
              <Rise clock={clock} at={LAND + 60}>
                <Text style={[styles.name, short && styles.nameShort]} accessibilityRole="header" accessibilityLiveRegion="polite" maxFontSizeMultiplier={1.3}>{words.name.replace(/ (?=[IVX]+$)/, '\u00A0')}</Text>
                <Text style={styles.line} maxFontSizeMultiplier={1.3}>{words.line}</Text>
              </Rise>
              <Below clock={clock} leaving={leaving} on={over}>
            {wearable ? (
              <View style={styles.buttons}>
                <InkButton
                  style={styles.button}
                  label="Wear it"
                  onPress={async () => {
                    const failed = await wear({ kind: unlock.kind as 'title' | 'avatar', id: unlock.refId });
                    if (failed) setProblem(failed);
                    else leave();
                  }}
                />
                <PencilButton style={styles.button} label="Not now" onPress={() => leave()} />
              </View>
            ) : (
              <View style={styles.buttons}>
                <InkButton style={styles.button} label={unlock.kind === 'level' ? 'Carry on' : 'Into the cabinet'} onPress={() => leave()} />
                <PencilButton
                  style={styles.button}
                  label="Look closer"
                  onPress={() => leave(false, () => router.push(trophyPath(unlock.kind === 'level' ? levelKey(Number(unlock.refId)) : unlock.refId) as Href))}
                />
              </View>
            )}
            {problem ? <View style={styles.problem}><ProblemLine error={problem} /></View> : null}
              </Below>
            </View>
            <Scraps clock={clock} rarity={unlock.rarity} award={unlock.kind === 'award'} width={pageWidth} y={(short ? 10 : 30) + ROOM + heroSize / 2} />
          </Animated.View>
          <Below clock={clock} leaving={leaving} on={over}>
            {more > 0 ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`${more} more to see. Put them all away`} onPress={() => leave(true)} style={({ pressed }) => [styles.rest, { opacity: pressed ? 0.6 : 1 }]}>
                <Text style={styles.restText} maxFontSizeMultiplier={1.3}>{more} more to see. <Text style={styles.restLink}>Put them all away</Text></Text>
              </Pressable>
            ) : null}
          </Below>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function Rise({ clock, at, children }: { clock: Clock; at: number; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const x = out(span(clock.value, at, at + 320));
    return { opacity: x, transform: [{ translateY: mix(14, 0, x) }] };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}

function Below({ clock, leaving, on, children }: { clock: Clock; leaving: Clock; on: boolean; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const x = out(span(clock.value, LAND + 340, LAND + 660));
    return { opacity: x * (1 - leaving.value), transform: [{ translateY: mix(18, 0, x) }] };
  });
  return <Animated.View pointerEvents={on ? 'auto' : 'none'} style={[styles.below, style]}>{children}</Animated.View>;
}

/** Lines printed round it as it lands. Plain card gets none. */
function Burst({ clock, rarity, size, left, top }: { clock: Clock; rarity: Rarity; size: number; left: number; top: number }) {
  const ink = SPARK[rarity];
  const style = useAnimatedStyle(() => {
    const x = span(clock.value, LAND, LAND + 420);
    return { opacity: x, transform: [{ scale: mix(0.55, 1, over(x, 1)) }] };
  });
  const rays = useMemo(() => {
    let d = '';
    for (let i = 0; i < 28; i++) {
      const angle = (i / 28) * Math.PI * 2;
      const [from, to] = [39.5, i % 2 ? 44.5 : 48.5];
      d += `M${(50 + Math.cos(angle) * from).toFixed(1)} ${(50 + Math.sin(angle) * from).toFixed(1)}L${(50 + Math.cos(angle) * to).toFixed(1)} ${(50 + Math.sin(angle) * to).toFixed(1)}`;
    }
    return d;
  }, []);
  if (!ink) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.burst, { left, top }, style]}>
      <Svg width={size} height={size} viewBox="0 0 100 100"><Path d={rays} stroke={ink} strokeWidth={1.7} strokeLinecap="round" /></Svg>
    </Animated.View>
  );
}

const SCRAP_INKS = ['#C93A3F', '#EDB531', '#2F7D5B', '#2F5D9B', '#F0A8A0', '#A9D3E4'] as const;

/** What the hole punch leaves: more of it for the better things. */
function Scraps({ clock, rarity, award, width, y }: { clock: Clock; rarity: Rarity; award: boolean; width: number; y: number }) {
  const reduced = useReducedMotion();
  const many = award ? 34 : rarity === 'rare' ? 28 : rarity === 'scarce' ? 18 : 0;
  if (reduced || many === 0) return null;
  const from = award ? LAND + 480 : LAND;
  return (
    <View pointerEvents="none" style={[styles.scraps, { left: width / 2, top: y }]}>
      {Array.from({ length: many }, (_, i) => <Scrap key={i} i={i} clock={clock} from={from} reach={width * 0.62} />)}
    </View>
  );
}

function Scrap({ i, clock, from, reach }: { i: number; clock: Clock; from: number; reach: number }) {
  const angle = i * 2.39996;
  const speed = 0.55 + ((i * 37) % 50) / 100;
  const size = 6 + (i % 3) * 2.5;
  const style = useAnimatedStyle(() => {
    const x = span(clock.value, from, from + 980);
    const fly = out(x);
    return {
      opacity: x <= 0 ? 0 : 1 - span(x, 0.62, 1),
      transform: [
        { translateX: Math.cos(angle) * reach * speed * fly },
        { translateY: Math.sin(angle) * reach * speed * fly + x * x * 190 },
        { rotate: `${x * (i % 2 ? 420 : -360)}deg` },
        { scaleY: Math.cos(x * 9 + i) * 0.7 + 0.3 },
      ],
    };
  });
  return <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size, backgroundColor: SCRAP_INKS[i % SCRAP_INKS.length] }, style]} />;
}

const styles = StyleSheet.create({
  room: { ...StyleSheet.absoluteFill, outlineWidth: 0 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(28,34,24,0.86)' },
  scroll: { flex: 1 },
  centre: { flexGrow: 1 },
  tapRoom: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', cursor: 'auto' },
  page: { backgroundColor: colors.card, borderRadius: 4, paddingHorizontal: 28, boxShadow: '0px 14px 34px rgba(0,0,0,0.4)' },
  under: { ...StyleSheet.absoluteFill, backgroundColor: '#EFE9DB' },
  keyline: { position: 'absolute', left: 9, right: 9, top: 9, bottom: 9, borderWidth: 1, borderColor: '#DCD4C0' },
  hero: { alignItems: 'center', justifyContent: 'center' },
  envelope: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  burst: { position: 'absolute' },
  scraps: { position: 'absolute', width: 0, height: 0 },
  over: { fontFamily: font.mono.medium, fontSize: 13.5, lineHeight: 19, color: colors.pencil, textAlign: 'center', marginTop: space.lg },
  name: { fontFamily: font.inter.bold, fontSize: 29, lineHeight: 35, letterSpacing: -0.8, color: colors.ink, textAlign: 'center', marginTop: 2 },
  nameShort: { fontSize: 24, lineHeight: 29 },
  line: { fontFamily: font.inter.regular, fontSize: 16.5, lineHeight: 24, color: colors.ink, textAlign: 'center', marginTop: 6 },
  below: { marginTop: space.xl },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  button: { flexGrow: 1 },
  problem: { marginTop: space.sm },
  rest: { minHeight: minTouch, justifyContent: 'center', marginTop: space.sm },
  restText: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: '#E9E3D3' },
  restLink: { fontFamily: font.inter.medium, textDecorationLine: 'underline' },
});
