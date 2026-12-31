import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { countOf, outcomeOf, type Ballot, type Collection, type ItemId, type ItemView } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLayout } from '../layout';
import { InkButton } from '../sketch/buttons';
import { colors } from '../tokens';
import { BackBar } from './BackBar';
import { ENVELOPE, EnvelopeBack, EnvelopePocket } from './Envelope';
import { Matches } from './Matches';
import { NoMatch } from './NoMatch';
import { type Chosen } from './chosen';
import { tintOf } from './tints';
import { belongingTo, capital, numberWord } from './words';
import { Lined } from '../Lined';

/** After the last envelope, a breath before what is in them is looked at. */
const BREATH_MS = 1050;

/** The envelopes opened one at a time, and then what they had in common. */
export function Reveal({ collection, hand, names, ballots, seen, onChoose, onDealAgain, onLeave, width }: {
  collection: Collection;
  hand: ItemView[];
  names: string[];
  ballots: readonly Ballot[];
  /** Already drawn from this hand's matches and turned down. */
  seen: readonly ItemId[];
  onChoose: (chosen: Chosen, seen: ItemId[]) => void;
  onDealAgain: () => void;
  onLeave: () => void;
  width: number;
}) {
  const insets = useSafeAreaInsets();
  const { size, height } = useLayout();
  const regular = size === 'regular';
  // Coming back from the winner to draw another: the envelopes are open already.
  const [opened, setOpened] = useState(seen.length > 0 ? names.length : 0);
  const [counted, setCounted] = useState(seen.length > 0);
  const outcome = useMemo(() => outcomeOf(hand.map(({ id }) => id), ballots), [hand, ballots]);
  const allOpen = opened >= names.length;
  const across = Math.min(width - 32, regular ? 640 : 420);
  const envelopes = layEnvelopes(names.length, across, height - insets.top - insets.bottom - (regular ? 390 : 230));

  useEffect(() => {
    if (!allOpen || counted) return;
    const timer = setTimeout(() => setCounted(true), BREATH_MS);
    return () => clearTimeout(timer);
  }, [allOpen, counted]);

  const openNext = () => {
    haptic.thud();
    setOpened((count) => Math.min(names.length, count + 1));
  };

  return (
    <View style={[styles.fill, { width }]}>
      <BackBar label="Stop choosing" onPress={onLeave} />
      {counted ? (
        outcome.matches.length > 0 ? (
          <Matches
            collection={collection}
            hand={hand}
            matches={outcome.matches}
            choosers={names.length}
            seen={seen}
            onChoose={onChoose}
            onDealAgain={onDealAgain}
            width={width}
          />
        ) : (
          <NoMatch
            collection={collection}
            hand={hand}
            misses={outcome.nearMisses}
            choosers={names.length}
            onChoose={onChoose}
            onDealAgain={onDealAgain}
            width={width}
          />
        )
      ) : (
        <View style={[styles.table, { paddingBottom: insets.bottom + (regular ? 110 : 18) }]}>
          <View style={styles.headWords}>
            <Text style={[styles.title, regular && styles.titleLarge]} accessibilityRole="header" maxFontSizeMultiplier={PLAIN}>
              {opened === 0 ? 'Everybody is in' : allOpen ? 'So, what matches?' : `${capital(numberWord(opened))} open`}
            </Text>
            <Text style={styles.lead} maxFontSizeMultiplier={PLAIN}>
              {opened === 0
                ? 'Put the phone where everyone can see it.'
                : allOpen
                  ? 'Laying them side by side.'
                  : `${capital(numberWord(names.length - opened))} to go.`}
            </Text>
          </View>
          <View style={[styles.envelopes, { width: across }, envelopes.stacked && styles.stacked]}>
            {names.map((name, at) => (
              <Opening
                key={name}
                name={name}
                place={at}
                yes={ballots[at].filter(({ vote }) => vote !== 'no').length}
                noun={collection.wording.noun}
                isOpen={at < opened}
                next={at === opened}
                width={envelopes.width}
                onOpen={openNext}
              />
            ))}
          </View>
          <View style={styles.openButton}>
            {allOpen ? null : (
              <InkButton
                label={`Open ${belongingTo(names[opened])}`}
                accessibilityLabel={`Open the next envelope: ${names[opened]}`}
                onPress={openNext}
              />
            )}
          </View>
        </View>
      )}
    </View>
  );
}

