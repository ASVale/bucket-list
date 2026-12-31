import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { INTERESTS, type CollectionId } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import type { CommunityListSummary } from '@/services/backend';
import { useSession } from '@/state/session';
import { communityActions, useCommunity } from '@/state/social';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';

import { miniatureFor } from '../launcher/miniatures';
import { useLayout } from '../layout';
import { InkButton, TextButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { MiniObject } from '../styles/MiniObject';
import { colors, space } from '../tokens';
import { HOME, useFlow } from './flow';
import { PencilTick } from './PencilTick';
import { communityLook, exampleThing } from './looks';
import { spread } from './spread';
import { pageWidth, Problem, StepPage, usePagePad } from './StepPage';
import { TickLine } from './TickLine';
import { generalProblem } from './words';
import { grown, PAINTED, PLAIN } from '../a11y/textScale';

const SUGGESTED = 3;
const MOST = 12;
const GAP = 18;
const NONE: string[] = [];

/** What is on the page: the lists in order, those on the desk already, and those marked. */
interface Shelf {
  lists: CommunityListSummary[];
  here: ReadonlySet<string>;
  chosen: string[];
}
/** With nothing to go on, a bit of everything. */
const ALL = INTERESTS.map((interest) => interest.id);

/** The ids of the example lists still here, as they were when this page opened. */
function exampleIds(): CollectionId[] {
  const { order, meta } = useStore.getState();
  return order.filter((id) => meta[id]?.origin === 'sample');
}

export function StarterStep() {
  const router = useRouter();
  const layout = useLayout();
  const pad = usePagePad();
  const wide = layout.size === 'regular';
  const hydrated = useStore((state) => state.hydrated);
  const lists = useStore((state) => state.lists);
  const interests = useSession((state) => state.profile?.interests) ?? NONE;
  const matching = useCommunity({ interests });
  const [keep, setKeep] = useState(true);
  /** Null until the person changes anything: then the suggestions stand. */
  const [picked, setPicked] = useState<string[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /**
   * The page as it was when the button was pressed. Each list that is added
   * changes what is on the desk, and so what would be suggested: while they are
   * being added, the page shows this instead.
   */
  const [adding, setAdding] = useState<Shelf | null>(null);
  const examples = useMemo(() => (hydrated ? exampleIds() : []), [hydrated]);

  const offered = spread(matching.items, interests.length > 0 ? interests : ALL).slice(0, MOST);
  // With the examples kept, some of these are on the desk already.
  const onDesk = (id: string) => Boolean(lists[id]) && (keep || !examples.includes(id));
  const fresh = offered.filter((list) => !onDesk(list.id));
  const already = offered.filter((list) => onDesk(list.id));
  const shelf: Shelf = adding ?? {
    lists: [...fresh, ...already],
    here: new Set(already.map((list) => list.id)),
    chosen: (picked ?? fresh.slice(0, SUGGESTED).map((list) => list.id)).filter((id) => !onDesk(id)),
  };
  const { chosen } = shelf;
  const chosenKey = chosen.join();

  // Wide screens show the desk as it will be.
  useEffect(() => {
    if (!wide) return;
    const ids = chosenKey ? chosenKey.split(',') : [];
    const desk = ids.flatMap((id) => {
      const list = matching.items.find((one) => one.id === id);
      return list ? [{ id, look: communityLook(list) }] : [];
    });
    const kept = keep ? examples.flatMap((id) => exampleThing(id) ?? []) : [];
    useFlow.setState({ desk: [...desk, ...kept].slice(0, 9) });
  }, [wide, chosenKey, matching.items, keep, examples]);

  const finish = () => {
    useSession.getState().finishStep('starter');
    router.replace(HOME);
  };

  const add = async () => {
    if (adding || !hydrated) return;
    setAdding(shelf);
    setProblem(null);
    if (!keep) for (const id of exampleIds()) useStore.getState().deleteList(id);
    // New lists go to the front, so the last added ends up first.
    const failed: string[] = [];
    let why = '';
    for (const id of [...chosen].reverse()) {
      const result = await communityActions.saveCopy(id);
      if (!result.ok) {
        failed.unshift(id);
        why = generalProblem(result.error);
      }
    }
    if (failed.length > 0) {
      setAdding(null);
      setPicked(failed);
      setProblem(`${failed.length === 1 ? 'One list' : `${failed.length} lists`} didn’t make it. ${why}`);
      haptic.warned();
      return;
    }
    haptic.slam();
    finish();
  };

  const inner = (wide ? pageWidth(layout) : layout.width) - pad * 2;
  // One to a row once the titles are much bigger, so that no word is broken.
  const big = grown(useWindowDimensions().fontScale, PLAIN);
  const columns = inner / big >= 420 ? 3 : big > PAINTED && inner / big < 270 ? 1 : 2;
  const cell = (inner - GAP * (columns - 1)) / columns;

  return (
    <StepPage
      heading="Start with these?"
      lead={
        interests.length > 0
          ? 'Ready-made lists that go with your stickers. Nothing on them is ticked yet.'
          : 'A few that people keep. Nothing on them is ticked yet.'
      }
      footer={
        <View>
          {problem ? <Problem>{problem}</Problem> : null}
          <InkButton
            label={
              adding
                ? 'Putting them on your desk…'
                : chosen.length === 0
                  ? 'Go to my desk'
                  : `Add ${chosen.length === 1 ? 'one list' : `${chosen.length} lists`} to my desk`
            }
            onPress={() => void add()}
          />
        </View>
      }>
      {matching.status === 'loading' && !adding ? (
        <View style={styles.grid} accessible accessibilityLabel="Fetching lists">
          {[0, 1, 2, 3].map((index) => (
            <View key={index} style={{ width: cell, height: 150 }}>
              <Sketch mark="box" dashed color={colors.faint} seed={index + 3} />
            </View>
          ))}
        </View>
      ) : matching.status === 'error' && !adding ? (
        <View style={styles.nothing}>
          <Problem>{matching.error ? generalProblem(matching.error) : 'The lists could not be fetched.'}</Problem>
          <TextButton label="Try again" onPress={() => void matching.refresh()} />
        </View>
      ) : shelf.lists.length === 0 ? (
        <View style={styles.nothing}>
          <Text style={styles.nothingText}>
            Nobody has made one for {interests.length === 1 ? 'that' : 'those'} yet, so the first will be yours.
          </Text>
        </View>
      ) : (
        <View style={styles.grid}>
          {shelf.lists.map((list, index) => (
            <Offer
              key={list.id}
              list={list}
              width={cell}
              tilt={[-2, 1.5, 2.5, -1][index % 4]}
              here={shelf.here.has(list.id)}
              on={chosen.includes(list.id)}
              onPress={() => {
                if (adding) return;
                haptic.step();
                setPicked(
                  chosen.includes(list.id) ? chosen.filter((id) => id !== list.id) : [...chosen, list.id],
                );
              }}
            />
          ))}
        </View>
      )}

      {examples.length > 0 ? (
        <View style={styles.examples} accessibilityRole="radiogroup">
          <Text style={styles.heading} accessibilityRole="header">
            The example lists
          </Text>
          <Text style={styles.about}>
            This preview comes with {examples.length} lists already on the desk, partly ticked off, so you can see how
            it all looks in use.
          </Text>
          <TickLine radio label="Keep them" on={keep} onChange={() => !adding && setKeep(true)} />
          <TickLine
            radio
            label="Start with a clear desk"
            note="Takes the examples away, with anything you’ve ticked on them."
            on={!keep}
            onChange={() => !adding && setKeep(false)}
          />
        </View>
      ) : null}
    </StepPage>
  );
}

/** One ready-made list, as the object it will be on the desk. */
function Offer({
  list,
  width,
  tilt,
  here,
  on,
  onPress,
}: {
  list: CommunityListSummary;
  width: number;
  tilt: number;
  here: boolean;
  on: boolean;
  onPress: () => void;
}) {
  const look = useMemo(() => communityLook(list), [list]);
  const wide = miniatureFor(list.formId).span === 'wide';
  const by = list.official || !list.author ? 'Bucket List' : list.author.displayName;
  return (
    <Pressable
      accessibilityRole="checkbox"
      aria-disabled={here}
      aria-checked={on || here}
      disabled={here}
      accessibilityLabel={`${list.title}, ${list.itemCount} on it, by ${by}${here ? '. Already on your desk' : ''}`}
      onPress={onPress}
      style={({ pressed }) => [{ width, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
      <View style={styles.object}>
        <View style={{ transform: [{ rotate: `${tilt}deg` }], opacity: here ? 0.5 : 1 }}>
          <MiniObject look={look} formId={list.formId} roomWidth={width - (wide ? 4 : 26)} roomHeight={112} />
        </View>
      </View>
      <View style={styles.caption}>
        {here ? null : (
          <View style={styles.box}>
            <Sketch mark="box" color={colors.ink} strokeWidth={1.5} seed={list.itemCount} />
            {on ? <PencilTick size={27} /> : null}
          </View>
        )}
        <View style={styles.words}>
          <View style={styles.titled}>
            {on ? <Sketch mark="swipe" color={colors.highlighter} seed={list.title.length} style={styles.glow} /> : null}
            <Text style={styles.title}>{list.title}</Text>
          </View>
          <Text style={styles.count}>{here ? 'already on your desk' : `${list.itemCount} on it, by ${by}`}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: space.xl },
  object: { height: 128, alignItems: 'center', justifyContent: 'center' },
  glow: { left: -4, right: -4 },
  caption: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  box: { width: 22, height: 22 },
  words: { flex: 1 },
  titled: { alignSelf: 'flex-start' },
  title: { fontFamily: font.inter.semibold, fontSize: 14.5, lineHeight: 19, color: colors.ink },
  count: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 18, color: '#5E594F' },
  nothing: { gap: space.xs, paddingVertical: space.md },
  nothingText: { fontFamily: font.caveat.bold, fontSize: 24, lineHeight: 29, color: colors.ink },
  examples: { marginTop: space.xxl, paddingTop: space.lg, borderTopWidth: 1, borderTopColor: colors.rule },
  heading: { fontFamily: font.inter.semibold, fontSize: 20, lineHeight: 26, letterSpacing: -0.4, color: colors.ink },
  about: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 21, color: '#5E594F', marginTop: 2, marginBottom: space.sm },
});
