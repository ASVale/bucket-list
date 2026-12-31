import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { LinearTransition, FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  CHOOSER_NAME_MAX,
  MAX_CHOOSERS,
  countOf,
  pluralOf,
  standInName,
  tidyChoosers,
  type ItemView,
  type PickPool,
} from '@/core';
import { haptic } from '@/forms/shared/haptics';
import type { ListState } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { HAND_ROOM } from '../launcher/format';
import { useLayout } from '../layout';
import { InkButton } from '../sketch/buttons';
import { PencilField } from '../sketch/PencilField';
import { Sketch } from '../sketch/Sketch';
import { colors, minTouch, space } from '../tokens';
import { BackButton } from './BackBar';
import { GoldStar } from './GoldStar';
import { ItemObject } from './objects/ItemObject';
import { PENCIL, tintOf } from './tints';
import { capital, inSentence } from './words';
import { Lined } from '../Lined';
import { LiveView } from '../a11y/Live';

export interface Terms {
  names: string[];
  count: number | 'all';
  pool: PickPool;
  section: string | null;
}

/** What may be dealt under these terms. */
export const poolOf = (items: readonly ItemView[], pool: PickPool, section: string | null): ItemView[] =>
  items.filter((item) => (pool === 'both' || item.status === pool) && (section === null || item.group === section));

const COUNTS = [5, 8, 12] as const;
/** More sections than this and the page would be nothing but sections. */
const MOST_SECTIONS = 8;

/** Who is choosing, and what goes on the table. */
export function SetUp({ list, initial, onStart, onBack }: {
  list: ListState;
  initial: Terms;
  onStart: (terms: Terms) => void;
  onBack: () => void;
}) {
  const { collection, items, todo, done } = list;
  const { wording } = collection;
  const { size, width, height, gutter } = useLayout();
  const insets = useSafeAreaInsets();
  const [names, setNames] = useState(initial.names);
  const [pool, setPool] = useState(initial.pool);
  const [section, setSection] = useState(initial.section);
  const [wanted, setWanted] = useState(initial.count);

  const sections = useMemo(() => {
    const all = [...new Set(items.flatMap((item) => item.group ?? []))];
    return all.length >= 2 && all.length <= MOST_SECTIONS ? all : [];
  }, [items]);
  const candidates = poolOf(items, pool, section);
  const enough = candidates.length >= 2;
  const counts = COUNTS.filter((count) => count < candidates.length);
  const count = wanted !== 'all' && wanted < candidates.length ? wanted : 'all';
  const dealt = count === 'all' ? candidates.length : count;
  const alone = names.length === 1;
  const tidy = tidyChoosers(names);
  const wide = size === 'regular' && width > height;
  const column = size === 'regular' ? (wide ? 440 : 520) : Math.min(480, width - gutter * 2);

  const who = (
    <View style={{ width: column }}>
      <Text style={styles.head} accessibilityRole="header">
        Who is choosing?
      </Text>
      <Envelopes names={names} onNames={setNames} width={column} />
    </View>
  );

  const what = (
    <View style={{ width: column }}>
      <Text style={styles.head} accessibilityRole="header">
        What goes on the table?
      </Text>
      {todo.length > 0 && done.length > 0 ? (
        <Choices
          label={`Which ${pluralOf(wording.noun)}`}
          options={[
            { value: 'todo' as const, text: capital(wording.todo) },
            { value: 'done' as const, text: capital(wording.done) },
            { value: 'both' as const, text: 'Either' },
          ]}
          chosen={pool}
          onChoose={setPool}
        />
      ) : null}
      {sections.length > 0 ? (
        <Choices
          label="From which section"
          options={[{ value: null, text: 'Any section' }, ...sections.map((one) => ({ value: one, text: one }))]}
          chosen={section}
          onChoose={setSection}
        />
      ) : null}
      {enough ? (
        <Choices
          label="How many to deal"
          options={[
            ...counts.map((one) => ({ value: one as number | 'all', text: `${one}` })),
            { value: 'all' as number | 'all', text: `All ${candidates.length}` },
          ]}
          chosen={count}
          onChoose={setWanted}
        />
      ) : null}
      {enough ? (
        <Fan items={candidates} count={dealt} list={list} width={column} />
      ) : (
        <TooFew list={list} candidates={candidates} pool={pool} section={section} />
      )}
    </View>
  );

  const start = enough ? (
    <View style={{ width: column, gap: space.sm }}>
      {alone ? (
        <Text style={styles.alone}>
          On your own there is nobody to agree with, so this is the ordinary lucky dip.
        </Text>
      ) : null}
      <InkButton
        label={alone ? 'Pick one for me' : `${capital(inSentence(tidy[0]))} ${tidy[0] === 'You' ? 'go' : 'goes'} first`}
        accessibilityLabel={
          alone ? 'Pick one for me' : `Deal ${countOf(dealt, wording.noun)}. ${tidy[0]} first`
        }
        onPress={() => onStart({ names: tidy, count, pool, section })}
      />
    </View>
  ) : null;

  return (
    <View style={styles.fill}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.page,
          {
            paddingTop: insets.top + (size === 'regular' ? 30 : 4),
            paddingBottom: insets.bottom + (size === 'regular' ? 40 : 96),
          },
        ]}>
        <View style={[styles.top, { width: wide ? column * 2 + 64 : column }]}>
          <BackButton label="Back to the list" onPress={onBack} style={styles.back} />
          <Lined style={styles.list} numberOfLines={1}>
            {collection.title}
          </Lined>
        </View>
        <View style={{ width: wide ? column * 2 + 64 : column, marginBottom: size === 'regular' ? 30 : 18 }}>
          <Text style={[styles.title, size === 'regular' && styles.titleLarge]} accessibilityRole="header">
            Pick together
          </Text>
          <Text style={styles.lead}>
            Everyone answers in secret, then the envelopes are opened. You each get one gold star for the{' '}
            {wording.noun} you really want.
          </Text>
        </View>
        <View style={wide ? styles.two : styles.one}>
          {who}
          {wide ? (
            <View style={{ gap: 26 }}>
              {what}
              {start}
            </View>
          ) : (
            what
          )}
        </View>
        {size === 'regular' && !wide ? <View style={{ marginTop: 34 }}>{start}</View> : null}
      </ScrollView>
      {size !== 'regular' && start ? (
        <View style={[styles.foot, { paddingBottom: insets.bottom + 12 }]}>{start}</View>
      ) : null}
    </View>
  );
}

