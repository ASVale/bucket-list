import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { countOf, pathToWinner, pick, slipsFor, type Collection, type ItemId, type ItemView, type Tally } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { grown, PAINTED, PLAIN } from '@/ui/a11y/textScale';

import { useLayout } from '../layout';
import { InkButton, TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { ItemObject } from './objects/ItemObject';
import { sizeIn } from './objects/shared';
import { type Chosen } from './chosen';
import { TurnCard } from './TurnCard';
import { allOfYou, capital, numberWord } from './words';

/** How the draw moves about before it stops: slower and slower, about 1.5 s in all. */
const STEPS = [60, 60, 70, 80, 95, 115, 140, 170, 210, 270];

/** What everyone said yes to, dealt face down and turned over, and the draw between them. */
export function Matches({ collection, hand, matches, choosers, seen, onChoose, onDealAgain, width }: {
  collection: Collection;
  hand: ItemView[];
  matches: Tally[];
  choosers: number;
  seen: readonly ItemId[];
  onChoose: (chosen: Chosen, seen: ItemId[]) => void;
  onDealAgain: () => void;
  width: number;
}) {
  const { size, height } = useLayout();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const regular = size === 'regular';
  // Much bigger words leave no room for a foot laid over the cards, so it goes under them.
  const { fontScale } = useWindowDimensions();
  const inline = regular || grown(fontScale, PLAIN) > PAINTED;
  const byId = useMemo(() => new Map(hand.map((item) => [item.id, item])), [hand]);
  const shown = useMemo(() => matches.flatMap((tally) => ({ tally, item: byId.get(tally.itemId)! })), [matches, byId]);
  const [drawing, setDrawing] = useState(false);
  const lit = useSharedValue(-1);
  const down = useSharedValue(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const alone = shown.length === 1;
  const columns = alone || (shown.length === 2 && !regular) ? 1 : regular ? shown.length === 4 && width < 1000 ? 2 : Math.min(shown.length, width < 1000 ? 3 : 4) : 2;
  const across = Math.min(width - (regular ? 120 : 40), regular ? columns * 230 : columns === 1 ? 260 : 440);
  const room = alone
    ? { width: Math.min(width - 60, 380), height: Math.min(320, height * 0.42) }
    : { width: (across - 18 * (columns - 1)) / columns, height: columns === 1 ? Math.min(220, height * 0.24) : 230 };
  const cell = sizeIn(collection.formId, room);

  const choose = useCallback(
    (index: number, nowSeen: ItemId[]) => {
      const { item, tally } = shown[index];
      onChoose({ item, yes: tally.yes, loves: tally.loves }, nowSeen);
    },
    [onChoose, shown],
  );

  // The only thing you all said yes to needs no drawing: it turns over and that is it.
  useEffect(() => {
    if (!alone) return;
    const timer = setTimeout(() => choose(0, []), reduced ? 500 : 1500);
    return () => clearTimeout(timer);
  }, [alone, choose, reduced]);

  const draw = () => {
    const result = pick(slipsFor(matches, hand), { pool: 'both', seen });
    const winner = shown.findIndex(({ item }) => item.id === result.item?.id);
    if (winner < 0) return;
    setDrawing(true);
    haptic.tap();
    if (reduced) {
      choose(winner, result.seen);
      return;
    }
    down.set(withTiming(1, { duration: 300 }));
    let at = 420;
    const path = pathToWinner(shown.length, winner, STEPS.length);
    STEPS.forEach((wait, step) => {
      const to = path[step];
      timers.current.push(
        setTimeout(() => {
          lit.set(to);
          if (step === STEPS.length - 1) haptic.thud();
          else haptic.step();
        }, at),
      );
      at += wait;
    });
    timers.current.push(setTimeout(() => choose(winner, result.seen), at + 260));
  };

  const title = alone ? 'There is one' : `${capital(numberWord(shown.length))} in common`;
  return (
    <View style={styles.fill}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, styles.centred, { paddingBottom: insets.bottom + (regular ? 60 : inline ? 24 : 164) }]}>
        <View style={styles.headWords}>
          <Text style={[styles.title, regular && styles.titleLarge]} accessibilityRole="header" maxFontSizeMultiplier={PLAIN}>
            {title}
          </Text>
          <Text style={styles.lead} maxFontSizeMultiplier={PLAIN}>
            {alone
              ? `Only one ${collection.wording.noun} got a yes from ${allOfYou(choosers)}.`
              : `A yes from ${allOfYou(choosers)}. A gold star puts an extra slip in the hat.`}
          </Text>
        </View>
        <View style={[styles.grid, { width: across + 8 }]}>
          {shown.map(({ item, tally }, index) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`${item.title}${tally.loves > 0 ? `, ${countOf(tally.loves, 'gold star')}` : ''}. Go with this one`}
              disabled={drawing || alone}
              onPress={() => {
                haptic.thud();
                choose(index, [...seen, item.id]);
              }}
              style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1, transform: [{ rotate: `${alone ? -1.5 : [-1.6, 1.2, 0.8, -1.1][index % 4]}deg` }] })}>
              <Dealt index={index} down={down} lit={lit} size={cell} loves={tally.loves}>
                <ItemObject collection={collection} item={item} room={room} />
              </Dealt>
            </Pressable>
          ))}
        </View>
        {inline && !alone ? (
          // Out of sight during the draw, but keeping its place, so that nothing moves.
          <View style={[styles.wideButtons, drawing && styles.away]} aria-hidden={drawing}>
            <DrawButtons noun={collection.wording.noun} onDraw={draw} onDealAgain={onDealAgain} />
          </View>
        ) : null}
      </ScrollView>
      {inline || alone || drawing ? null : (
        <View style={[styles.foot, { paddingBottom: insets.bottom + 14 }]}>
          <DrawButtons noun={collection.wording.noun} onDraw={draw} onDealAgain={onDealAgain} />
        </View>
      )}
    </View>
  );
}

