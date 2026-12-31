import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Sentiment } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import type { Activity, PersonCard } from '@/services/backend/types';
import { font } from '@/theme/fonts';

import { Avatar } from '../avatars/Avatar';
import { colors, minTouch } from '../tokens';
import { Tape } from './bits';
import { page, steady } from './look';
import { badgeName, Scrap, SCRAP } from './Scrap';
import type { Ticked } from './gather';
import { ago, firstName, pastTense, sentenceList } from './words';
import { Lined } from '../Lined';

const SMALL = 0.74;

const FELT: Record<Sentiment, string> = { loved: 'loved it', liked: 'liked it', meh: 'so-so' };

/** The sentence, in pieces: who, what they did, and what it was. */
export function sentenceFor(entry: Activity): { verb: string; what: string; after: string } {
  switch (entry.kind) {
    case 'ticked': {
      const felt = entry.sentiment;
      return { verb: pastTense(entry.list.wording.done), what: entry.item.title, after: felt ? ` ·\u00A0${FELT[felt].replace(' ', '\u00A0')}` : '' };
    }
    case 'completed': return { verb: 'finished', what: entry.list.title, after: ', every last one' };
    case 'published': return { verb: 'put up a list', what: entry.list.title, after: '' };
    case 'badge': return { verb: 'earned', what: badgeName(entry.badgeId), after: '' };
  }
}

/** One thing stuck in the scrapbook, with its caption. Sides alternate. */
export const FeedEntry = memo(function FeedEntry({ entry, more, small = false, onOpen, onPerson }: {
  entry: Activity;
  /** Others from the same sitting, told in the same breath. */
  more: readonly Ticked[];
  /** For a narrow page: smaller scraps, so the caption has room. */
  small?: boolean;
  onOpen: (entry: Activity, whole: boolean) => void;
  onPerson: (person: PersonCard) => void;
}) {
  const one = sentenceFor(entry);
  const { verb } = one;
  const many = more.length > 0 && entry.kind === 'ticked';
  const names = many ? [entry.item.title, ...more.map((other) => other.item.title)] : [];
  const what = many ? sentenceList(names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more`] : names) : one.what;
  const after = many ? '' : one.after;
  const name = firstName(entry.person.displayName);
  const when = ago(entry.at, new Date());
  const from = entry.kind === 'ticked' ? `${entry.list.title}, ${when}` : when.charAt(0).toUpperCase() + when.slice(1);
  const right = steady(entry.id) % 3 === 0;
  const across = SCRAP.width * (small ? SMALL : 1) - 17;
  return (
    <View style={[styles.entry, right && styles.right]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name} ${verb} ${what}${after}. ${from}`}
        accessibilityHint="Opens it"
        onPress={() => {
          haptic.tap();
          onOpen(entry, many);
        }}
        style={({ pressed }) => [styles.press, right && styles.right, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
        <View style={small ? styles.small : null}>
        <View style={[styles.scrap, small && styles.shrunk]}>
          {more.slice(0, 2).map((other, index) => (
            <View key={other.id} style={[styles.under, { transform: [{ translateX: index ? 7 : -5 }, { translateY: index ? 9 : 5 }, { rotate: `${index ? 5 : -5}deg` }] }]}>
              <Scrap entry={other} />
            </View>
          )).reverse()}
          <Scrap entry={entry} />
          {steady(entry.id) % 2 ? <Tape style={styles.tape} /> : null}
        </View>
        </View>
        <View style={styles.caption}>
          <Text style={styles.said}>
            <Text style={styles.name}>{name}</Text> {verb} <Text style={styles.what}>{what}</Text>
            {after}
          </Text>
          <Lined style={styles.from} numberOfLines={2}>{from}</Lined>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open ${name}’s page`}
        onPress={() => {
          haptic.tap();
          onPerson(entry.person);
        }}
        style={({ pressed }) => [styles.who, right ? { right: across } : { left: across }, { opacity: pressed ? 0.6 : 1 }]}>
        <Avatar id={entry.person.avatarId} size={36} ring style={styles.face} />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  entry: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11 },
  right: { flexDirection: 'row-reverse' },
  press: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 30 },
  scrap: { width: SCRAP.width, height: SCRAP.height, flexShrink: 0 },
  small: { width: SCRAP.width * SMALL, height: SCRAP.height * SMALL + 8, flexShrink: 0 },
  shrunk: { transform: [{ scale: SMALL }], transformOrigin: 'top left' },
  under: { ...StyleSheet.absoluteFill },
  tape: { position: 'absolute', top: -7, left: 34, transform: [{ rotate: '-7deg' }] },
  caption: { flex: 1, gap: 3 },
  said: { fontFamily: font.inter.regular, fontSize: 15.5, lineHeight: 21.5, color: colors.ink },
  name: { fontFamily: font.inter.semibold },
  what: { fontFamily: font.inter.semibold },
  from: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 18, color: page.pencil },
  who: { position: 'absolute', bottom: -4, width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  face: { boxShadow: `1px 2px 4px ${page.shadow}` },
});
