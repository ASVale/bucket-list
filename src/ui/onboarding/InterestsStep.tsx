import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { LinearTransition, ReduceMotion } from 'react-native-reanimated';

import { INTERESTS } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useSession } from '@/state/session';
import { useCommunity } from '@/state/social';
import { font } from '@/theme/fonts';

import { DeskPaper } from '../launcher/DeskPaper';
import { miniatureFor } from '../launcher/miniatures';
import { useLayout } from '../layout';
import { InkButton } from '../sketch/buttons';
import { MiniObject } from '../styles/MiniObject';
import { colors, minTouch, space } from '../tokens';
import { pathTo, useFlow, type DeskThing } from './flow';
import { InterestSticker } from './InterestSticker';
import { Landing } from './Landing';
import { communityLook, formOf } from './looks';
import { spread } from './spread';
import { pageWidth, Problem, StepPage, usePagePad } from './StepPage';
import { generalProblem } from './words';
import { grown, PAINTED, PLAIN } from '../a11y/textScale';
import { BucketMark } from '../brand/BucketLoad';

const SETTLE_MS = 220;
const NONE: string[] = [];

export function InterestsStep() {
  const router = useRouter();
  const layout = useLayout();
  const pad = usePagePad();
  const wide = layout.size === 'regular';
  const saved = useSession((state) => state.profile?.interests) ?? NONE;
  const chosen = useFlow((state) => state.interests) ?? saved;
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { things, waiting } = useWhatTurnsUp(chosen);

  // On a wide screen the lists that match are laid on the desk beside the page.
  useEffect(() => {
    if (wide) useFlow.setState({ desk: chosen.length > 0 ? things : null });
  }, [wide, things, chosen.length]);
  useEffect(() => () => useFlow.setState({ desk: null }), []);

  const inner = (wide ? pageWidth(layout) : layout.width) - pad * 2;
  const big = grown(useWindowDimensions().fontScale, PLAIN);
  const columns = Math.max(big > PAINTED ? 2 : 3, Math.floor(inner / (112 * big)));

  const toggle = (id: string) => {
    const on = chosen.includes(id);
    if (on) haptic.step();
    else haptic.thud();
    useFlow.setState({ interests: on ? chosen.filter((one) => one !== id) : [...chosen, id] });
  };

  const next = async () => {
    if (saving) return;
    if (chosen.length === 0 && saved.length === 0) {
      useSession.getState().finishStep('interests');
      router.push(pathTo('starter'));
      return;
    }
    setSaving(true);
    setProblem(null);
    const result = await useSession.getState().chooseInterests([...chosen]);
    setSaving(false);
    if (result.ok) router.push(pathTo('starter'));
    else setProblem(generalProblem(result.error));
  };

  return (
    <StepPage
      heading="What are you into?"
      lead="Peel off a few and stick them on. Three or so gives us something to go on; none is fine too."
      footer={
        <View style={styles.foot}>
          {wide ? null : <Preview things={things} chosen={chosen.length} waiting={waiting} short={layout.height < 620} />}
          {problem ? <Problem>{problem}</Problem> : null}
          <InkButton
            label={saving ? 'Sticking them on…' : chosen.length === 0 ? 'None for now' : 'Those are mine'}
            onPress={() => void next()}
          />
        </View>
      }>
      <View style={styles.sheet}>
        {INTERESTS.map(({ id, name }, index) => {
          const on = chosen.includes(id);
          return (
            <Pressable
              key={id}
              accessibilityRole="checkbox"
              aria-checked={on}
              accessibilityLabel={name}
              onPress={() => toggle(id)}
              style={({ pressed }) => [
                styles.cell,
                { width: `${100 / columns}%` },
                pressed && !on && { transform: [{ rotate: '-5deg' }, { translateY: -4 }, { scale: 1.06 }] },
              ]}>
              <View style={{ transform: [{ rotate: `${((index * 7) % 9) - 4}deg` }] }}>
                <InterestSticker id={id} size={66} peeled={on} />
              </View>
              <Text style={[styles.name, on && styles.taken]}>{name}</Text>
            </Pressable>
          );
        })}
      </View>
    </StepPage>
  );
}

/** The community lists that go with these interests, as things for the desk. */
function useWhatTurnsUp(chosen: readonly string[]): { things: DeskThing[]; waiting: boolean } {
  const [settled, setSettled] = useState<string[]>(() => [...chosen]);
  const key = chosen.join();
  useEffect(() => {
    const timer = setTimeout(() => setSettled(key ? key.split(',') : []), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [key]);
  const { items, status } = useCommunity({ interests: settled });
  const things = useMemo(() => {
    // The newest choice shows first, so that each one is seen to do something.
    return spread(items, [...settled].reverse())
      .slice(0, 6)
      .map((list) => ({ id: list.id, look: communityLook(list) }));
  }, [items, settled]);
  return { things: settled.length > 0 ? things : [], waiting: status === 'loading' || settled.join() !== key };
}

/** On a phone: the edge of the desk, and what is turning up on it. */
function Preview(props: { things: DeskThing[]; chosen: number; waiting: boolean; short: boolean }) {
  const { chosen, waiting, short } = props;
  const things = props.things.slice(0, 3);
  const words =
    chosen === 0
      ? 'Whatever you pick turns up here as a list.'
      : things.length > 0
        ? null
        : waiting
          ? 'Having a look…'
          : 'Nothing ready-made for that yet. You can start one yourself.';
  return (
    <View
      style={[styles.preview, short && { minHeight: 58 }]}
      accessible
      accessibilityLabel={
        words ?? `Lists you will be offered: ${things.map((thing) => thing.look.collection.title).join(', ')}`
      }>
      <DeskPaper />
      {chosen > 0 && words && waiting ? <BucketMark size={30} /> : null}
      {words ? <Text style={styles.previewWords}>{words}</Text> : null}
      {things.map((thing, index) => (
        <Animated.View
          key={thing.id}
          layout={LinearTransition.duration(220).reduceMotion(ReduceMotion.System)}>
          <Landing height={40} tilt={[-3, 2, 4][index]}>
            <MiniObject
              look={thing.look}
              formId={formOf(thing)}
              roomWidth={miniatureFor(formOf(thing)).span === 'wide' ? 150 : 84}
              roomHeight={short ? 44 : 76}
            />
          </Landing>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md },
  cell: { alignItems: 'center', minHeight: minTouch, paddingHorizontal: 3 },
  name: {
    fontFamily: font.inter.medium,
    fontSize: 13,
    lineHeight: 17,
    textAlign: 'center',
    color: colors.ink,
    marginTop: 2,
  },
  taken: { color: colors.pencil, textDecorationLine: 'line-through' },
  foot: { gap: space.sm },
  preview: {
    minHeight: 96,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
    overflow: 'hidden',
    borderRadius: 4,
    boxShadow: 'inset 0px 2px 6px rgba(50,40,20,0.18)',
  },
  previewWords: {
    fontFamily: font.caveat.semibold,
    fontSize: 20,
    lineHeight: 24,
    color: '#5E594F',
    textAlign: 'center',
    paddingHorizontal: space.md,
  },
});
