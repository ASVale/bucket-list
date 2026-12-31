import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path, SvgXml } from 'react-native-svg';

import type { ItemView } from '@/core';
import { dayMonthYear, score } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { LiveView } from '@/ui/a11y/Live';
import { PAINTED } from '@/ui/a11y/textScale';
import { opens } from '@/ui/a11y/useModal';
import { Print } from '@/ui/pictures/Print';

import type { ListFormActions } from '../contract';
import type { Mark } from './cuisine';
import { appleLink, googleLink, isMapLink } from './links';
import { serialOf, whyNotWords, type Placed, type WhyNot } from './model';
import { ink } from './palette';
import { Circled, DoubleRule, InkButton, Label, Plate, TornEdge } from './parts';
import { forkSvg, knifeSvg } from './pinArt';
import { price, timesWord, type Words } from './wording';

/**
 * A place's own card: a sheet from the waiter's pad, with its red number, the
 * place setting it is on the map, and everything written about it in biro.
 *
 * The tick is the setting itself. Still to try, the fork lies left of the plate
 * and the knife right; press the button and they are laid together on the plate,
 * which is how you say you have finished. Only then is the list told.
 */
interface Props {
  item: ItemView;
  placed: Placed;
  why: WhyNot | null;
  mark: Mark | undefined;
  isNext: boolean;
  words: Words;
  actions: Pick<ListFormActions, 'tick' | 'untick' | 'makeNext' | 'openItem'>;
  /** Tags and positions can be changed (the host gave `places`, and the thing is the person's to change). */
  canEdit: boolean;
  onEditTags(): void;
  onPutOnMap(): void;
  onClose(): void;
  /** The bell chose this one: say so, and offer to ring again. */
  bell?: { said: string; again: string; onAgain(): void };
  width: number;
  /** On a phone the card is this tall exactly, so that the map knows how much of itself is covered. */
  height: number;
  bottomInset: number;
}

const FORK = forkSvg();
const KNIFE = knifeSvg();
const PLATE = 92;

