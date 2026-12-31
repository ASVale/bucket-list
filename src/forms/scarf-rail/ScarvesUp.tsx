import { LinearGradient } from 'expo-linear-gradient';
import type { SkTypeface } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { useLive } from '@/ui/a11y/Live';
import { PAINTED } from '@/ui/a11y/textScale';
import { useModal } from '@/ui/a11y/useModal';

import { haptic } from '../shared/haptics';
import { SheetImage } from '../shared/SheetImage';
import type { Sheet } from '../shared/sheets';
import { useClubhouse } from './clubhouse';
import { mittenSheet } from './draw/paper';
import { flatSheet } from './draw/scarves';
import type { Metrics } from './metrics';
import { C, WOOLS, woolOf } from './palette';
import { Night } from './Night';
import type { Look } from './pattern';
import { Plate, Scrawl } from './Plate';
import { FlatScarf } from './Scarf';
import { seededFrom } from './seed';
import { shortGroup } from './wording';

/** How long the stand holds its scarves up before all but one come down. */
const CROWD_MS = 1350;

/** A scarf in the stand, as against the one that is left up. */
const raisedSize = (m: Metrics) => ({ w: m.wide ? 50 : 38, length: Math.round(m.wide ? 236 : Math.min(186, m.width * 0.5)), sag: 4 });
const winnerSize = (m: Metrics) => ({ w: m.held.w + 6, length: Math.min(m.width - 20, 520), sag: 8 });

/** A few to fill the stand with, always the same ones, and their scarves: painted before anybody asks. */
export const standFrom = (items: readonly ItemView[]) => [...items].sort((a, b) => seededFrom(a.id)() - seededFrom(b.id)()).slice(0, 6);
export const raisedSheet = (look: Look, m: Metrics, face: SkTypeface): Sheet => {
  const { w, length, sag } = raisedSize(m);
  return flatSheet(look, length, w, sag, face, 2);
};

/** What the stand has on its hands. */
const MITTENS = WOOLS.filter((_, at) => at % 2 === 0).slice(0, 4).map(([wool]) => wool);
const mittOf = (deep: number) => Math.round(deep * 0.62);
export const crowdMittens = (m: Metrics): Sheet[] => MITTENS.map((wool) => mittenSheet(wool, mittOf(raisedSize(m).w)));

interface Fan {
  item: ItemView;
  x: number;
  y: number;
  tilt: number;
  /** When its scarf goes up, 0 to 1 through the first half. */
  up: number;
  wool: string;
}

/**
 * "Scarves up!": a whole stand holds its scarves over its head, row on row, and
 * then down they all go but one.
 */
