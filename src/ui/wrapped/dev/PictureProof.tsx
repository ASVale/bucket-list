/**
 * Development only: the finale and its picture, for each made-up person.
 *
 * As it comes: the finale at the size of the window, and under it (scroll
 * down) who it is, what the picture says aloud, and the PNG itself at its own
 * size. `show=story` puts the finale where it lives, as the last card of a
 * real story, to try its buttons on the stage. `show=png` is the PNG alone.
 * `case=` bends the year to try awkward ones: long, many, greek, kanji, title.
 * `outcome=` makes both buttons end that way without handing anything over:
 * saved, shared, saved-instead, put-away, refused or failed.
 */
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { wrapped, type Stat, type Wrapped } from '@/core/wrapped';
import { PEOPLE, type Person } from '@/core/wrapped/__fixtures__/people';
import { font } from '@/theme/fonts';
import { useFontsReady } from '@/theme/loading';
import { Mantel, MANTEL_INK, MANTEL_WALL } from '@/ui/wrapped/lap/Mantel';
import { Marks } from '@/ui/wrapped/lap/Marks';
import { lapFonts } from '@/ui/wrapped/lap/tokens';
import type { Handed } from '@/ui/wrapped/share/handPicture';
import { mantelOf } from '@/ui/wrapped/share/mantelModel';
import { useYearPicture } from '@/ui/wrapped/share/useYearPicture';
import { Story, type CardPlace, type StoryCard } from '@/ui/wrapped/Story';

const personOf = (id: string | undefined): Person => PEOPLE.find((person) => person.id === id) ?? PEOPLE[3]!;

/** The same year with something awkward about it, to see what the picture does. */
function bent(year: Wrapped, how: string | undefined): Wrapped {
  const { summary } = year;
  const best = summary.best ?? { title: '', listTitle: '', score: 10 };
  const withStreak = (weeks: number): Stat[] => year.story.map((stat) => (stat.kind === 'streak' ? { ...stat, data: { ...stat.data, longest: weeks } } : stat));
  switch (how) {
    case 'long':
      return {
        ...year,
        story: withStreak(52),
        summary: { ...summary, total: 1234, lists: 37, type: 'A bit of everything, mostly at a table', longestStreak: 52, best: { ...best, title: 'The Unbearable Lightness of Being, and Other Very Long Titles', score: 9.5 } },
      };
    case 'many':
      return { ...year, story: withStreak(31), summary: { ...summary, total: 236, lists: 19, type: 'Eats well, then walks it off', longestStreak: 31, best: { ...best, title: 'Supercalifragilisticexpialidocious' } } };
    case 'greek':
      return { ...year, summary: { ...summary, type: 'All-rounder', best: { ...best, title: 'Αμοργός' } } };
    case 'kanji':
      return { ...year, summary: { ...summary, type: 'One of a kind', best: { ...best, title: '千と千尋の神隠し' } } };
    case 'title':
      return { ...year, summary: { ...summary, type: 'Night owl with a notebook' } };
    default:
      return year;
  }
}

const OUTCOMES: readonly Handed[] = ['saved', 'shared', 'saved-instead', 'put-away', 'refused', 'failed'];
/** Buttons that end a given way and hand nothing to anyone. */
function pretend(outcome: string | undefined) {
  const handed = OUTCOMES.find((one) => one === outcome);
  if (!handed) return undefined;
  const after = () => new Promise<Handed>((done) => setTimeout(() => done(handed), 500));
  return { save: after, send: after };
}

export function PictureProof({ who, name, show, bend, outcome }: { who?: string; name?: string; show?: string; bend?: string; outcome?: string }) {
  const fonts = useFontsReady(lapFonts);
  const person = personOf(who);
  const year = useMemo(() => bent(wrapped(person.input), bend), [person, bend]);
  const hands = useMemo(() => pretend(outcome), [outcome]);
  if (!fonts) return <View style={styles.wall} />;
  if (show === 'png') return <Png year={year} name={name} />;
  if (show === 'story') return <OnStage year={year} name={name} hands={hands} />;
  return <Sheet person={person} year={year} name={name} hands={hands} />;
}

