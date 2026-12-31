import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';

import type { Stats } from '@/core';
import { font } from '@/theme/fonts';
import { opens } from '@/ui/a11y/useModal';

import type { BoardSlot } from '../engines/board';
import { haptic } from '../shared/haptics';
import { oneOf } from '../words';
import { PlateButton } from './Brass';
import { bellSheet, pintSheet, towelSheet } from './draw/fittings';
import { backSheet, shadowSheet } from './draw/mats';
import { fitText, typed } from './fitText';
import type { Metrics } from './metrics';
import { useBarMotion } from './motion';
import { C } from './palette';
import { Printed, Words } from './Printed';
import type { BarWords } from './wording';

export interface TowelProps {
  metrics: Metrics;
  next: BoardSlot | null;
  stats: Stats;
  wording: BarWords;
  onOpen(slot: BoardSlot): void;
  onWent(slot: BoardSlot): void;
  onRing(): void;
  /** Nothing to come: only the bell. */
  bellOnly: boolean;
}

/** The bar towel at your elbow: the pint on the next mat, and the bell. */
export function Towel({ metrics: m, next, stats, wording, onOpen, onWent, onRing, bellOnly }: TowelProps) {
  const { towel, wide } = m;
  const inner = Math.min(m.width, 1000);
  const half = wide && !bellOnly ? inner / 2 : Math.min(inner, m.width);
  const split = wide || bellOnly ? null : 20 + towel.row1 - 1;
  return (
    <View style={[styles.towel, { top: towel.y, height: towel.h }]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Printed sheet={towelSheet(m.width, towel.h, split)} />
      </View>
      <View style={wide ? [styles.row, { width: inner, height: Math.max(towel.row1, towel.row2) }] : styles.column}>
        {bellOnly ? null : <View style={{ width: half, height: wide ? '100%' : towel.row1 }}>
          {next ? (
            <NextRound metrics={m} slot={next} width={half} wording={wording} onOpen={onOpen} onWent={onWent} />
          ) : (
            <LastOrders metrics={m} width={half} stats={stats} wording={wording} />
          )}
        </View>}
        <View style={{ width: half, height: wide ? '100%' : towel.row2, marginTop: wide || bellOnly ? 0 : 5 }}>
          <Bell metrics={m} wording={wording} onRing={onRing} />
        </View>
      </View>
    </View>
  );
}

function Pint({ metrics: m, full }: { metrics: Metrics; full: boolean }) {
  const { knock } = useBarMotion();
  const tall = m.compact ? 82 : 102;
  const mat = m.compact ? 60 : 74;
  const wide = tall * 0.62;
  // The glass rattles when a mat lands.
  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${Math.sin(knock.get() * Math.PI * 5) * (1 - knock.get()) * 1.6}deg` }],
  }));
  return (
    <View pointerEvents="none" style={{ width: mat, height: m.towel.row1 }}>
      <Printed sheet={shadowSheet('round', mat)} y={m.towel.row1 - mat + 1} />
      {/* One of the mats from the bar, only further off: nothing new to paint. */}
      <View style={{ position: 'absolute', left: 0, top: m.towel.row1 - mat + 1, width: m.mat, height: m.mat, transformOrigin: '0px 0px', transform: [{ scale: mat / m.mat }] }}>
        <Printed sheet={backSheet('round', m.mat, 1)} />
      </View>
      <Animated.View style={[{ position: 'absolute', left: (mat - wide) / 2, bottom: mat * 0.24, width: wide, height: tall, transformOrigin: '50% 100%' }, style]}>
        <Printed sheet={pintSheet(tall, full)} />
      </Animated.View>
    </View>
  );
}

function NextRound({ metrics: m, slot, width, wording, onOpen, onWent }: { metrics: Metrics; slot: BoardSlot; width: number; wording: BarWords; onOpen(slot: BoardSlot): void; onWent(slot: BoardSlot): void }) {
  const { item } = slot;
  const button = Math.round((m.compact ? 78 : 92) * m.grown);
  const pint = m.compact ? 60 : 74;
  const room = width - 14 - pint - 10 - 8 - button - 12;
  const hand = (m.compact ? 19 : 22) * m.grown;
  const handLine = (m.compact ? 19 : 23) * m.grown;
  const two = fitText(item.title, { width: room, maxLines: 2, max: (m.compact ? 19 : 23) * m.grown, min: 12 });
  // The button beside it is wider too, so a long name may be bigger on three lines than on two.
  const three = m.grown > 1 ? fitText(item.title, { width: room, maxLines: 3, max: (m.towel.row1 - handLine - 6) / 3.12, min: 12 }) : two;
  const name = three.size > two.size ? three : two;
  const small = typed(item.subtitle ?? '', 11, room, m.grown);
  const oneLine = name.lines.length < 2;
  return (
    <View style={styles.next}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${wording.nextUp}: ${item.title}${item.subtitle ? `, ${item.subtitle}` : ''}`}
        accessibilityHint="Opens it"
        onPress={() => onOpen(slot)}
        style={styles.nextOpen}>
        <Pint metrics={m} full />
        <View style={{ width: room }}>
          <Words style={[styles.hand, { fontSize: hand, lineHeight: handLine }]}>{wording.nextUp}</Words>
          {name.lines.map((line, index) => (
            <Words key={index} numberOfLines={1} style={[styles.name, { fontSize: name.size, lineHeight: name.size * 1.04, letterSpacing: name.size * 0.03 }]}>
              {line}
            </Words>
          ))}
          {item.subtitle && (oneLine || (!m.compact && name.lines.length < 3)) ? (
            <Words numberOfLines={1} style={[styles.small, { fontSize: small, lineHeight: (small * 15) / 11 }]}>
              {item.subtitle}
            </Words>
          ) : null}
        </View>
      </Pressable>
      <PlateButton
        label={wording.went}
        says={`${wording.went}: flip the mat for ${item.title}`}
        width={button}
        height={46}
        max={m.compact ? 17 : 19}
        onPress={() => onWent(slot)}
      />
    </View>
  );
}