export function ScarvesUp({ item, crowd, roll, onAccept, onAgain, onOpen, onClose, onTogether }: {
  item: ItemView;
  /** Whose else are in the stand. */
  crowd: ItemView[];
  roll: number;
  onAccept(): void;
  onAgain(): void;
  onOpen(): void;
  onClose(): void;
  onTogether?: () => void;
}) {
  const { m, words, lookOf } = useClubhouse();
  const reduced = useReducedMotion();
  const modal = useModal(onClose);
  const small = raisedSize(m);
  const fans = useMemo<Fan[]>(() => {
    const random = seededFrom(`stand-${roll}-${item.id}`);
    const across = m.wide ? 4 : 3;
    const rows = m.height < 640 ? 4 : 5;
    const others = [...crowd].sort((a, b) => seededFrom(a.id + roll)() - seededFrom(b.id + roll)());
    if (others.length === 0) return [];
    return Array.from({ length: across * rows }, (_, at) => {
      const row = Math.floor(at / across);
      const step = (m.width - 10) / (across - 0.6);
      return {
        item: others[at % others.length],
        x: (at % across) * step - (row % 2 ? step * 0.52 : step * 0.12) + (random() - 0.5) * 18,
        y: m.height * 0.2 + (row * m.height * 0.68) / rows + (random() - 0.5) * 14,
        tilt: (random() - 0.5) * 13,
        up: random() * 0.6 + (rows - row) * 0.08,
        wool: MITTENS[Math.floor(random() * MITTENS.length)],
      };
    });
    // One stand to a roll, whatever is ticked meanwhile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roll, item.id, m]);

  const lights = useSharedValue(0);
  const roar = useSharedValue(0);
  const rise = useSharedValue(0);
  const wave = useSharedValue(0);
  const [settledOn, setSettledOn] = useState<number | null>(null);
  const settled = settledOn === roll;
  useLive(settled ? [item.title, item.subtitle].filter(Boolean).join('. ') : '');
  useEffect(() => {
    lights.set(withTiming(1, { duration: 180 }));
    roar.set(0);
    rise.set(0);
    const wait = reduced || fans.length === 0 ? 0 : CROWD_MS;
    if (wait) roar.set(withTiming(1, { duration: CROWD_MS + 420, easing: Easing.linear }));
    rise.set(withDelay(wait, reduced ? withTiming(1, { duration: 180 }) : withSpring(1, { damping: 13, stiffness: 130, mass: 1 })));
    wave.set(0);
    if (!reduced) wave.set(withDelay(wait + 520, withSequence(withTiming(1, { duration: 260 }), withTiming(-1, { duration: 420 }), withTiming(0.6, { duration: 380 }), withTiming(0, { duration: 420 }))));
    const timers = wait ? [90, 210, 330, 460, 600, 760, 960].map((ms) => setTimeout(() => haptic.step(), ms)) : [];
    timers.push(setTimeout(() => {
      haptic.thud();
      setSettledOn(roll);
    }, wait + 330));
    return () => timers.forEach(clearTimeout);
  }, [roll, fans.length, reduced, lights, roar, rise, wave]);

  const { w, length, sag } = winnerSize(m);
  // Large, there is more to say under it.
  const y = Math.round(m.height * (m.grown > 1 ? (m.height < 760 ? 0.07 : 0.2) : m.height < 640 ? 0.17 : 0.26));
  const dim = useAnimatedStyle(() => ({ opacity: lights.value }));
  const up = useAnimatedStyle(() => {
    const now = rise.value;
    return { transform: [{ translateY: (1 - now) * m.height * 0.8 }, { rotate: `${-1.5 + (1 - now) * 7 + wave.value * 1.8}deg` }] };
  });
  const said = useAnimatedStyle(() => ({ opacity: Math.max(0, rise.value * 2.2 - 1.2) }));
  const mitt = m.wide ? 50 : 42;
  const [wool] = WOOLS[roll % WOOLS.length];
  const panel = Math.min(m.width - 40, 380);
  return (
    <View
      {...modal}
      aria-label={settled ? `${item.title}. ${item.subtitle ?? ''}` : words.pick.full}
      style={[StyleSheet.absoluteFill, styles.over]}>
      <Animated.View style={[StyleSheet.absoluteFill, dim]}>
        <Night width={m.width} height={m.height} />
      </Animated.View>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => settled && onClose()} style={StyleSheet.absoluteFill} />
      {reduced ? null : (
        <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
          {fans.map((fan, at) => <Raised key={`${roll}-${at}`} fan={fan} roar={roar} size={small} room={m.height} />)}
        </View>
      )}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: (m.width - length) / 2, top: y, width: length, height: w + 8 }, up]}>
        <Fist wool={woolOf(wool, wool)} size={mitt} x={length * 0.05} y={w * 0.3} />
        <Fist wool={woolOf(wool, wool)} size={mitt} x={length * 0.95 - mitt} y={w * 0.3} right />
        <FlatScarf look={lookOf(item)} length={length} w={w} sag={sag} first />
        <Knuckles wool={woolOf(wool, wool)} size={mitt} x={length * 0.05} y={w * 0.3} />
        <Knuckles wool={woolOf(wool, wool)} size={mitt} x={length * 0.95 - mitt} y={w * 0.3} right />
      </Animated.View>
      <Animated.View pointerEvents={settled ? 'box-none' : 'none'} style={[styles.said, { top: y + w + 8 + mitt * (m.grown > 1 && m.height < 760 ? 0.95 : 1.45) }, said]}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={PAINTED} numberOfLines={2} adjustsFontSizeToFit style={[styles.title, { width: panel }]}>{item.title}</Text>
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={2} style={[styles.where, { width: panel }]}>
          {item.status === 'done' ? words.pickedDone : [item.subtitle, item.group && m.grown > 1 && m.width < 350 ? shortGroup(item.group) : item.group].filter(Boolean).join(' · ')}
        </Text>
        {item.status === 'done' ? (
          <Plate label="Open its card" tone="cream" w={panel} h={52} size={20} onPress={onOpen} style={{ marginTop: 16 }} />
        ) : (
          <Plate label={words.accept} tone="cream" w={panel} h={52} size={20} onPress={onAccept} style={{ marginTop: 16 }} />
        )}
        <Plate label={words.again} spoken={`${words.pick.full}. ${words.again}`} tone="green" w={panel} h={48} onPress={onAgain} style={{ marginTop: 11 }} />
        <View style={[styles.row, m.grown > 1 && styles.wraps, { width: panel }]}>
          <Scrawl label={words.notNow} onPress={onClose} colour="#E9DFC4" />
          {onTogether ? <Scrawl label="Ask the others" onPress={onTogether} colour="#E9DFC4" /> : null}
          {item.status === 'done' ? null : <Scrawl label="Its card" spoken={`Open the card for ${item.title}`} onPress={onOpen} colour="#E9DFC4" />}
        </View>
      </Animated.View>
    </View>
  );
}

