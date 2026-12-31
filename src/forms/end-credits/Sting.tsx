import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { ItemView } from '@/core';
import { LiveText, LiveView } from '@/ui/a11y/Live';
import { PAINTED } from '@/ui/a11y/textScale';
import { opens, useModal } from '@/ui/a11y/useModal';
import { Art } from '@/ui/pictures/Art';
import { useArtwork } from '@/ui/pictures/useArtwork';

import { haptic } from '../shared/haptics';
import { dueText } from './bill';
import { CutCard } from './CutCard';
import { CueMark, Die, Plate, SwelledRule } from './Drawn';
import type { Box, CreditsLayout } from './layout';
import { lookOf } from './looks';
import { C } from './palette';
import { face, fitName, lettering } from './type';
import { PlateButton, PlateWords } from './TitleCard';
import type { Wording } from './wording';

/** The last names run out; black; then somebody is still there. */
const [RUN, BLACK] = [900, 620];

/** The button at the foot of the screen: dark, so that the films are the brightest things on it. */
export function StingButton({ box, words, scale, onPress }: { box: Box; words: Wording; scale: number; onPress(): void }) {
  return (
    <View style={[styles.dock, { left: box.x, top: box.y, width: box.w, height: box.h }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={words.pick.spoken}
        onPress={(event) => {
          opens(event);
          haptic.tap();
          onPress();
        }}
        style={({ pressed }) => [styles.plate, styles.whole, { opacity: pressed ? 0.8 : 1 }]}>
        <Plate width={box.w} height={box.h} look="dark" />
        <View><Die size={24} color={C.gold} paper={C.plate} /></View>
        <PlateWords label={words.pick.full} width={box.w - 78} size={16} scale={scale} color={C.gold} />
      </Pressable>
    </View>
  );
}

export interface StingProps {
  layout: CreditsLayout;
  room: { w: number; h: number };
  words: Wording;
  items: readonly ItemView[];
  pick(): ItemView | null;
  onTake(item: ItemView): void;
  onOpen(item: ItemView): void;
  onAdd(): void;
  onVote?: () => void;
  onClose(): void;
}

/** Stay in your seat: a scene after the credits, in which one of them turns up. */
export function Sting({ layout, room, words, items, pick, onTake, onOpen, onAdd, onVote, onClose }: StingProps) {
  const reduced = useReducedMotion();
  const [scene, setScene] = useState<{ round: number; item: ItemView | null; shown: boolean }>(() => ({ round: 0, item: pick(), shown: false }));
  const { round, item, shown } = scene;
  const roll = useSharedValue(0);
  const cue = useSharedValue(0);
  const { screen } = layout;
  const modal = useModal(onClose);
  const wait = reduced ? 350 : (round ? 520 : RUN) + BLACK;

  useEffect(() => {
    const timers = [setTimeout(() => {
      haptic.thud();
      setScene((now) => ({ ...now, shown: true }));
    }, wait)];
    if (!reduced) {
      roll.set(0);
      roll.set(withTiming(1, { duration: round ? 520 : RUN, easing: Easing.in(Easing.quad) }));
      // Two marks, as the projectionist would see them.
      cue.set(withDelay(wait - 480, withSequence(withTiming(1, { duration: 20 }), withDelay(90, withTiming(0, { duration: 20 })), withDelay(130, withTiming(1, { duration: 20 })), withDelay(90, withTiming(0, { duration: 20 })))));
      for (let at = 1; at <= 7; at += 1) timers.push(setTimeout(() => haptic.step(), (round ? 520 : RUN) * Math.sqrt(at / 8)));
    }
    return () => timers.forEach(clearTimeout);
  }, [round, reduced, wait, roll, cue]);

  const runners = useMemo(() => {
    const step = Math.max(1, Math.floor(items.length / 9));
    return items.filter((_, at) => at % step === round % step).slice(0, 9);
  }, [items, round]);
  const running = useAnimatedStyle(() => ({
    opacity: interpolate(roll.get(), [0, 0.1, 1], [0, 1, 1]),
    transform: [{ translateY: interpolate(roll.get(), [0, 1], [screen.h * 0.55, -9 * 62 - 60]) }],
  }));
  const marking = useAnimatedStyle(() => ({ opacity: cue.get() }));

  const again = () => {
    haptic.tap();
    setScene({ round: round + 1, item: pick(), shown: false });
  };

  return (
    <Animated.View {...modal} aria-label={words.scene} entering={FadeIn.duration(260)} style={[styles.room, { width: room.w, height: room.h }]}>
      <View style={[styles.screen, { left: screen.x, top: screen.y, width: screen.w, height: screen.h }]}>
        {!shown && !reduced ? (
          <Animated.View aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.runners, running]}>
            {runners.map((one) => {
              const { face: set, glow } = lookOf(one);
              const name = fitName(one.title, screen.w - 48, 28 * layout.scale, 13, 1, set);
              return <View key={one.id} style={styles.runner}><Text numberOfLines={1} allowFontScaling={false} style={[lettering(name), styles.nameText, { color: glow }]}>{name.text}</Text></View>;
            })}
          </Animated.View>
        ) : null}
        <Animated.View pointerEvents="none" style={[styles.cue, marking]}><CueMark seed={0.37} size={34} filled /></Animated.View>
        {shown ? (
          <Scene key={round} {...{ item, layout, words, reduced, onTake, onOpen, onAdd, onVote, onClose }} onAgain={again} />
        ) : (
          <LiveText style={styles.unseen}>{words.scene}</LiveText>
        )}
      </View>
    </Animated.View>
  );
}