/** One addressed envelope for each person, their name written on the front. */
function Envelopes({ names, onNames, width }: { names: string[]; onNames: (names: string[]) => void; width: number }) {
  const reduced = useReducedMotion();
  // Stable keys, so that taking one away does not move what is typed on another.
  const [keys, setKeys] = useState(() => names.map((_, index) => index));
  const change = (at: number, name: string) => onNames(names.map((one, index) => (index === at ? name : one)));
  const full = names.length >= MAX_CHOOSERS;
  return (
    <View style={styles.envelopes}>
      {names.map((name, at) => {
        const tint = tintOf(at);
        return (
          <Animated.View
            key={keys[at]}
            entering={reduced ? undefined : FadeIn.duration(200)}
            exiting={reduced ? undefined : FadeOut.duration(140)}
            layout={reduced ? undefined : LinearTransition.duration(220)}>
            <View
              style={[
                styles.envelope,
                { width: width - 6, backgroundColor: tint.envelope, transform: [{ rotate: `${[-0.7, 0.8, -0.4, 0.6][at]}deg` }] },
              ]}>
              <View style={[styles.airmail, { backgroundColor: tint.lining }]} />
              <View style={styles.address}>
                <PencilField
                  value={name}
                  onChangeText={(text) => change(at, text)}
                  placeholder={standInName(at)}
                  placeholderTextColor="#7A7466"
                  accessibilityLabel={`Name of person ${at + 1}`}
                  maxLength={CHOOSER_NAME_MAX}
                  maxFontSizeMultiplier={PLAIN}
                  autoCapitalize="words"
                  autoCorrect={false}
                  returnKeyType="done"
                  selectTextOnFocus
                  style={styles.name}
                />
                <View style={styles.line} />
              </View>
              {names.length > 1 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Take away ${name || standInName(at)}'s envelope`}
                  onPress={() => {
                    haptic.tap();
                    onNames(names.filter((_, index) => index !== at));
                    setKeys(keys.filter((_, index) => index !== at));
                  }}
                  style={({ pressed }) => [styles.remove, { opacity: pressed ? 0.4 : 1 }]}>
                  <Svg width={16} height={16}>
                    <Path d="M2 3Q8 7 14 14M14 2Q8 8 2 14" stroke={PENCIL} strokeWidth={1.8} strokeLinecap="round" />
                  </Svg>
                </Pressable>
              ) : null}
              <Stamp colour={tint.leather} />
            </View>
          </Animated.View>
        );
      })}
      {full ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add another person"
          onPress={() => {
            haptic.tap();
            onNames([...names, '']);
            setKeys([...keys, Math.max(...keys) + 1]);
          }}
          style={({ pressed }) => [styles.another, { width: width - 6, opacity: pressed ? 0.55 : 1 }]}>
          <Sketch mark="box" dashed color={PENCIL} seed={names.length} strokeWidth={1.3} />
          <Text style={styles.anotherText}>Another envelope</Text>
        </Pressable>
      )}
    </View>
  );
}

