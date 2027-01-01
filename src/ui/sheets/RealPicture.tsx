/**
 * The real poster, cover, badge or photograph of a thing, mounted on its card
 * with its credit. A film, series or book written by hand is looked up here,
 * once, the first time its card is opened.
 */
import { useEffect } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import type { ItemView } from '@/core';
import { topicOf } from '@/core/rewards/topics';
import { RealArt, useHasArt } from '@/forms/shared/RealArt';
import { artworkFor, lookupTopicOf, matchOne, useLookupSetting } from '@/services/lookup';
import { canEditItem, useStore } from '@/state/store';
import type { ListState } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';
import { EDGE, INDENT } from '@/ui/sheets/Sheet';
import { TextButton } from '@/ui/sketch/buttons';
import { colors, minTouch, space } from '@/ui/tokens';

/** Those asked about since the app was opened, found or not. */
const asked = new Set<string>();

function useLookedUpOnce({ collection }: ListState, item: ItemView) {
  // Watched, so that the saved choice is waited for.
  useLookupSetting((s) => s.on && s.hydrated);
  const topic = lookupTopicOf(collection);
  const wanted = Boolean(topic) && item.facts?.art === undefined && !artworkFor(collection, item) && canEditItem(collection.id, item.id);
  const { id, title, subtitle } = item;
  const year = item.facts?.year;
  useEffect(() => {
    const key = `${collection.id}/${id}/${title}`;
    if (!topic || !wanted || asked.has(key)) return;
    asked.add(key);
    void matchOne(topic, title, { year: typeof year === 'number' ? year : undefined, by: subtitle }).then((found) => {
      // Nobody asked for anything to be written, least of all on a group's list: the picture only.
      const art = found?.facts.art;
      if (art !== undefined) useStore.getState().fillIn(collection.id, id, { facts: { art } }, false, title);
    });
  }, [topic, wanted, collection.id, id, title, subtitle, year]);
}

/** The box for each kind of picture: its size, and whether all of it must show. */
const BOXES = {
  film: { width: 168, height: 252, fit: 'cover' },
  series: { width: 168, height: 238, fit: 'cover' },
  book: { width: 160, height: 244, fit: 'contain' },
  ground: { width: 148, height: 148, fit: 'contain' },
  pub: { width: 264, height: 176, fit: 'cover' },
} as const;

/**
 * `forGroup`: on a group's list's card, which has no margin line and no picture of
 * the person's own at its head, and where taking it off is for every member.
 */
export function RealPicture({ list, item, forGroup }: { list: ListState; item: ItemView; forGroup?: boolean }) {
  const { collection } = list;
  useLookedUpOnce(list, item);
  const has = useHasArt(collection, item);
  const topic = topicOf(collection);
  const art = has ? artworkFor(collection, item) : undefined;
  if (!art) return null;
  const box = BOXES[topic as keyof typeof BOXES] ?? BOXES.film;
  // Beside the person's own picture it is the smaller of the two.
  const size = item.picture && !forGroup ? 0.6 : 1;
  const saved = item.facts?.art;
  return (
    <View style={[styles.entry, forGroup && styles.centred]}>
      {/* Some crests are white: they need a darker card behind them. */}
      <View style={[styles.mount, topic === 'ground' && styles.crest]}>
        <RealArt
          collection={collection}
          item={item}
          width={Math.round(box.width * size)}
          height={Math.round(box.height * size)}
          fit={box.fit}
          fallback={<Text maxFontSizeMultiplier={PLAIN} style={styles.waiting}>The picture is not to hand</Text>}
        />
      </View>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${art.credit} See the source`}
        onPress={() => void Linking.openURL(art.sourceUrl).catch(() => {})}
        style={styles.credit}>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.said}>
          {`${art.credit} `}
          <Text style={styles.link}>See the source</Text>
        </Text>
      </Pressable>
      {typeof saved === 'string' && canEditItem(collection.id, item.id) ? (
        <TextButton
          label={forGroup ? 'Wrong picture? Take it off for everyone in the group' : 'Wrong picture? Take it off'}
          onPress={() => void useStore.getState().fillIn(collection.id, item.id, { facts: { art: saved } }, true)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  entry: { alignItems: 'center', paddingLeft: INDENT, paddingRight: EDGE, marginTop: space.md, marginBottom: space.md },
  centred: { paddingLeft: 0, paddingRight: 0 },
  // A print laid on the card, a little askew.
  mount: {
    padding: 7, backgroundColor: '#FFFDF8', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.faint,
    transform: [{ rotate: '-1.2deg' }], boxShadow: '0px 3px 8px rgba(38, 30, 20, 0.22)',
  },
  crest: { backgroundColor: '#CFC8B8' },
  waiting: { fontFamily: font.inter.regular, fontSize: 12, lineHeight: 16, textAlign: 'center', color: colors.pencil },
  credit: { minHeight: minTouch, justifyContent: 'center', marginTop: space.sm, maxWidth: 300 },
  said: { fontFamily: font.inter.regular, fontSize: 12, lineHeight: 16, textAlign: 'center', color: colors.pencil },
  link: { textDecorationLine: 'underline', color: colors.ink },
});