function Scene({ item, layout, words, reduced, onTake, onOpen, onAdd, onVote, onAgain, onClose }: {
  item: ItemView | null; reduced: boolean; onAgain(): void;
} & Pick<StingProps, 'layout' | 'words' | 'onTake' | 'onOpen' | 'onAdd' | 'onVote' | 'onClose'>) {
  const { screen, scale } = layout;
  const width = Math.min(screen.w - 40, 470);
  const up = useSharedValue(0);
  const ready = useRef(up);
  useEffect(() => {
    ready.current.set(withTiming(1, { duration: reduced ? 200 : 1100, easing: Easing.out(Easing.cubic) }));
  }, [reduced]);
  const appearing = useAnimatedStyle(() => ({ opacity: up.get(), transform: [{ scale: reduced ? 1 : 0.93 + up.get() * 0.07 }] }));
  const after = useAnimatedStyle(() => ({ opacity: interpolate(up.get(), [0.6, 1], [0, 1], 'clamp') }));

  const [nothing, coat] = words.noSting;
  const title = item?.title ?? nothing;
  const look = item && lookOf(item);
  const small = screen.h < 600;
  const set = (at: number) => fitName(title, width - 44, (layout.wide ? 68 : small ? 40 : 54) * at, 18, 4, look?.face ?? 'stone');
  const large = set(scale);
  // On a small phone a long name keeps its usual size, so that the ways out below it stay on the screen.
  const name = small && large.lines > 2 ? set(1) : large;
  const nameH = name.lines * name.lead + (look ? 58 : 0);
  const aside = item ? dueText(item) : coat;
  const button = Math.min(width, 340);
  const takeH = Math.round(54 * scale);
  return (
    <LiveView says={[words.scene, title, aside].filter(Boolean).join('. ')} style={styles.scene}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, appearing]}><Glow width={screen.w} height={screen.h} /></Animated.View>
      <Animated.View style={[styles.reveal, appearing]}>
        {item?.picture && !small ? <Frame item={item} width={Math.min(width, 260)} /> : null}
        <Text allowFontScaling={false} style={[styles.label, { fontSize: 12 * scale }]}>{words.scene}</Text>
        <Pressable
          disabled={!item}
          accessibilityRole={item ? 'button' : undefined}
          accessibilityLabel={item ? [item.title, ...words.about(item), aside].filter(Boolean).join(', ') : undefined}
          accessibilityHint={item ? 'Opens its card' : undefined}
          onPress={() => item && onOpen(item)}
          style={[styles.name, { width, height: nameH }]}>
          {look ? <CutCard look={look} width={width} height={nameH} /> : null}
          <Text numberOfLines={name.cut} allowFontScaling={false} style={[lettering(name), styles.nameText, { color: look?.ink ?? C.lamp }]}>{name.text}</Text>
        </Pressable>
        <SwelledRule width={180} />
        {aside ? <Text allowFontScaling={false} style={[styles.aside, { fontSize: 17 * scale, lineHeight: 23 * scale, maxWidth: width }]}>{aside}</Text> : null}
      </Animated.View>
      <Animated.View style={[styles.buttons, { width: button, marginTop: small ? 20 : 38 }, after]}>
        {item ? (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel={`${words.take}: ${item.title}`} onPress={() => onTake(item)} style={({ pressed }) => [styles.plate, { width: button, height: takeH, opacity: pressed ? 0.8 : 1 }]}>
              <Plate width={button} height={takeH} look="lit" />
              <PlateWords label={words.take} width={button - 40} size={15} scale={scale} color={C.ink} />
            </Pressable>
            <PlateButton label="Another scene" says="Another scene: pick again" width={button} scale={scale} onPress={onAgain} />
          </>
        ) : (
          <PlateButton label={words.add} width={button} scale={scale} onPress={onAdd} />
        )}
        <View style={styles.quiet}>
          {onVote && item ? <Aside label={words.vote} says="Choose it together instead" onPress={onVote} /> : null}
          <Aside label="Back to the credits" onPress={onClose} />
        </View>
      </Animated.View>
    </LiveView>
  );
}

