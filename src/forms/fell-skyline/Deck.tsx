import IconChevronDown from '@tabler/icons-react-native/IconChevronDown';
import IconChevronLeft from '@tabler/icons-react-native/IconChevronLeft';
import IconChevronRight from '@tabler/icons-react-native/IconChevronRight';
import IconChevronUp from '@tabler/icons-react-native/IconChevronUp';
import IconMinus from '@tabler/icons-react-native/IconMinus';
import IconPlus from '@tabler/icons-react-native/IconPlus';
import { memo, useEffect, useMemo, type ComponentType } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import type { Direction } from '@/data/terrain/lakes';
import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';

import { haptic } from '../shared/haptics';
import { paper } from './palette';
import { groupAhead } from './range/find';
import type { Range } from './range/model';
import { useMoved, type Flight } from './useFlight';
import type { Wording } from './wording';

export interface GuideTally {
  name: string;
  ids: string[];
  done: number;
}

const ROUND: Direction[] = ['north', 'east', 'south', 'west'];
const BEARING: Record<Direction, number> = { north: 0, east: 90, south: 180, west: 270 };

interface Props {
  left: number;
  width: number;
  bottom: number;
  w: Wording;
  flight: Flight;
  range: Range | null;
  /** The real district, which can be looked at from four sides; null for ground that is made up. */
  direction: Direction | null;
  onTurn(to: Direction): void;
  guides: readonly GuideTally[];
  groupOf(id: string): string | undefined;
  onGuide(guide: GuideTally): void;
  onChase(): void;
  /** Nothing left to choose between. */
  canChase: boolean;
  reduced: boolean;
}