/** What an envelope takes from top to bottom, as a share of its width, and the words under it. */
const TALL = ENVELOPE * 1.5;
const SAID = 46;

/** Two one above the other where that makes them larger; three and four in two rows. */
function layEnvelopes(count: number, room: number, height: number): { width: number; stacked: boolean } {
  const inTwoRows = (height / 2 - SAID) / TALL;
  const beside = (room - 20) / 2;
  if (count > 2) return { width: Math.min(beside, inTwoRows), stacked: false };
  const above = Math.min(room * 0.72, inTwoRows, 270);
  return above > beside ? { width: above, stacked: true } : { width: Math.min(beside, 290), stacked: false };
}

function Opening({ name, place, yes, noun, isOpen, next, width, onOpen }: {
  name: string;
  place: number;
  yes: number;
  noun: string;
  isOpen: boolean;
  next: boolean;
  width: number;
  onOpen: () => void;
}) {
  const reduced = useReducedMotion();
  const open = useSharedValue(0);
  const sealed = useSharedValue(1);
  const out = useSharedValue(0);
  const tint = tintOf(place);
  const h = width * ENVELOPE;
  useEffect(() => {
    if (!isOpen) return;
    if (reduced) {
      sealed.set(0);
      open.set(1);
      out.set(1);
      return;
    }
    sealed.set(withTiming(0, { duration: 130 }));
    open.set(withDelay(110, withTiming(1, { duration: 330, easing: Easing.inOut(Easing.quad) })));
    out.set(withDelay(400, withTiming(1, { duration: 380, easing: Easing.out(Easing.back(1.5)) })));
  }, [isOpen, reduced, open, sealed, out]);

  const slip = useAnimatedStyle(() => ({ transform: [{ translateY: h * 0.42 * (1 - out.value) }], opacity: out.value > 0.01 ? 1 : 0 }));
  const words = yes === 0 ? 'Yes to nothing' : `Yes to ${countOf(yes, noun)}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isOpen ? `${name}: ${words}` : `${name}'s envelope, sealed`}
      accessibilityHint={next ? 'Opens it' : undefined}
      aria-disabled={!next}
      disabled={!next}
      onPress={onOpen}
      style={[styles.opening, { width, paddingTop: h * 0.5, transform: [{ rotate: `${[-2.4, 2, 1.6, -1.8][place]}deg` }] }]}>
      <View>
        <EnvelopeBack width={width} tint={tint} open={open} />
        <Animated.View style={[styles.slip, { left: width * 0.09, width: width * 0.82, height: h * 0.72, top: -h * 0.2 }, slip]}>
          <Text style={[styles.slipCount, { fontSize: h * 0.32, lineHeight: h * 0.36 }]} allowFontScaling={false}>
            {yes}
          </Text>
        </Animated.View>
        <View style={StyleSheet.absoluteFill}>
          <EnvelopePocket width={width} tint={tint} open={open} name={name} sealed={sealed} />
        </View>
      </View>
      <Lined style={styles.said} numberOfLines={2} maxFontSizeMultiplier={PLAIN}>
        {isOpen ? words : ' '}
      </Lined>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  table: { flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingTop: 6 },
  headWords: { alignItems: 'center', gap: 4, paddingHorizontal: 24 },
  title: { fontFamily: font.inter.bold, fontSize: 30, lineHeight: 37, letterSpacing: -1, color: colors.ink, textAlign: 'center' },
  titleLarge: { fontSize: 44, lineHeight: 52, letterSpacing: -1.8 },
  lead: { maxWidth: 420, fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: '#3D3A33', textAlign: 'center' },
  envelopes: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 18, rowGap: 6 },
  stacked: { flexDirection: 'column', flexWrap: 'nowrap', alignItems: 'center' },
  opening: { alignItems: 'center' },
  slip: {
    position: 'absolute',
    backgroundColor: '#FFFDF8',
    borderTopWidth: 3,
    borderTopColor: colors.margin,
    alignItems: 'center',
    boxShadow: '1px 2px 5px rgba(50,38,16,0.3)',
  },
  slipCount: { fontFamily: font.caveat.bold, color: colors.ink, paddingHorizontal: 6 },
  said: { minHeight: 22, marginTop: 12, fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 20, color: colors.ink, textAlign: 'center' },
  openButton: { minHeight: 54, minWidth: 230 },
});
