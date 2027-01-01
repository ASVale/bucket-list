import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { useSession } from '@/state/session';
import { font, type FontName } from '@/theme/fonts';
import { useFontsReady } from '@/theme/loading';
import { grown, PLAIN } from '@/ui/a11y/textScale';

import { filmPath, LAMP } from '../launcher/art/FilmStrip';
import { useLayout } from '../layout';
import { InkButton, TextButton } from '../sketch/buttons';
import { MiniObject, objectFit } from '../styles/MiniObject';
import { colors, space } from '../tokens';
import { firstPage, HOME, pathTo, type DeskThing } from './flow';
import { Landing } from './Landing';
import { exampleThing, formOf } from './looks';
import { Problem } from './StepPage';
import { generalProblem } from './words';
import { Lined } from '../Lined';
import { LiveView } from '../a11y/Live';

/**
 * Where each thing comes to rest, as shares of the paper: its left edge, top
 * edge and width, then its angle. Later ones lie on top.
 */
type Place = readonly [left: number, top: number, width: number, tilt: number];
interface Lying {
  id: string;
  /** What is said when it is touched. */
  says: string;
  tall: Place;
  broad: Place;
  /** On a short phone. One without this stays in the drawer there. */
  tight?: Place;
}

const NOWHERE: Place = [0, 0, 0, 0];

// None lies on another's words: they may touch at the edges and no more.
const LYING: Lying[] = [
  { id: 'countries', says: 'Countries are a scratch-off map. Been there? Rub the gold off.', tall: [0.04, 0.02, 0.8, -2], broad: [0.02, 0.03, 0.58, -2], tight: [0.07, 0.01, 0.84, -2] },
  { id: 'grounds', says: 'Football grounds are scarves on a rail. Go to a match and hang one up.', tall: [0.05, 0.42, 0.4, -3], broad: [0.64, 0.02, 0.34, 3] },
  { id: 'recipes', says: 'Recipes are on the hob. Cook one and turn the gas off.', tall: [0.56, 0.4, 0.39, 3], broad: [0.04, 0.39, 0.28, -3] },
  { id: 'pubs', says: 'Pubs are beer mats. Had a drink there? Turn the mat over.', tall: [0.69, 0.755, 0.27, 7], broad: [0.37, 0.41, 0.24, 6], tight: [0.67, 0.6, 0.3, 6] },
  { id: 'books', says: 'Books are the pile by the bed. Finish one and slide it off.', tall: NOWHERE, broad: [0.655, 0.5, 0.32, -2] },
  { id: 'films', says: 'Films roll up the screen in the end credits. Stay until the end of them.', tall: [0.03, 0.82, 0.62, -1], broad: [0.03, 0.77, 0.58, 1], tight: [0.03, 0.73, 0.6, -1] },
];
const THINGS = LYING.flatMap((lying) => {
  const thing = exampleThing(lying.id);
  return thing ? [{ ...lying, thing }] : [];
});

const FONTS: readonly FontName[] = [font.barlow.bold, font.cinzel.bold, font.caveat.bold, font.inter.regular];

export function WelcomeStep() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { size, width, height, landscape } = useLayout();
  const lettered = useFontsReady(FONTS);
  const [said, setSaid] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const beside = size === 'regular' && landscape;
  const big = size === 'regular';
  const short = height < 640;
  const copyWidth = beside ? Math.min(460, width * 0.4) : Math.min(width - 40, big ? 560 : 440);
  const deskWidth = beside ? width - copyWidth - 96 : Math.min(width, big ? 720 : 480);
  const top = insets.top + (short ? 4 : 12);
  const deskHeight = beside
    ? Math.min(height - 40, deskWidth * 1.05)
    : Math.min(deskWidth * (big ? 0.98 : 1.24), height - top - (short ? 290 : big ? 430 : 318));

  const lookRound = async () => {
    const result = await useSession.getState().continueAsGuest();
    if (result.ok) router.replace(HOME);
    else setProblem(generalProblem(result.error));
  };

  // A short page has room for three of them at a size to be read.
  const tight = !big && deskHeight < deskWidth * 1.1;
  const placeOf = (one: Lying): Place => (big ? one.broad : tight ? (one.tight ?? NOWHERE) : one.tall);

  const desk = (
    <View style={{ width: deskWidth, height: deskHeight }}>
      {THINGS.filter((one) => placeOf(one)[2] > 0).map((one, index) => (
        <Lie
          key={one.id}
          thing={one.thing}
          says={one.says}
          place={placeOf(one)}
          order={index}
          desk={{ width: deskWidth, height: deskHeight }}
          onTouch={() => setSaid(one.says)}
        />
      ))}
    </View>
  );

  const words = (
    <View style={{ width: copyWidth }}>
      <Headline size={big ? 46 : short ? 26 : width < 360 ? 28 : 32} />
      <LiveView says={said ?? ''} arrives={false} style={[styles.said, short && { minHeight: 44 }]}>
        {said ? (
          <Lined style={styles.saying} numberOfLines={3}>
            {said}
          </Lined>
        ) : (
          <Text style={styles.lead}>
            So here it doesn’t. Things you’ve done, things you mean to, each kept its own way.
          </Text>
        )}
      </LiveView>
      {problem ? <Problem>{problem}</Problem> : null}
      <InkButton label="Get started" onPress={() => router.push(pathTo(firstPage()))} />
      <TextButton
        label="Have a look round first"
        accessibilityLabel="Have a look round first, without an account"
        onPress={() => void lookRound()}
        style={styles.look}
      />
    </View>
  );

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        styles.page,
        beside ? styles.beside : big ? styles.tower : styles.stacked,
        { paddingTop: top, paddingBottom: insets.bottom + (short ? 2 : 12), opacity: lettered ? 1 : 0 },
      ]}>
      {desk}
      {words}
    </ScrollView>
  );
}