/** What a pilot has to hand: a compass to turn by, the sunbeam, a pad for those who would rather press than drag, and the index of the books. */
export const Deck = memo(function Deck(props: Props) {
  const { left, width, bottom, w, flight, range, direction, onTurn, guides, groupOf, onGuide, onChase, canChase, reduced } = props;
  const moved = useMoved(flight);
  const text = grown(useWindowDimensions().fontScale, PAINTED);
  const ahead = useMemo(
    () => (range && moved && guides.length > 1 ? groupAhead(range, moved, flight.lens, groupOf) : undefined),
    [range, guides.length, flight.lens, groupOf, moved],
  );
  const metres = 9000 / Math.max(1, moved?.zoom ?? 1);

  return (
    <View pointerEvents="box-none" style={[styles.deck, { left, width, bottom }]}>
      <View pointerEvents="box-none" style={styles.hands}>
        {direction ? <Compass w={w} direction={direction} onTurn={onTurn} reduced={reduced} /> : <View />}
        {canChase ? <ChaseButton w={w} onPress={onChase} short={width < 384 * text} /> : null}
        <View style={styles.pad}>
          <View style={styles.padRow}>
            <PadKey Icon={IconMinus} label={w.glide.wider} onPress={() => flight.nudge({ zoom: 1 / 1.35 })} />
            <PadKey Icon={IconChevronUp} label={w.glide.on} onPress={() => flight.nudge({ z: 3000 })} />
            <PadKey Icon={IconPlus} label={w.glide.closer} onPress={() => flight.nudge({ zoom: 1.35 })} />
          </View>
          <View style={styles.padRow}>
            <PadKey Icon={IconChevronLeft} label={w.glide.left} onPress={() => flight.nudge({ x: -metres })} />
            <PadKey Icon={IconChevronDown} label={w.glide.back} onPress={() => flight.nudge({ z: -3000 })} />
            <PadKey Icon={IconChevronRight} label={w.glide.right} onPress={() => flight.nudge({ x: metres })} />
          </View>
        </View>
      </View>
      {guides.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.index} contentContainerStyle={styles.indexIn}>
          {guides.map((guide) => {
            const said = w.guide(guide.name);
            const on = guide.name === ahead;
            return (
              <Pressable
                key={guide.name}
                accessibilityRole="button"
                accessibilityLabel={`${said?.number ? `Book ${said.number}, ` : ''}${said?.name ?? guide.name}: ${w.tally(guide.done, guide.ids.length)}`}
                hitSlop={{ top: 4, bottom: 4 }}
                onPress={() => {
                  haptic.tap();
                  onGuide(guide);
                }}
                style={({ pressed }) => [styles.guide, { height: Math.round(36 * text) }, on && styles.guideOn, pressed && styles.pressed]}>
                {said?.number ? <Text maxFontSizeMultiplier={PAINTED} style={[styles.guideNumber, on && styles.guideNumberOn]}>{said.number}</Text> : null}
                <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={[styles.guideName, on && styles.guideNameOn]}>{said?.short ?? guide.name}</Text>
                <Text maxFontSizeMultiplier={PAINTED} style={[styles.guideTally, on && styles.guideTallyOn]}>{guide.done}/{guide.ids.length}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
});

function PadKey({ Icon, label, onPress }: { Icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>; label: string; onPress(): void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={{ top: 3, bottom: 3, left: 4, right: 4 }}
      onPress={() => {
        haptic.step();
        onPress();
      }}
      style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}>
      <Icon size={19} color={paper.ink} strokeWidth={2.1} />
    </Pressable>
  );
}

function Compass({ w, direction, onTurn, reduced }: { w: Wording; direction: Direction; onTurn(to: Direction): void; reduced: boolean }) {
  const next = ROUND[(ROUND.indexOf(direction) + 1) % 4];
  // The card turns under the lubber line: whichever way is being looked comes to the top.
  const turned = useSharedValue(-BEARING[direction]);
  useEffect(() => {
    // The short way round, so west to north goes on and not back.
    const to = -BEARING[direction];
    const from = turned.get();
    const delta = ((((to - from) % 360) + 540) % 360) - 180;
    turned.set(reduced ? from + delta : withTiming(from + delta, { duration: 520 }));
  }, [direction, reduced, turned]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turned.get()}deg` }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${w.looking(direction)}. ${w.turn(next)}`}
      onPress={() => {
        haptic.thud();
        onTurn(next);
      }}
      style={({ pressed }) => [styles.compass, pressed && styles.pressed]}>
      <View style={styles.rose}>
        <Animated.View style={spin}>
          <Svg width={50} height={50} viewBox="-25 -25 50 50">
            <Circle r={23} fill={paper.sheet} stroke={paper.ink} strokeWidth={1.1} />
            <Circle r={19.5} fill="none" stroke={paper.ink} strokeWidth={0.5} opacity={0.5} />
            <Path d="M0-18L3.4-3.4 18 0 3.4 3.4 0 18-3.4 3.4-18 0-3.4-3.4Z" fill={paper.sheetDeep} stroke={paper.ink} strokeWidth={0.8} strokeLinejoin="round" />
            <Path d="M0-18L3.4-3.4-3.4-3.4Z" fill={paper.red} stroke={paper.ink} strokeWidth={0.8} strokeLinejoin="round" />
            <Path d="M9.5-9.5L2.4-2.4M9.5 9.5L2.4 2.4M-9.5 9.5L-2.4 2.4M-9.5-9.5L-2.4-2.4" stroke={paper.ink} strokeWidth={0.7} />
          </Svg>
        </Animated.View>
        <View pointerEvents="none" style={styles.lubber} />
      </View>
      <Text maxFontSizeMultiplier={PAINTED} style={styles.facing}>{w.quarter(direction)}</Text>
    </Pressable>
  );
}

/** The randomiser's own button: a low sun and its words. */
export function ChaseButton({ w, onPress, short }: { w: Wording; onPress(): void; short?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={w.chaseLabel}
      hitSlop={4}
      onPress={() => {
        haptic.thud();
        onPress();
      }}
      style={({ pressed }) => [styles.chase, short && styles.chaseShort, pressed && styles.pressed]}>
      <Svg width={22} height={22} viewBox="-11 -11 22 22">
        <Circle r={4.6} fill={paper.goldWash} stroke={paper.ink} strokeWidth={1.1} />
        <Path d="M0-9.6V-7M6.8-6.8L5-5M9.6 0H7M-6.8-6.8L-5-5M-9.6 0H-7M-7 7L-2.6 3M-9 9.6L-0.6 6.2" stroke={paper.ink} strokeWidth={1.2} strokeLinecap="round" />
      </Svg>
      {short ? null : <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.chaseLabel}>{w.chase}</Text>}
    </Pressable>
  );
}

const glass = 'rgba(243,236,218,0.94)';

const styles = StyleSheet.create({
  deck: { position: 'absolute', gap: 8 },
  hands: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 10, gap: 6 },
  compass: { width: 58, alignItems: 'center' },
  rose: { width: 50, height: 50, borderRadius: 25, backgroundColor: paper.sheet, alignItems: 'center', justifyContent: 'center', shadowColor: '#0C1618', shadowOpacity: 0.3, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  lubber: { position: 'absolute', top: -3, width: 2, height: 8, backgroundColor: paper.ink, borderRadius: 1 },
  facing: {
    marginTop: 3, minWidth: 22, textAlign: 'center', fontFamily: font.sofia.bold, fontSize: 13, letterSpacing: 1, color: paper.ink,
    backgroundColor: glass, paddingHorizontal: 5, borderRadius: 2, overflow: 'hidden',
  },
  pad: {
    backgroundColor: glass, borderRadius: 9, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(16,28,29,0.45)', padding: 3, gap: 2,
    shadowColor: '#0C1618', shadowOpacity: 0.25, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  padRow: { flexDirection: 'row', gap: 2 },
  key: { width: 36, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  keyPressed: { backgroundColor: paper.edge },
  chase: {
    height: 44, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 9, paddingRight: 13, borderRadius: 22,
    backgroundColor: glass, borderWidth: 1.2, borderColor: paper.ink,
    shadowColor: '#0C1618', shadowOpacity: 0.25, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  chaseShort: { width: 44, paddingLeft: 0, paddingRight: 0, justifyContent: 'center' },
  chaseLabel: { flexShrink: 1, fontFamily: font.sofia.bold, fontSize: 14, letterSpacing: 0.7, textTransform: 'uppercase', color: paper.ink },
  // Room above and below for a finger, which takes up none.
  index: { flexGrow: 0, marginVertical: -4 },
  indexIn: { paddingHorizontal: 10, paddingVertical: 4, gap: 6, alignItems: 'center' },
  guide: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, borderRadius: 4,
    backgroundColor: glass, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(16,28,29,0.45)',
  },
  guideOn: { backgroundColor: paper.ink, borderColor: paper.ink },
  guideNumber: { fontFamily: font.dmMono.medium, fontSize: 11, color: paper.red },
  guideNumberOn: { color: paper.goldWash },
  guideName: { fontFamily: font.sofia.bold, fontSize: 13.5, letterSpacing: 0.9, textTransform: 'uppercase', color: paper.ink },
  guideNameOn: { color: paper.sheet },
  guideTally: { fontFamily: font.dmMono.medium, fontSize: 10.5, color: paper.soft },
  guideTallyOn: { color: paper.clothInk },
  pressed: { opacity: 0.65 },
});
