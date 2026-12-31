import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { grown, PLAIN } from '@/ui/a11y/textScale';

import { miniatureFor } from '../launcher/miniatures';
import { PencilButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { colors, minTouch, space } from '../tokens';
import { filmsExample } from './examples';
import { Body, Heading, Leaf } from './Leaf';
import { PaperSlip, SlipText } from './PaperSlip';
import { Specimen, specimens, type SpecimenId } from './specimens';
import { LiveText } from '../a11y/Live';
import { Lined } from '../Lined';

const Credits = miniatureFor('end-credits').Component;

const OUTFITS = [
  { id: 'credits', label: 'Credits', note: 'The style films come with. Free, for good.' },
  { id: 'video-tapes', label: 'Video tapes', note: 'In the set. Same films, same order, same notes.' },
  { id: 'contact-sheet', label: 'Negatives', note: 'In the set. Swap back whenever you like.' },
] as const;

/** One list, three outfits: the whole pitch, in the reader's hands. */
export function TryOnPage({ width, stage }: { width: number; stage: number }) {
  const [worn, setWorn] = useState<(typeof OUTFITS)[number]['id']>('credits');
  const still = useSharedValue(0);
  const reduced = useReducedMotion();
  const outfit = OUTFITS.find((option) => option.id === worn) ?? OUTFITS[0];
  const artWidth = Math.min(width - 56, 232);
  return (
    <Leaf>
      <Heading>One list, several outfits</Heading>
      <Body>An extra style changes what a list is made of and how you tick it off. Try one on.</Body>
      <View style={styles.tabs} accessibilityRole="tablist">
        {OUTFITS.map((option) => {
          const on = option.id === worn;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="tab"
              accessibilityLabel={`Show Films with Rachel as ${option.label.toLowerCase()}`}
              aria-selected={on}
              onPress={() => {
                haptic.thud();
                setWorn(option.id);
              }}
              style={[styles.tab, on && styles.tabOn]}>
              <Text style={[styles.tabText, on && { color: colors.ink }]} maxFontSizeMultiplier={PLAIN}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={[styles.stage, { height: stage }]}>
        <Animated.View key={worn} entering={reduced ? undefined : FadeIn.duration(220)}>
          {worn === 'credits' ? (
            <View aria-hidden importantForAccessibility="no-hide-descendants">
              <Credits {...filmsExample} width={Math.min(width - 24, 320)} height={128} press={still} />
            </View>
          ) : (
            <Specimen id={worn} width={artWidth} />
          )}
        </Animated.View>
      </View>
      <LiveText arrives={false} style={styles.stageNote}>
        {outfit.note}
      </LiveText>
    </Leaf>
  );
}

const PLATES: { id: SpecimenId; turn: number }[] = [
  { id: 'passport', turn: -1.6 },
  { id: 'scarf', turn: 0 },
  { id: 'review-pages', turn: 1.4 },
  { id: 'recipe-tin', turn: 0 },
  { id: 'parcels', turn: 0 },
  { id: 'swim-badges', turn: -1 },
];

/** The plates: six more drawings, each opens on a closer look. */
export function PlatesPage({ width, columns }: { width: number; columns: 2 | 3 }) {
  const [closer, setCloser] = useState<SpecimenId | null>(null);
  const gap = 22;
  const plate = Math.floor((width - gap * (columns - 1)) / columns);
  const info = closer ? specimens[closer] : null;
  return (
    <Leaf>
      <Heading>A few from the drawing board</Heading>
      <Body>These are drawings, not finished styles. Tap one for a closer look.</Body>
      <View style={[styles.plates, { columnGap: gap }]}>
        {PLATES.map(({ id, turn }) => (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={`${specimens[id].name}, a style for ${specimens[id].topic.toLowerCase()}. Look closer`}
            onPress={() => {
              haptic.tap();
              setCloser(id);
            }}
            style={({ pressed }) => [
              styles.plate,
              { width: plate, transform: [{ translateY: pressed ? 2 : 0 }, { scale: pressed ? 0.98 : 1 }] },
            ]}>
            <View style={{ height: (plate - 12) * 1.26, justifyContent: 'flex-end', alignItems: 'center' }}>
              <View style={{ transform: [{ rotate: `${turn}deg` }] }}>
                <Specimen id={id} width={plate - 12} />
              </View>
            </View>
            <Text style={styles.plateName}>{specimens[id].name}</Text>
            <Text style={styles.plateTopic}>{specimens[id].topic}</Text>
          </Pressable>
        ))}
      </View>
      {closer && info ? (
        <PaperSlip
          visible
          onClose={() => setCloser(null)}
          title={info.name}
          picture={<Specimen id={closer} width={210} />}>
          <SlipText>{info.becomes}</SlipText>
          <Text style={styles.tickingLabel}>Ticking off</Text>
          <Text style={styles.ticking}>{info.ticking}</Text>
          <PencilButton label="Put it back" onPress={() => setCloser(null)} style={{ marginTop: space.xl }} />
        </PaperSlip>
      ) : null}
    </Leaf>
  );
}

const MATERIALS = [
  { name: 'Claret', colour: '#A3162A' },
  { name: 'Bottle green', colour: '#0B4F3C' },
  { name: 'Navy', colour: '#1D3A6E' },
  { name: 'Mustard', colour: '#B57A00' },
  { name: 'Plum', colour: '#5B2A5E' },
] as const;
const WORDS = ['visited', 'supped in', 'conquered'] as const;

/** The form studio in miniature. Works, because previewing it is free. */
export function StudioPage({ width }: { width: number }) {
  const [colour, setColour] = useState<(typeof MATERIALS)[number]>(MATERIALS[1]);
  const [word, setWord] = useState<(typeof WORDS)[number]>('supped in');
  const mat = Math.min(170, width * 0.5);
  const chipRoom = (grown(useWindowDimensions().fontScale, PLAIN) - 1) * 32;
  return (
    <Leaf>
      <Heading>The form studio</Heading>
      <Body>Mix your own: the colour, the words, what it’s printed on. Trying is free. Keeping it is in the set.</Body>
      <View style={styles.bench}>
        <View
          accessible
          accessibilityLabel={`A ${colour.name.toLowerCase()} beer mat reading London pubs, 12 ${word}`}
          style={[styles.mat, { width: mat, height: mat, borderRadius: mat / 2, backgroundColor: colour.colour }]}>
          <View style={[styles.matRing, { borderRadius: mat / 2 }]} />
          <Text style={styles.matTitle} maxFontSizeMultiplier={1}>
            London pubs
          </Text>
          <Text style={styles.matWord} maxFontSizeMultiplier={1}>
            12 {word}
          </Text>
        </View>
        <View style={[styles.chips, { width: 124 + Math.round(chipRoom) }]} accessibilityRole="radiogroup" accessibilityLabel="Colour">
          {MATERIALS.map((option, index) => (
            <Pressable
              key={option.name}
              accessibilityRole="radio"
              accessibilityLabel={option.name}
              aria-checked={option === colour}
              onPress={() => {
                haptic.step();
                setColour(option);
              }}
              style={styles.chipHit}>
              <View
                style={[
                  styles.chip,
                  {
                    backgroundColor: option.colour,
                    transform: [
                      { rotate: `${(index - 2) * 1.6}deg` },
                      { translateX: option === colour ? -10 : 0 },
                    ],
                  },
                ]}>
                <Lined style={styles.chipName} numberOfLines={1}>
                  {option.name}
                </Lined>
              </View>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.words} accessibilityRole="radiogroup" accessibilityLabel="Your word for done">
        {WORDS.map((option) => (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityLabel={option}
            aria-checked={option === word}
            onPress={() => {
              haptic.step();
              setWord(option);
            }}
            style={styles.word}>
            {option === word ? <Sketch mark="swipe" color={colors.highlighter} seed={option.length} style={styles.swipe} /> : null}
            <Text style={styles.wordText}>{option}</Text>
          </Pressable>
        ))}
      </View>
    </Leaf>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 4, marginTop: space.xl },
  tab: {
    flexShrink: 1,
    minHeight: minTouch,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderTopLeftRadius: 9,
    borderTopRightRadius: 9,
    backgroundColor: '#DDD6C4',
  },
  tabOn: { backgroundColor: '#EFEADB' },
  tabText: { fontFamily: font.inter.semibold, fontSize: 14, color: '#5B564A' },
  stage: {
    backgroundColor: '#EFEADB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageNote: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 22, color: colors.ink, marginTop: space.md },
  plates: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.xl, marginTop: space.lg },
  plate: { minHeight: minTouch },
  plateName: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 20, color: colors.ink, marginTop: space.md },
  plateTopic: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 19, color: colors.pencil },
  tickingLabel: { fontFamily: font.inter.semibold, fontSize: 15, color: colors.ink, marginTop: space.lg },
  ticking: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 24, color: colors.ink, marginTop: 2 },
  bench: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.lg, marginTop: space.xl },
  mat: {
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-7deg' }],
    boxShadow: '1px 2px 0px #C9B78F, 4px 10px 14px rgba(40,28,10,0.34)',
  },
  matRing: { position: 'absolute', left: 6, right: 6, top: 6, bottom: 6, borderWidth: 2, borderColor: '#F6E9C9' },
  matTitle: { fontFamily: font.barlow.bold, fontSize: 24, letterSpacing: 0.6, textTransform: 'uppercase', color: '#F6E9C9' },
  matWord: { fontFamily: font.caveat.bold, fontSize: 22, color: '#FFE9A8' },
  chips: { flexShrink: 1, width: 124 },
  chipHit: { minHeight: minTouch, justifyContent: 'center' },
  chip: {
    minHeight: 40,
    borderRadius: 3,
    justifyContent: 'center',
    paddingHorizontal: 10,
    boxShadow: '1px 2px 3px rgba(40,28,10,0.3)',
  },
  chipName: { fontFamily: font.inter.semibold, fontSize: 13, color: '#FFFFFF' },
  words: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.xl, marginLeft: -10 },
  word: { minHeight: minTouch, justifyContent: 'center', paddingHorizontal: 10 },
  swipe: { top: 9, bottom: 9 },
  wordText: { fontFamily: font.inter.medium, fontSize: 16, color: colors.ink },
});