function LastOrders({ metrics: m, width, stats, wording }: { metrics: Metrics; width: number; stats: Stats; wording: BarWords }) {
  const pint = m.compact ? 60 : 74;
  const words = fitText(`Every ${wording.noun} ${wording.done}`, { width: width - pint - 44, maxLines: 1, max: (m.compact ? 23 : 27) * m.grown, min: 14 });
  const faceUp = `${stats.total} mats, all face up`;
  const small = typed(faceUp, 11, width - pint - 44, m.grown);
  return (
    <View style={styles.next} accessible accessibilityLabel={`${wording.finished} Every ${wording.noun} ${wording.done}`}>
      <View style={styles.nextOpen}>
        <Pint metrics={m} full={false} />
        <View>
          <Words style={[styles.hand, { fontSize: (m.compact ? 23 : 28) * m.grown, lineHeight: (m.compact ? 24 : 29) * m.grown }]}>{wording.finished}</Words>
          <Words style={[styles.name, { fontSize: words.size, lineHeight: words.size * 1.08, letterSpacing: words.size * 0.03 }]}>{words.lines[0]}</Words>
          <Words style={[styles.small, { fontSize: small, lineHeight: (small * 15) / 11 }]}>{faceUp}</Words>
        </View>
      </View>
    </View>
  );
}

function Bell({ metrics: m, wording, onRing }: { metrics: Metrics; wording: BarWords; onRing(): void }) {
  const reduced = useReducedMotion();
  const size = m.compact ? 50 : 60;
  const pressed = useSharedValue(0);
  const ring = useSharedValue(1);
  const shake = useSharedValue(0);
  const text = fitText(wording.bell, { width: Math.min(m.width, 420) - size - 60, maxLines: 1, max: (m.compact ? 29 : 34) * m.grown, min: 18 });

  const hit = (event: GestureResponderEvent) => {
    opens(event);
    haptic.thud();
    if (!reduced) {
      ring.set(0);
      ring.set(withTiming(1, { duration: 700, easing: Easing.out(Easing.quad) }));
      shake.set(withSequence(withTiming(1, { duration: 40 }), withSpring(0, { damping: 4, stiffness: 520, mass: 0.4 })));
    }
    onRing();
  };
  const buttonStyle = useAnimatedStyle(() => ({ transform: [{ translateY: pressed.get() * 1.5 }, { scale: 1 - pressed.get() * 0.14 }] }));
  const bellStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${shake.get() * 7}deg` }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${wording.bell} Ring the bell to be given ${oneOf(wording.noun)}`}
      onPressIn={() => pressed.set(withTiming(1, { duration: 50 }))}
      onPressOut={() => pressed.set(withTiming(0, { duration: 140 }))}
      onPress={hit}
      style={styles.bellRow}>
      <View>
        <Words style={[styles.woven, { fontSize: text.size, lineHeight: text.size * 1.02, letterSpacing: text.size * 0.05 }]}>{wording.bell}</Words>
        <Words style={[styles.hand, styles.under, { fontSize: (m.compact ? 15 : 17) * m.grown, lineHeight: (m.compact ? 16 : 19) * m.grown }]}>ring the bell and find out</Words>
      </View>
      <Animated.View style={[{ width: size, height: size }, bellStyle]}>
        {[0, 1].map((i) => (
          <Wave key={i} ring={ring} size={size} late={i * 0.22} />
        ))}
        <Printed sheet={bellSheet(size, 'dome')} />
        <Animated.View style={[StyleSheet.absoluteFill, buttonStyle]}>
          <Printed sheet={bellSheet(size, 'button')} />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

function Wave({ ring, size, late }: { ring: SharedValue<number>; size: number; late: number }) {
  const style = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, (ring.get() - late) / (1 - late)));
    return { opacity: p <= 0 || p >= 1 ? 0 : (1 - p) * 0.8, transform: [{ scale: 0.9 + p * 0.75 }] };
  });
  return <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: size, borderWidth: 2, borderColor: C.brassLight }, style]} />;
}

const styles = StyleSheet.create({
  towel: { position: 'absolute', left: 0, right: 0 },
  column: { paddingTop: 20 },
  row: { flexDirection: 'row', alignSelf: 'center', marginTop: 20 },
  next: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 12, justifyContent: 'space-between' },
  nextOpen: { flexDirection: 'row', alignItems: 'center', gap: 10, height: '100%' },
  hand: { fontFamily: font.caveat.bold, color: C.chalk },
  name: { fontFamily: font.barlow.bold, textTransform: 'uppercase', color: C.cream },
  small: { fontFamily: font.mono.medium, color: '#E4DCC0' },
  bellRow: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18 },
  woven: { fontFamily: font.barlow.bold, textTransform: 'uppercase', color: C.cream, textShadowColor: 'rgba(3,22,14,0.8)', textShadowOffset: { width: 0, height: 1.5 }, textShadowRadius: 1 },
  under: { textAlign: 'center' },
});