function Raised({ fan, roar, size, room }: { fan: Fan; roar: SharedValue<number>; size: { w: number; length: number }; room: number }) {
  const { m, face, lookOf } = useClubhouse();
  const { x, y, tilt, up } = fan;
  const lift = useAnimatedStyle(() => {
    const now = roar.value;
    const risen = Math.min(1, Math.max(0, (now - up * 0.3) / 0.2));
    const fallen = Math.min(1, Math.max(0, (now - 0.68 - up * 0.1) / 0.2));
    const eased = 1 - (1 - risen) * (1 - risen) * (1 - risen);
    const bob = Math.sin(now * 26 + up * 40) * 7;
    return {
      opacity: risen === 0 || fallen === 1 ? 0 : 1,
      transform: [{ translateY: (1 - eased) * (room - y) + fallen * fallen * (room - y + 80) + bob }, { rotate: `${tilt + Math.sin(now * 21 + up * 30) * 3}deg` }],
    };
  });
  const mitt = mittOf(size.w);
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: y, width: size.length, height: size.w }, lift]}>
      <Fist wool={fan.wool} size={mitt} x={size.length * 0.07} y={size.w * 0.3} />
      <Fist wool={fan.wool} size={mitt} x={size.length * 0.93 - mitt} y={size.w * 0.3} right />
      {face ? <SheetImage sheet={raisedSheet(lookOf(fan.item), m, face)} /> : null}
      <Knuckles wool={fan.wool} size={mitt} x={size.length * 0.07} y={size.w * 0.3} />
      <Knuckles wool={fan.wool} size={mitt} x={size.length * 0.93 - mitt} y={size.w * 0.3} right />
    </Animated.View>
  );
}

interface FistProps {
  wool: string;
  size: number;
  x: number;
  y: number;
  right?: boolean;
}
/** The whole mitten, behind the scarf it is holding. */
function Fist({ wool, size, x, y, right }: FistProps) {
  return (
    <View style={{ position: 'absolute', left: x, top: y, width: size, height: size * 1.9, transform: [{ scaleX: right ? 1 : -1 }] }}>
      <LinearGradient colors={['#1D2B33', '#16222A', 'rgba(14,22,28,0)']} locations={[0, 0.45, 1]} style={[styles.sleeve, { left: size * 0.06, top: size * 1.62, width: size * 0.92, height: size * 2.1 }]} />
      <SheetImage sheet={mittenSheet(wool, size)} />
    </View>
  );
}
/** And the part of it that is folded over the front. */
function Knuckles({ wool, size, x, y, right }: FistProps) {
  return (
    <View style={{ position: 'absolute', left: x, top: y, width: size, height: size * 0.98, overflow: 'hidden', transform: [{ scaleX: right ? 1 : -1 }] }}>
      <SheetImage sheet={mittenSheet(wool, size)} />
    </View>
  );
}

const styles = StyleSheet.create({
  over: { zIndex: 6, overflow: 'hidden' },
  sleeve: { position: 'absolute', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  said: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  title: { fontFamily: font.anton.regular, fontSize: 38, lineHeight: 47, letterSpacing: 1, textTransform: 'uppercase', textAlign: 'center', color: C.cream },
  where: { fontFamily: font.caveat.bold, fontSize: 25, lineHeight: 28, textAlign: 'center', color: C.goldPale },
  wraps: { flexWrap: 'wrap', justifyContent: 'center', columnGap: 26 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
});