function DrawButtons({ noun, onDraw, onDealAgain }: { noun: string; onDraw: () => void; onDealAgain: () => void }) {
  return (
    <View style={styles.drawButtons}>
      <InkButton label="Draw one from the hat" onPress={onDraw} style={styles.wide} />
      <View style={styles.under}>
        <Text style={styles.or} maxFontSizeMultiplier={PLAIN}>
          Or tap the {noun} you want
        </Text>
        <TextButton label="Deal again" onPress={onDealAgain} />
      </View>
    </View>
  );
}

/** One match, dealt face down and then turned up in its turn. */
function Dealt({ index, down, lit, size, loves, children }: {
  index: number;
  down: SharedValue<number>;
  lit: SharedValue<number>;
  size: { width: number; height: number };
  loves: number;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const shown = useSharedValue(reduced ? 1 : 0);
  const turn = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) return;
    const wait = 260 + Math.min(index, 7) * 150;
    shown.set(withDelay(Math.min(index, 7) * 60, withTiming(1, { duration: 220 })));
    turn.set(withDelay(wait, withTiming(1, { duration: 360, easing: Easing.inOut(Easing.quad) })));
    const timer = setTimeout(haptic.step, wait + 180);
    return () => clearTimeout(timer);
  }, [index, reduced, shown, turn]);
  // Turned back down, all together, for the draw.
  const facing = useDerivedValue(() => Math.max(0, turn.value - down.value));
  const wrap = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: (1 - shown.value) * -40 }],
  }));
  return (
    <Animated.View style={wrap}>
      <TurnCard size={size} turn={facing} lit={lit} index={index} loves={loves}>
        {children}
      </TurnCard>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wideButtons: { width: '100%', alignItems: 'center' },
  away: { opacity: 0, pointerEvents: 'none' },
  fill: { flex: 1 },
  headWords: { alignItems: 'center', gap: 4, paddingHorizontal: 24 },
  title: { fontFamily: font.inter.bold, fontSize: 30, lineHeight: 37, letterSpacing: -1, color: colors.ink, textAlign: 'center' },
  titleLarge: { fontSize: 44, lineHeight: 52, letterSpacing: -1.8 },
  lead: { maxWidth: 420, fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: '#3D3A33', textAlign: 'center' },
  scroll: { alignItems: 'center', paddingTop: 4, gap: 22 },
  centred: { flexGrow: 1, justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 18, rowGap: 22, paddingTop: 8 },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: 20 },
  drawButtons: { alignItems: 'center', width: '100%', maxWidth: 380 },
  wide: { alignSelf: 'stretch', minWidth: 260 },
  under: { marginTop: 4, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: space.lg },
  or: { fontFamily: font.inter.medium, fontSize: 14, color: '#3D3A33' },
});