/** A perforated stamp with a bucket on it, cancelled by the postmark. */
function Stamp({ colour }: { colour: string }) {
  let edge = 'M3 3';
  for (let i = 0; i < 6; i++) edge += 'a2.5 2.5 0 0 0 5 0h1';
  edge += 'V3';
  for (let i = 0; i < 7; i++) edge += 'a2.5 2.5 0 0 0 0 5v1';
  for (let i = 0; i < 6; i++) edge += 'h-1a2.5 2.5 0 0 0 -5 0';
  for (let i = 0; i < 7; i++) edge += 'v-1a2.5 2.5 0 0 0 0 -5';
  return (
    <Svg width={62} height={52} viewBox="-22 0 66 52" style={styles.stamp}>
      <Path d={`${edge}Z`} fill="#FFFFFF" />
      <Path d="M7 7H35V41H7Z" fill={colour} />
      <Path d="M14 20H28L26 34H16ZM14 20Q21 9 28 20" fill="none" stroke="#FFFFFF" strokeWidth={1.8} strokeLinejoin="round" />
      <Path d="M-20 16q4 -4 8 0t8 0t8 0t8 0M-20 22q4 -4 8 0t8 0t8 0t8 0M-20 28q4 -4 8 0t8 0t8 0t8 0" fill="none" stroke="#1B1B1B" strokeWidth={1.2} opacity={0.4} />
    </Svg>
  );
}

