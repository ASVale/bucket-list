import { use, useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { font } from '@/theme/fonts';
import { useLive } from '@/ui/a11y/Live';
import { PAINTED } from '@/ui/a11y/textScale';

import type { BoardSlot } from '../engines/board';
import { dayMonth } from '../shared/dates';
import { haptic } from '../shared/haptics';
import type { Metrics } from './metrics';
import { PacketArt } from './PacketArt';
import { FootballContext } from './crest';
import { C, numberOf } from './palette';
import { Slant } from './Slant';
import { SHIELD_PATH, Sticker, StickerBack } from './Sticker';

// The opening, beat by beat. The engine reveals when the flip has finished.
const RISE = 240;
const RATTLE = 430;
const TEAR = 210;
const SLIDE = 310;
const FLIP = 380;
export const OPEN_MS = RISE + RATTLE + TEAR + SLIDE + FLIP;
export const OPEN_STEPS = 6;
const RIP_AT = RISE + RATTLE;
const FLIP_AT = RIP_AT + TEAR + SLIDE;
/** A little longer than the engine waits: the landed sticker rocks to a stop. */
const END_MS = OPEN_MS + 320;

export interface PacketTearProps {
  slot: BoardSlot;
  sequence: BoardSlot[];
  width: number;
  height: number;
  top: number;
  screen: Metrics;
  title: string;
  revealed: boolean;
}

/** One packet, from arriving to the sticker lying face up. */
export function PacketTear({ slot, sequence, width: w, height: h, top, screen, title, revealed }: PacketTearProps) {
  const football = use(FootballContext);
  const reduced = useReducedMotion();
  const packW = w * 1.16;
  const packH = h * 1.12;
  const tearAt = packH * 0.16;

  // One clock runs the whole opening, so its parts can never drift apart.
  const clock = useSharedValue(reduced ? END_MS : 0);
  const fade = useSharedValue(reduced ? 0 : 1);
  const [flash, setFlash] = useState('??');
  const [roll] = useState(() => sequence.slice(0, -1).map((entry) => numberOf(entry.item, entry.position)));
  const steps = roll.length;

  useEffect(() => {
    if (reduced) {
      fade.set(withTiming(1, { duration: 200 }));
      haptic.thud();
    } else {
      clock.set(withTiming(END_MS, { duration: END_MS, easing: Easing.linear }));
    }
  }, [reduced, clock, fade]);

  // Beats: one per number while it rattles, then the rip, then the landing.
  const onBeat = useCallback(
    (beat: number) => {
      if (beat > 0 && beat <= steps) {
        haptic.step();
        setFlash(roll[beat - 1]);
      } else if (beat === steps + 1) {
        haptic.slam();
        setFlash('??');
      } else if (beat === steps + 2) {
        haptic.thud();
      }
    },
    [roll, steps],
  );
  useAnimatedReaction(
    () => {
      const t = clock.get();
      if (t >= OPEN_MS - 60) return steps + 2;
      if (t >= RIP_AT + 40) return steps + 1;
      return Math.max(0, Math.min(steps, Math.ceil(((t - RISE) / RATTLE) * steps)));
    },
    (beat, before) => {
      if (!reduced && before !== null && beat !== before) scheduleOnRN(onBeat, beat);
    },
  );

  const at = useDerivedValue(() => {
    const t = clock.get();
    const part = (from: number, length: number) => Math.max(0, Math.min(1, (t - from) / length));
    const rise = part(0, RISE) - 1;
    const tear = part(RIP_AT, TEAR + 160);
    const slide = 1 - part(RIP_AT + TEAR, SLIDE);
    const turn = part(FLIP_AT, FLIP - 60);
    const rattle = part(RISE, RATTLE);
    const settle = part(OPEN_MS - 60, END_MS - OPEN_MS + 60);
    return {
      // Comes up a touch too far, then sits back.
      rise: 1 + 2.4 * rise * rise * rise + 1.4 * rise * rise,
      shake: Math.sin(rattle * Math.PI * 10) * (1 - rattle * 0.3),
      tear: tear * tear,
      slide: 1 - slide * slide * slide,
      flip: turn < 0.5 ? 4 * turn ** 3 : 1 - (2 - 2 * turn) ** 3 / 2,
      // Lifts to turn over, lands, and rocks once or twice.
      scale: 1 + 0.12 * Math.sin(Math.PI * turn) - 0.05 * Math.sin(settle * Math.PI * 3) * (1 - settle),
    };
  });

  const packStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: (1 - at.get().rise) * screen.height * 0.62 },
      { rotate: `${at.get().shake * 2.8 - 2}deg` },
      { scale: 0.6 + 0.4 * at.get().rise },
    ],
  }));
  const topStyle = useAnimatedStyle(() => {
    const { tear } = at.get();
    return {
      opacity: interpolate(tear, [0, 0.7, 1], [1, 1, 0]),
      transform: [
        { translateX: tear * packW * 0.75 },
        { translateY: -tear * packH * 0.16 },
        { rotate: `${tear * 32}deg` },
      ],
    };
  });
  // Unmarked until it rips: the two torn pieces are already lying underneath.
  const sealedStyle = useAnimatedStyle(() => ({ opacity: at.get().tear > 0 ? 0 : 1 }));
  const bodyStyle = useAnimatedStyle(() => {
    const { slide } = at.get();
    return {
      opacity: interpolate(slide, [0.55, 1], [1, 0], 'clamp'),
      transform: [{ translateY: slide * slide * screen.height * 0.5 }, { rotate: `${slide * -7}deg` }],
    };
  });
  const stickerStyle = useAnimatedStyle(() => {
    const { slide, tear, scale } = at.get();
    return {
      opacity: tear > 0 ? fade.get() : 0,
      transform: [
        { translateY: interpolate(slide, [0, 0.45, 1], [h * 0.07, -h * 0.16, 0]) },
        { rotate: `${interpolate(slide, [0, 1], [-2, 1.6])}deg` },
        { scale: (0.94 + 0.06 * slide) * scale },
      ],
    };
  });
  const downStyle = useAnimatedStyle(() => ({
    opacity: at.get().flip < 0.5 ? 1 : 0,
    transform: [{ perspective: 900 }, { rotateY: `${at.get().flip * 180}deg` }],
  }));
  const upStyle = useAnimatedStyle(() => ({
    opacity: at.get().flip >= 0.5 ? 1 : 0,
    transform: [{ perspective: 900 }, { rotateY: `${at.get().flip * 180 - 180}deg` }],
  }));

  const { item } = slot;
  const says = revealed
    ? `Number ${numberOf(item, slot.position)}, ${item.title}${item.subtitle ? `, ${item.subtitle}` : ''}${
        slot.got ? `. A double: got it ${dayMonth(item.doneAt)}` : ''
      }`
    : undefined;
  const live = useLive(says);
  const left = (screen.width - w) / 2;
  const packLeft = (screen.width - packW) / 2;
  const packTop = top - (packH - h) / 2;
  const box = { left: packLeft, top: packTop, width: packW, height: packH };

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      accessible={revealed}
      {...live}
      accessibilityLabel={says}>
      {/* Inside of the packet, seen through the tear behind the sticker. */}
      <Animated.View style={[styles.abs, box, packStyle]}>
        <Animated.View style={[StyleSheet.absoluteFill, bodyStyle]}>
          <View style={[styles.inside, { top: tearAt - 9, height: 40 }]} />
        </Animated.View>
      </Animated.View>

      <Animated.View style={[styles.abs, { left, top, width: w, height: h }, stickerStyle]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.cardShadow, downStyle]}>
          <StickerBack width={w} height={h} title={title} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, styles.cardShadow, upStyle]}>
          <Sticker item={item} position={slot.position} width={w} height={h} large live />
          {slot.got ? <GotStamp date={dayMonth(item.doneAt)} width={w} /> : null}
        </Animated.View>
      </Animated.View>

      {reduced ? null : (
        <Animated.View style={[styles.abs, box, packStyle]}>
          <Animated.View style={[StyleSheet.absoluteFill, bodyStyle]}>
            <PacketArt width={packW} height={packH} ends="top-bottom" part="body" tearAt={tearAt} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, topStyle]}>
            <PacketArt width={packW} height={packH} ends="top-bottom" part="top" tearAt={tearAt} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, sealedStyle]}>
            <PacketArt width={packW} height={packH} ends="top-bottom" />
          </Animated.View>
          {/* Printed on the packet: part of the picture, so as big as the packet makes it. */}
          <Animated.View style={[styles.label, bodyStyle]}>
            <Slant allowFontScaling={false} size={packW * 0.17} color={C.white} style={styles.labelTitle}>
              {title}
            </Slant>
            <View style={[styles.roundel, { width: packW * 0.44, height: packW * 0.44 }]}>
              {football ? (
                <Svg width={packW * 0.3} height={packW * 0.345} viewBox="0 0 40 46" style={styles.roundelShield}>
                  <Path d={SHIELD_PATH} fill="#DCE6FA" />
                </Svg>
              ) : null}
              <Text allowFontScaling={false} style={[styles.flash, { fontSize: packW * 0.15 }]}>{flash}</Text>
            </View>
            <Text allowFontScaling={false} style={[styles.small, { fontSize: packW * 0.058 }]}>One sticker inside</Text>
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
}