/** One of the lists on show. It can be poked. */
function Lie({
  thing,
  says,
  place,
  order,
  desk,
  onTouch,
}: {
  thing: DeskThing;
  says: string;
  place: Place;
  order: number;
  desk: { width: number; height: number };
  onTouch: () => void;
}) {
  const press = useSharedValue(0);
  const [left, top, share, tilt] = place;
  const formId = formOf(thing);
  const room = desk.width * share;
  const { height, scale } = objectFit(formId, room, desk.height, 2.2);
  return (
    <Landing
      delay={160 + order * 90}
      // Not from far: each would fall across the words of those already down.
      height={34}
      turn={order % 2 ? -5 : 6}
      scale={1.1}
      tilt={tilt}
      style={{
        position: 'absolute',
        left: desk.width * left,
        top: Math.min(desk.height * top, desk.height - height * scale),
      }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={says}
        onPressIn={() => press.set(withTiming(1, { duration: 140 }))}
        onPressOut={() => press.set(withSpring(0, { damping: 11, stiffness: 180 }))}
        onPress={() => {
          haptic.thud();
          onTouch();
        }}>
        <MiniObject look={thing.look} formId={formId} roomWidth={room} roomHeight={desk.height} maxScale={2.2} press={press} />
      </Pressable>
    </Landing>
  );
}

/** The one line that says it, with its two subjects dressed as themselves. */
function Headline({ size }: { size: number }) {
  const line = size * 1.2;
  // The mat and the frame are cut to the size their words have grown to.
  const big = grown(useWindowDimensions().fontScale, PLAIN);
  const text = [styles.headline, { fontSize: size, lineHeight: line }];
  const word = (value: string, index: number) => (
    <Text key={index} style={text} maxFontSizeMultiplier={PLAIN}>
      {value}
    </Text>
  );
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel="A list of pubs shouldn’t look like a list of films."
      style={[styles.words, { columnGap: size * 0.24 }]}>
      {['A', 'list', 'of'].map(word)}
      <View style={[styles.mat, { height: line * big, paddingHorizontal: size * 0.32 }]}>
        <View style={styles.matRing} />
        <Text style={[styles.dressed, { fontSize: size * 0.94, lineHeight: line, color: '#F6E9C9' }]} maxFontSizeMultiplier={PLAIN}>
          Pubs
        </Text>
      </View>
      {['shouldn’t', 'look', 'like', 'a', 'list', 'of'].map(word)}
      <View style={{ height: line * big, justifyContent: 'center' }}>
        <FilmWord size={size * big} height={line * big} />
      </View>
    </View>
  );
}

/** One frame of a film, with the word for its title card. */
function FilmWord({ size, height }: { size: number; height: number }) {
  const w = size * (size < 28 ? 3.2 : 3.6);
  const edge = height * 0.2;
  return (
    <View style={{ width: w, height, transform: [{ rotate: '-2deg' }] }}>
      <Svg width={w + 4} height={height + 6} style={styles.film}>
        <Path d={filmPath(w, height, edge)} fillRule="evenodd" fill="#3C2814" opacity={0.24} transform="translate(1.5 3)" />
        <Path d={filmPath(w, height, edge)} fillRule="evenodd" fill="#17120E" />
      </Svg>
      <Text style={[styles.title, { fontSize: size * 0.7, lineHeight: height }]} allowFontScaling={false}>
        Films
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, alignItems: 'center' },
  stacked: { justifyContent: 'space-between', gap: space.sm },
  tower: { justifyContent: 'center', gap: 56 },
  beside: { flexDirection: 'row', justifyContent: 'center', gap: 48 },
  words: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: 3 },
  headline: { fontFamily: font.inter.bold, letterSpacing: -1.4, color: colors.ink },
  mat: {
    justifyContent: 'center',
    backgroundColor: '#A3162A',
    borderRadius: 7,
    transform: [{ rotate: '2deg' }],
    boxShadow: '1px 3px 5px rgba(50,40,20,0.35)',
  },
  matRing: { ...StyleSheet.absoluteFill, margin: 3, borderWidth: 1, borderColor: '#E9A3AD', borderRadius: 4 },
  dressed: { fontFamily: font.barlow.bold, textTransform: 'uppercase', letterSpacing: 0.5, includeFontPadding: false },
  title: { fontFamily: font.cinzel.bold, color: LAMP, textAlign: 'center', letterSpacing: 1, includeFontPadding: false },
  film: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  said: { minHeight: 68, justifyContent: 'center', marginVertical: space.xs },
  lead: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 22, color: '#5E594F' },
  saying: { fontFamily: font.caveat.bold, fontSize: 22, lineHeight: 25, color: '#1F3F7A' },
  look: { alignSelf: 'center' },
});