/** A row of words, the chosen one gone over with highlighter. */
function Choices<T extends string | number | null>({ label, options, chosen, onChoose }: {
  label: string;
  options: { value: T; text: string }[];
  chosen: T;
  onChoose: (value: T) => void;
}) {
  return (
    <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map(({ value, text }, index) => {
        const on = value === chosen;
        return (
          <Pressable
            key={String(value)}
            accessibilityRole="radio"
            accessibilityLabel={text}
            aria-checked={on}
            onPress={() => {
              haptic.step();
              onChoose(value);
            }}
            style={({ pressed }) => [styles.choice, { opacity: pressed ? 0.6 : 1 }]}>
            {on ? <Sketch mark="swipe" color={colors.highlighter} seed={index + 2} style={styles.swipe} /> : null}
            <Text style={[styles.choiceText, on && styles.choiceOn]} maxFontSizeMultiplier={PLAIN}>
              {text}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const FAN_MOST = 9;

/** What is about to be dealt, held like a hand of cards. */
function Fan({ items, count, list, width }: { items: ItemView[]; count: number; list: ListState; width: number }) {
  const shown = items.slice(0, Math.min(count, FAN_MOST));
  const reduced = useReducedMotion();
  const room = { width: 124, height: 124 };
  const step = Math.min(38, (width - room.width - 40) / Math.max(1, shown.length - 1));
  const middle = (shown.length - 1) / 2;
  return (
    <View style={styles.fan} accessible accessibilityLabel={`${countOf(count, list.collection.wording.noun)} to choose from`}>
      {shown.map((item, index) => {
        const from = index - middle;
        return (
          <Animated.View
            key={index}
            layout={reduced ? undefined : LinearTransition.duration(220)}
            style={[
              styles.fanned,
              { left: width / 2 - room.width / 2 + from * step, top: 16 + from * from * 1.5 },
            ]}>
            <View style={{ transform: [{ rotate: `${from * 4.5}deg` }] }}>
              <ItemObject collection={list.collection} item={item} room={room} />
            </View>
          </Animated.View>
        );
      })}
      <View style={[styles.fanStar, { left: width / 2 + middle * step + room.width / 2 - 12 }]}>
        <GoldStar size={30} />
      </View>
    </View>
  );
}

/** Nothing to vote on: say why, and what can be done about it. */
function TooFew({ list, candidates, pool, section }: {
  list: ListState;
  candidates: ItemView[];
  pool: PickPool;
  section: string | null;
}) {
  const { collection, items, done } = list;
  const { wording } = collection;
  const [only] = candidates;
  const where = section ? ` in ${section}` : '';
  const title =
    items.length === 0
      ? `There is nothing on ${collection.title} yet`
      : only
        ? `Only one ${wording.noun}${where}`
        : pool === 'todo' && done.length === items.length
          ? `Every ${wording.noun} is ${wording.done}`
          : `No ${pluralOf(wording.noun)}${where}`;
  const text =
    items.length === 0
      ? `Put a few ${pluralOf(wording.noun)} on it and come back with company.`
      : only
        ? `${only.title}. It takes two to need a vote, so that settles it.`
        : pool === 'todo' && done.length >= 2
          ? `Choose “${capital(wording.done)}” above to pick one to have again.`
          : 'Choose something else above, or add a few more to the list.';
  return (
    <LiveView says={`${title} ${text}`} style={styles.slip}>
      {only ? (
        <View style={styles.only}>
          <ItemObject collection={collection} item={only} room={{ width: 168, height: 168 }} />
        </View>
      ) : null}
      <Text style={styles.slipTitle}>{title}</Text>
      <Text style={styles.slipText}>{text}</Text>
    </LiveView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { alignItems: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', height: 44 },
  back: { marginLeft: -10 },
  list: { flex: 1, fontFamily: font.mono.medium, fontSize: 13, color: PENCIL },
  title: { fontFamily: font.inter.bold, fontSize: 34, lineHeight: 41, letterSpacing: -1.3, color: colors.ink },
  titleLarge: { fontSize: 46, lineHeight: 54, letterSpacing: -2 },
  lead: { maxWidth: 520, fontFamily: font.inter.medium, fontSize: 15, lineHeight: 22, color: '#3D3A33', marginTop: 4 },
  one: { gap: 22, alignItems: 'center' },
  two: { flexDirection: 'row', gap: 64, alignItems: 'flex-start' },
  head: { fontFamily: font.inter.bold, fontSize: 18, lineHeight: 24, letterSpacing: -0.4, color: colors.ink, marginBottom: 10 },
  envelopes: { gap: 11 },
  envelope: {
    height: 78,
    marginLeft: 3,
    borderRadius: 3,
    flexDirection: 'row',
    alignItems: 'center',
    boxShadow: '2px 6px 11px rgba(50,38,16,0.26)',
  },
  airmail: { width: 7, alignSelf: 'stretch', borderTopLeftRadius: 3, borderBottomLeftRadius: 3, opacity: 0.75 },
  address: { flex: 1, paddingLeft: 16, paddingRight: 4 },
  name: {
    height: 48,
    padding: 0,
    paddingHorizontal: HAND_ROOM,
    marginLeft: -HAND_ROOM,
    fontFamily: font.caveat.bold,
    fontSize: 31,
    color: colors.ink,
  },
  line: { height: 1, backgroundColor: '#1B1B1B', opacity: 0.28, marginTop: -5 },
  remove: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  stamp: { marginRight: 10, alignSelf: 'flex-start', marginTop: 9 },
  another: { minHeight: 50, marginLeft: 3, alignItems: 'center', justifyContent: 'center' },
  anotherText: { fontFamily: font.inter.semibold, fontSize: 15, color: colors.ink },
  choices: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -10, marginBottom: 2 },
  choice: { minHeight: minTouch, minWidth: minTouch, paddingHorizontal: 11, justifyContent: 'center', alignItems: 'center' },
  swipe: { top: 8, bottom: 8, left: 2, right: 2 },
  choiceText: { fontFamily: font.inter.medium, fontSize: 16, color: '#3D3A33' },
  choiceOn: { fontFamily: font.inter.bold, color: colors.ink },
  fan: { height: 158, marginTop: 6 },
  fanned: { position: 'absolute' },
  fanStar: { position: 'absolute', bottom: 8, transform: [{ rotate: '14deg' }] },
  alone: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: '#3D3A33' },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingTop: 10 },
  slip: {
    backgroundColor: colors.card,
    padding: space.lg,
    borderRadius: 2,
    marginTop: 8,
    gap: 4,
    boxShadow: '2px 6px 12px rgba(50,38,16,0.22)',
    transform: [{ rotate: '-0.5deg' }],
  },
  only: { alignItems: 'center', paddingVertical: 12 },
  slipTitle: { fontFamily: font.inter.bold, fontSize: 17, lineHeight: 23, color: colors.ink },
  slipText: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 21, color: '#57524A' },
});