/** Rubber-stamped across a sticker you already have. */
function GotStamp({ date, width }: { date: string; width: number }) {
  return (
    <View style={[styles.stamp, { top: width * 0.4, maxWidth: width * 1.06 }]}>
      <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} adjustsFontSizeToFit style={[styles.stampText, { fontSize: width * 0.12 }]}>{date ? `Got it · ${date}` : 'Got it'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  inside: { position: 'absolute', left: 6, right: 6, backgroundColor: '#0C2468', borderRadius: 3 },
  cardShadow: { borderRadius: 9, boxShadow: '0px 12px 26px rgba(0,0,0,0.5)' },
  label: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 10, paddingTop: 26 },
  labelTitle: { textShadowColor: 'rgba(8,24,80,0.5)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 3 },
  roundel: {
    borderRadius: 200,
    backgroundColor: C.white,
    borderWidth: 4,
    borderColor: C.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roundelShield: { position: 'absolute' },
  flash: { fontFamily: font.mono.bold, color: C.navy },
  small: { fontFamily: font.barlow.bold, color: C.white, textTransform: 'uppercase', letterSpacing: 1.4 },
  stamp: {
    position: 'absolute',
    alignSelf: 'center',
    borderWidth: 3,
    borderColor: C.stampRed,
    borderRadius: 5,
    paddingHorizontal: 9,
    paddingVertical: 2,
    backgroundColor: 'rgba(255,255,255,0.86)',
    transform: [{ rotate: '-11deg' }],
  },
  stampText: { fontFamily: font.barlow.bold, color: C.stampRed, textTransform: 'uppercase', letterSpacing: 1 },
});