function Aside({ label, says, onPress }: { label: string; says?: string; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={says ?? label} onPress={onPress} style={({ pressed }) => [styles.asideButton, { opacity: pressed ? 0.5 : 1 }]}>
      <Text maxFontSizeMultiplier={PAINTED} style={styles.asideLink}>{label}</Text>
    </Pressable>
  );
}

function Frame({ item, width }: { item: ItemView; width: number }) {
  const art = useArtwork(item);
  const height = Math.round(width / 1.85);
  return <View style={[styles.frame, { width, height }]}>{art && art !== 'waiting' ? <Art art={art} width={width - 8} height={height - 8} /> : null}</View>;
}

/** What light there is on an empty screen. */
function Glow({ width, height }: { width: number; height: number }) {
  return (
    <Svg width={width} height={height}>
      <Defs>
        <RadialGradient id="sting-glow" cx="50%" cy="42%" rx="62%" ry="40%">
          <Stop offset="0" stopColor="#5A4C2E" stopOpacity={0.5} />
          <Stop offset="0.5" stopColor="#2A2316" stopOpacity={0.36} />
          <Stop offset="1" stopColor="#050403" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} fill="url(#sting-glow)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute' },
  whole: { flex: 1 },
  plate: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 11, paddingHorizontal: 18 },
  // Only the screen goes black. The room round it stays, with whoever is in it.
  room: { position: 'absolute', left: 0, top: 0 },
  screen: { position: 'absolute', backgroundColor: '#050403', overflow: 'hidden', justifyContent: 'center' },
  runners: { position: 'absolute', left: 20, right: 20, top: 0 },
  runner: { height: 62, justifyContent: 'center' },
  cue: { position: 'absolute', right: 26, top: 64 },
  unseen: { position: 'absolute', opacity: 0 },
  scene: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  reveal: { alignItems: 'center' },
  label: { fontFamily: face.role, color: C.gold, letterSpacing: 2.8 },
  name: { minHeight: 44, justifyContent: 'center', marginTop: 16, marginBottom: 18 },
  nameText: { textAlign: 'center', paddingLeft: 6, marginLeft: -6 },
  aside: { fontFamily: face.aside, color: C.soft, textAlign: 'center', marginTop: 10 },
  buttons: { gap: 12 },
  quiet: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', columnGap: 22 },
  asideButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  asideLink: { fontFamily: face.aside, fontSize: 16, color: C.soft, textDecorationLine: 'underline', textDecorationColor: C.rule },
  frame: { padding: 3, marginBottom: 22, borderWidth: 0.8, borderColor: 'rgba(246,241,226,0.55)' },
});
