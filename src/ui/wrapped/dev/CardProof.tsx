/**
 * Development only: one card of the lap of honour by itself, at the size of
 * the window, for looking at and for taking pictures of.
 *
 *   /dev/wrapped?card=opening&who=richYear            as it rests, once it has arrived
 *   /dev/wrapped?card=opening&who=richYear&motion=1   arriving; press R, or tap the foot of the window, to play it again
 *   /dev/wrapped?card=cover&who=richYear              the cover; `finale` likewise
 *
 * The stat is the one the engine made for that person, whether or not it
 * chose it for their story. `buttons=1` draws the card as it is laid out when
 * the Back and Next buttons are showing. `try=<name>` bends the stat to an
 * awkward shape (see `stress.ts` for the names each kind has).
 */
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { wrapped, type StatKind } from '@/core/wrapped';
import { PEOPLE } from '@/core/wrapped/__fixtures__/people';
import { useFontsReady } from '@/theme/loading';

import { cardFor } from '../lap/cards';
import { lapCards, LapSlot } from '../lap/LapStory';
import { Mantel } from '../lap/Mantel';
import { NotYet } from '../lap/NotYet';
import { lapFonts } from '../lap/tokens';
import { mantelOf } from '../share/mantelModel';
import type { CardPlace } from '../Story';
import { stressed } from './stress';

/** A place the size of the window, and with `motion` the turn to it a moment after the card is made. `again` plays it over. */
export function useProofPlace(motion: boolean, buttons: boolean): { place: CardPlace; again(): void } {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  // Arriving: the card is made first and turned to a moment later, as it is in a story.
  const [active, setActive] = useState(!motion);
  useEffect(() => {
    if (!motion || active) return;
    const timer = setTimeout(() => setActive(true), 900);
    return () => clearTimeout(timer);
  }, [motion, active]);
  useEffect(() => {
    if (!motion || Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => event.key.toLowerCase() === 'r' && setActive(false);
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  }, [motion]);

  return { place: { index: 0, active, width, height, insets, reduced: motion ? reduced : true, held: false, buttons }, again: () => setActive(false) };
}

export function CardProof({ who, card, motion, buttons, how }: { who?: string; card: string; motion: boolean; buttons: boolean; how?: string }) {
  const person = PEOPLE.find(({ id }) => id === who) ?? PEOPLE[3]!;
  const story = useMemo(() => wrapped(person.input), [person]);
  const mantel = useMemo(() => mantelOf(story), [story]);
  const ready = useFontsReady(lapFonts);
  const { place, again } = useProofPlace(motion, buttons);
  const whole = card === 'cover' || card === 'finale' || card === 'bare' ? lapCards(story).find(({ what }) => what === card) : undefined;
  const made = story.candidates.find(({ stat: other }) => other.kind === card)?.stat;
  const { stat, wrapped: told } = useMemo(() => (made ? stressed(made, how, story) : { stat: undefined, wrapped: story }), [made, how, story]);

  if (!ready) return <View style={proofStyles.fill} />;
  if (card === 'notyet') return <NotYet waiting={how ? { year: new Date().getFullYear(), daysLeft: Number(how) || 1 } : undefined} onLeave={() => router.replace('/dev/wrapped')} />;
  if (!whole && !stat) {
    return (
      <View style={[proofStyles.fill, proofStyles.none]}>
        <Text style={proofStyles.said}>
          {person.id} has no “{card}”. Try another person, or a kind the engine made for them (the proof sheet lists them).
        </Text>
      </View>
    );
  }
  const Drawn = stat ? cardFor(stat.kind as StatKind).Card : null;
  return (
    <View style={proofStyles.fill}>
      {whole ? <LapSlot card={whole} place={place} wrapped={story} /> : Drawn && stat ? <Drawn stat={stat} place={place} wrapped={told} /> : null}
      {card === 'finale' ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <Mantel model={mantel} place={place} />
        </View>
      ) : null}
      {motion ? <Pressable accessibilityLabel="Play it again" onPress={again} style={proofStyles.again} /> : null}
    </View>
  );
}

export const proofStyles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#16241F' },
  none: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  said: { color: '#F4ECD8', fontSize: 16, lineHeight: 24, textAlign: 'center' },
  again: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 28 },
});