export default function Check({ item, placed, why, mark, isNext, words, actions, canEdit, onEditTags, onPutOnMap, onClose, bell, width, height, bottomInset }: Props) {
  const done = item.status === 'done';
  const reduced = useReducedMotion();
  /** 0: laid either side of the plate. 1: together on it. */
  const laid = useSharedValue(done ? 1 : 0);
  /** The place whose cutlery is on its way to the plate: the list has not been told yet. */
  const [moving, setMoving] = useState<string | null>(null);
  const busy = moving === item.id && !done;
  const shown = useRef(item.id);

  useEffect(() => {
    // Another place, or the list has caught up with the tick: show it as it is, at once.
    if (shown.current !== item.id || !busy) laid.set(done ? 1 : 0);
    shown.current = item.id;
  }, [item.id, done, busy, laid]);

  const forkStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -62 + laid.value * 83 }, { translateY: laid.value * 5 }, { rotate: `${laid.value * -9}deg` }],
  }));
  const knifeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: 62 - laid.value * 28 }, { translateY: laid.value * 5 }, { rotate: `${laid.value * -9}deg` }],
  }));

  const tick = () => {
    if (busy) return;
    setMoving(item.id);
    haptic.tap();
    const told = () => actions.tick(item.id);
    if (reduced) {
      laid.set(withTiming(1, { duration: 160 }));
      setTimeout(told, 200);
      return;
    }
    // Picked up, brought over, set down: the knife a moment after the fork.
    laid.set(withDelay(60, withSpring(1, { damping: 15, stiffness: 170 })));
    setTimeout(() => haptic.thud(), 330);
    setTimeout(told, 620);
  };
  const untick = () => {
    haptic.warned();
    laid.set(reduced ? 0 : withTiming(0, { duration: 260, easing: Easing.out(Easing.cubic) }));
    actions.untick(item.id);
  };

  const open = (url: string) => {
    if (!isMapLink(url)) return;
    haptic.tap();
    Linking.openURL(url).catch(() => {});
  };
  const link = useMemo(() => ({ title: item.title, area: item.subtitle, where: placed.where }), [item.title, item.subtitle, placed.where]);

  const larger = useWindowDimensions().fontScale > 1;
  const cost = price(item.facts?.price);
  const about = [item.group, item.subtitle].filter(Boolean).join(' · ');
  const tags = item.tags ?? [];
  const visits = item.visits ?? [];
  const state = done ? [words.done, dayMonthYear(item.doneAt)].filter(Boolean).join(' ') : isNext ? words.isNext.toLowerCase() : words.todo;

  return (
    <View style={[styles.check, { width, height }]}>
      <TornEdge width={width} />
      <View style={styles.head}>
        <View style={styles.titles}>
          <Text maxFontSizeMultiplier={PAINTED} accessibilityRole="header" numberOfLines={larger ? 4 : 2} style={styles.title}>
            {item.title}
          </Text>
          {about ? <Text maxFontSizeMultiplier={PAINTED} style={styles.about}>{about}</Text> : null}
        </View>
        <View style={styles.right}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.serial}>{serialOf(item.id)}</Text>
          {cost ? <Text maxFontSizeMultiplier={PAINTED} style={styles.price}>{cost}</Text> : null}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Put the card away" onPress={onClose} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
          <Svg width={18} height={18} viewBox="0 0 18 18">
            <Path d="M2.5 3c4 3.6 8.6 8 12.8 12.4M15.6 2.6c-4.2 4-8.6 8.2-13 12.6" stroke={ink.sepia} strokeWidth={1.9} strokeLinecap="round" fill="none" />
          </Svg>
        </Pressable>
      </View>
      <DoubleRule style={styles.rule} />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: 18 + bottomInset }]} showsVerticalScrollIndicator={false}>
        {bell ? (
          <LiveView says={`${bell.said} ${item.title}`} style={styles.bell}>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.bellSaid}>{bell.said}</Text>
            <InkButton kind="quiet" label={bell.again} onPress={bell.onAgain} />
          </LiveView>
        ) : null}
        <View style={styles.setting}>
          <View style={styles.cloth} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.plateShadow} />
            <View>
              <Plate mark={mark} size={PLATE} />
            </View>
            <Animated.View pointerEvents="none" style={[styles.cutlery, forkStyle]}>
              <SvgXml xml={FORK} width={21} height={84} />
            </Animated.View>
            <Animated.View pointerEvents="none" style={[styles.cutlery, knifeStyle]}>
              <SvgXml xml={KNIFE} width={21} height={84} />
            </Animated.View>
          </View>
          <View style={styles.beside}>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.state}>{state}</Text>
            {item.score !== undefined ? (
              <View style={styles.scoreRow}>
                <Circled text={score(item.score)} size={34} />
                <Text maxFontSizeMultiplier={PAINTED} style={styles.outOf}>out of ten</Text>
              </View>
            ) : null}
            {visits.length > 0 ? <Text maxFontSizeMultiplier={PAINTED} style={styles.hand}>{timesWord(visits.length)}</Text> : null}
          </View>
        </View>

        {item.note ? <Text maxFontSizeMultiplier={PAINTED} style={styles.note}>{`“${item.note}”`}</Text> : null}
        {visits.map((visit) => (
          <Text maxFontSizeMultiplier={PAINTED} key={visit.at} style={styles.visit}>
            {[dayMonthYear(visit.at), visit.note].filter(Boolean).join(': ')}
          </Text>
        ))}
        {item.picture ? (
          <View style={styles.print}>
            <Print picture={item.picture} size={104} tilt={-3} label={`A picture of ${item.title}`} />
          </View>
        ) : null}

        <View style={styles.tagsHead}>
          <Label>Tags</Label>
          {canEdit ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Change the tags on ${item.title}`}
              onPress={(event) => {
                opens(event);
                haptic.tap();
                onEditTags();
              }}
              style={({ pressed }) => [styles.editTags, pressed && styles.pressed]}>
              <Text maxFontSizeMultiplier={PAINTED} style={styles.editTagsText}>{tags.length ? 'CHANGE' : 'ADD ONE'}</Text>
            </Pressable>
          ) : null}
        </View>
        {tags.length > 0 ? (
          <View style={styles.tags}>
            {tags.map((tag) => (
              <Circled key={tag} text={tag} size={22} />
            ))}
          </View>
        ) : (
          <Text maxFontSizeMultiplier={PAINTED} style={styles.noTags}>None yet. A tag is anything you would look for: “date night”, “takes a crowd”.</Text>
        )}

        {why ? (
          <View style={styles.whyBox}>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.why}>{`${whyNotWords(why)}.`}</Text>
            {why === 'nowhere' && canEdit ? <InkButton label="Put it on the map" onPress={onPutOnMap} style={styles.whyButton} /> : null}
          </View>
        ) : null}

        <View style={styles.buttons}>
          {done ? (
            <InkButton kind="rule" label={words.untick} onPress={untick} style={styles.wideButton} />
          ) : (
            <InkButton kind="block" label={words.tick} disabled={busy} onPress={tick} style={styles.wideButton} hint="Lays the knife and fork together on the plate" />
          )}
          {!done && !isNext ? <InkButton kind="rule" label={words.makeNext} onPress={() => actions.makeNext(item.id)} style={styles.wideButton} /> : null}
          <InkButton
            kind="quiet"
            label={done ? 'Score, note, picture, another visit' : 'Date, note and everything else'}
            spoken={`Open the page for ${item.title}`}
            onPress={() => actions.openItem(item.id)}
          />
        </View>

        <Label>Find it on a street map</Label>
        <View style={styles.maps}>
          <InkButton label="Open in Google Maps" onPress={() => open(googleLink(link))} style={styles.wideButton} />
          <InkButton label="Open in Apple Maps" onPress={() => open(appleLink(link))} style={styles.wideButton} />
        </View>
        <Text maxFontSizeMultiplier={PAINTED} style={styles.small}>
          {placed.where?.by === 'google'
            ? 'Pressing one sends that map the name you gave this place, and Google’s own number for it. Nothing else.'
            : 'Pressing one sends that map the name and area of this place (Apple’s is also sent where its pin is). Nothing else.'}
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  check: { backgroundColor: ink.card, boxShadow: '0px -3px 16px rgba(0,0,0,0.4)' },
  head: { flexDirection: 'row', alignItems: 'flex-start', paddingLeft: 18, paddingTop: 12 },
  titles: { flex: 1, paddingRight: 8 },
  title: { fontFamily: font.dmSerif.regular, fontSize: 25, lineHeight: 29, color: ink.sepia },
  about: { fontFamily: font.cormorant.semiboldItalic, fontVariant: ['lining-nums'], fontSize: 18, lineHeight: 22, color: ink.sepiaSoft, marginTop: 1 },
  right: { alignItems: 'flex-end', paddingTop: 3 },
  serial: { fontFamily: font.sofia.bold, fontSize: 15, lineHeight: 18, letterSpacing: 1.2, color: ink.serial },
  price: { fontFamily: font.cormorant.bold, fontVariant: ['lining-nums'], fontSize: 21, lineHeight: 25, color: ink.sepia },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginTop: -4 },
  rule: { marginHorizontal: 18, marginTop: 8 },
  body: { paddingHorizontal: 18, paddingTop: 12, gap: 10 },
  pressed: { opacity: 0.55 },

  bell: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: -6 },
  bellSaid: { flex: 1, fontFamily: font.reenie.regular, fontSize: 28, lineHeight: 30, color: ink.biro, paddingRight: 5 },
  setting: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  /** A square of the paper mat for the setting to lie on. */
  cloth: {
    width: 176,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ink.mat,
    borderWidth: 1,
    borderColor: ink.matDeep,
    overflow: 'hidden',
  },
  plateShadow: { position: 'absolute', width: PLATE - 4, height: PLATE - 4, borderRadius: PLATE / 2, backgroundColor: 'rgba(46,34,27,0.22)', transform: [{ translateX: 3 }, { translateY: 5 }] },
  cutlery: { position: 'absolute' },
  beside: { flex: 1, gap: 2 },
  state: { fontFamily: font.reenie.regular, fontSize: 27, lineHeight: 28, color: ink.biro, paddingRight: 5 },
  scoreRow: { flexDirection: 'row', alignItems: 'center' },
  outOf: { fontFamily: font.reenie.regular, fontSize: 21, lineHeight: 22, color: ink.biroPale, paddingRight: 5 },
  hand: { fontFamily: font.reenie.regular, fontSize: 22, lineHeight: 23, color: ink.biro, paddingRight: 5 },
  note: { fontFamily: font.reenie.regular, fontSize: 25, lineHeight: 27, color: ink.biro, paddingRight: 5 },
  visit: { fontFamily: font.reenie.regular, fontSize: 21, lineHeight: 23, color: ink.biroPale, paddingRight: 5 },
  print: { alignItems: 'flex-start', paddingVertical: 6, paddingLeft: 6 },

  tagsHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, minHeight: 30 },
  editTags: { minHeight: 44, minWidth: 64, marginVertical: -8, alignItems: 'flex-end', justifyContent: 'center' },
  editTagsText: { fontFamily: font.sofia.bold, fontSize: 13, letterSpacing: 1.8, color: ink.sepia, borderBottomWidth: 1.5, borderColor: ink.sepia },
  tags: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 4, rowGap: 2, marginTop: -6 },
  noTags: { fontFamily: font.cormorant.semiboldItalic, fontVariant: ['lining-nums'], fontSize: 16.5, lineHeight: 21, color: ink.sepiaSoft, marginTop: -6 },
  whyBox: { borderLeftWidth: 3, borderColor: ink.tomato, paddingLeft: 10, gap: 8, paddingVertical: 2 },
  why: { fontFamily: font.sofia.medium, fontSize: 15, lineHeight: 20, color: ink.sepia },
  whyButton: { alignSelf: 'flex-start' },

  buttons: { gap: 10, marginTop: 6, marginBottom: 6 },
  wideButton: { alignSelf: 'stretch' },
  maps: { gap: 10 },
  small: { fontFamily: font.sofia.medium, fontSize: 13, lineHeight: 18, color: ink.sepiaSoft },
});