/** The PNG and nothing else, at its own size. */
function Png({ year, name }: { year: Wrapped; name?: string }) {
  const model = useMemo(() => mantelOf(year, name), [year, name]);
  const picture = useYearPicture(model, true);
  return (
    <ScrollView style={styles.dark}>
      <ScrollView horizontal>
        <View>
          <Text style={styles.note} testID="state">{model ? picture.state : 'An empty year has no picture.'}</Text>
          {picture.state === 'ready' ? <Image testID="png" source={{ uri: picture.uri }} style={styles.png} /> : null}
        </View>
      </ScrollView>
    </ScrollView>
  );
}

type Proof = StoryCard & { what: 'before' | 'finale' };
const CARDS: Proof[] = [
  { id: 'before', what: 'before', spoken: 'The card before the last. Tap to go on.', seconds: 0, ink: MANTEL_INK, foot: 'dark' },
  { id: 'finale', what: 'finale', spoken: 'Your year on the mantelpiece.', seconds: 0, ink: MANTEL_INK, foot: 'dark' },
];

/** The finale as `LapStory` is to mount it: a plain wall on the stage, and the finale over it. */
type Hands = ReturnType<typeof pretend>;

function OnStage({ year, name, hands }: { year: Wrapped; name?: string; hands: Hands }) {
  const router = useRouter();
  const model = useMemo(() => mantelOf(year, name), [year, name]);
  return (
    <Story
      cards={CARDS}
      start={1}
      Marks={Marks}
      backdrop="#16241F"
      onLeave={() => router.replace('/dev/wrapped-picture')}
      render={(card) =>
        card.what === 'finale' ? (
          <View style={styles.wall} />
        ) : (
          <View style={[styles.wall, styles.before]}>
            <Text style={styles.beforeText}>The card before the finale. Tap the right to go on.</Text>
          </View>
        )
      }
      renderOver={(card, place) => (card.what === 'finale' ? <Mantel model={model} place={place} hands={hands} /> : null)}
    />
  );
}

/** The finale at the size of the window, and under it everything there is to check. */
function Sheet({ person, year, name, hands }: { person: Person; year: Wrapped; name?: string; hands: Hands }) {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const model = useMemo(() => mantelOf(year, name), [year, name]);
  const picture = useYearPicture(model, true);
  const place = useMemo((): CardPlace => ({ index: 0, active: true, width, height, insets, reduced, held: false, buttons: false }), [width, height, insets, reduced]);
  return (
    <ScrollView style={styles.dark} contentContainerStyle={styles.sheet}>
      <View style={{ width, height, backgroundColor: MANTEL_WALL }}>
        {model ? <Mantel model={model} place={place} hands={hands} /> : <Text style={[styles.note, styles.none]}>An empty year has no finale and no picture.</Text>}
      </View>
      <View style={styles.tabs} accessibilityRole="tablist">
        {PEOPLE.map(({ id }) => (
          <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: id === person.id }} onPress={() => router.setParams({ who: id })} style={[styles.tab, id === person.id && styles.tabOn]}>
            <Text style={[styles.tabText, id === person.id && styles.tabTextOn]}>{id}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.note}>{person.about}</Text>
      <Text style={styles.note}>Said aloud: {model?.spoken ?? 'nothing: there is no picture.'}</Text>
      <Text style={styles.note}>The PNG, at its own size ({picture.state}):</Text>
      <ScrollView horizontal>
        {picture.state === 'ready' ? <Image testID="png" source={{ uri: picture.uri }} style={styles.png} /> : <View style={styles.png} />}
      </ScrollView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wall: { flex: 1, backgroundColor: MANTEL_WALL },
  dark: { flex: 1, backgroundColor: '#111814' },
  sheet: { gap: 12, paddingBottom: 40 },
  before: { alignItems: 'center', justifyContent: 'center', padding: 40 },
  beforeText: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 24, color: '#F4ECD8', textAlign: 'center' },
  note: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 21, color: '#E8E2D0', paddingHorizontal: 16, maxWidth: 760 },
  none: { marginTop: 120 },
  png: { width: 1080, height: 1350 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, marginTop: 16 },
  tab: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 22, borderWidth: 1.5, borderColor: '#E8E2D0' },
  tabOn: { backgroundColor: '#E8E2D0' },
  tabText: { fontFamily: font.inter.semibold, fontSize: 14, color: '#E8E2D0' },
  tabTextOn: { color: '#111814' },
});
