import { memo, useMemo, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import type { ItemView, Wording } from '@/core';
import { upperFirst } from '@/core/schedule/words';
import type { Fate, Library } from '@/core/letterboxd';
import { PencilTick } from '@/forms/plain/PencilTick';
import { dayMonthYear, score as formatScore } from '@/forms/shared/dates';
import { font } from '@/theme/fonts';
import { grown, PAINTED, PLAIN } from '@/ui/a11y/textScale';

import { number, things } from '../import/words';
import { Scrap, scrapText } from '../listsettings/scraps';
import { Chip } from '../sheets/Chip';
import { TextButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { colors, space } from '../tokens';
import { changesText, libraryNotes, starsSpoken, starsText, type Sorted } from './words';
import { Lined } from '../Lined';
import { LiveView } from '../a11y/Live';

const FIRST = 12;
const MORE = 40;
type Pile = keyof Sorted;

/** Every film and what will become of it: new, brought up to date, or there already. */
export function FilmsCheck({ library, fates, sorted, views, wording }: {
  library: Library;
  fates: readonly Fate[];
  sorted: Sorted;
  /** Each thing as the list will show it. */
  views: ReadonlyMap<string, ItemView>;
  wording: Wording;
}) {
  const [chosen, setChosen] = useState<Pile | null>(null);
  const [shown, setShown] = useState(FIRST);
  const { fresh, changed, same } = sorted;
  const pile: Pile = chosen ?? (fresh.length > 0 ? 'fresh' : changed.length > 0 ? 'changed' : 'same');
  const lines = sorted[pile];
  const notes = useMemo(() => libraryNotes(library, fates), [library, fates]);
  const seen = fresh.filter(({ film }) => film.seen).length;
  const rated = fresh.filter(({ film }) => film.stars).length;
  const reviewed = fresh.filter(({ film }) => film.review).length;
  const again = fates.filter(({ film }) => film.days.length > 1).length;
  const turnTo = (next: Pile) => {
    setChosen(next);
    setShown(FIRST);
  };

  return (
    <View>
      <LiveView arrives={false} style={styles.tally}>
        <Text style={styles.big}>
          {fresh.length > 0 ? `${things(fresh.length, 'film')} to come in` : changed.length > 0 ? `${things(changed.length, 'film')} to bring up to date` : 'It is all there already'}
        </Text>
        <Text style={scrapText.body}>
          {fresh.length > 0
            ? [
                seen > 0 && `${number(seen)} ${wording.done}`, fresh.length > seen && `${number(fresh.length - seen)} ${wording.todo}`,
                rated > 0 && `${number(rated)} rated`, reviewed > 0 && `${number(reviewed)} reviewed`,
              ].filter(Boolean).join(' · ')
            : changed.length > 0 ? 'Nothing is added twice, and nothing is un-ticked.' : 'Every film in the file is on the list, and nothing about them has changed.'}
        </Text>
        {again > 0 ? <Text style={scrapText.quiet}>{things(again, 'film')} {again === 1 ? 'was' : 'were'} watched more than once. The latest day is the one that shows.</Text> : null}
      </LiveView>

      <View style={styles.piles} accessibilityRole="tablist" accessibilityLabel="Which films to look at">
        {([['fresh', 'New', fresh], ['changed', 'Brought up to date', changed], ['same', 'There already', same]] as const).map(([id, label, of]) =>
          of.length > 0 ? <Chip key={id} label={`${label} ${number(of.length)}`} on={pile === id} onPress={() => turnTo(id)} /> : null,
        )}
      </View>

      {lines.slice(0, shown).map((fate, at) => (
        <FilmLine key={fate.itemId} fate={fate} item={views.get(fate.itemId)} wording={wording} seed={at} />
      ))}
      {lines.length > shown ? (
        <TextButton
          label={lines.length - shown > MORE ? `Show ${MORE} more of ${number(lines.length - shown)}` : `Show the other ${lines.length - shown}`}
          onPress={() => setShown(shown + MORE)}
        />
      ) : null}

      {rated > 0 || changed.some(({ changes }) => changes.includes('rating')) ? (
        <Text style={[scrapText.quiet, styles.aside]}>
          Letterboxd gives stars. A score here is a place in your order, best at the top, and not a number kept. So the films with four stars share out the scores round 8, and they shift as you rate more.
        </Text>
      ) : null}
      {notes.length > 0 ? (
        <Scrap title="Worth knowing" colour="#FFF6D2" tilt={-0.4} style={styles.slip}>
          {notes.map((note) => (
            <View key={note} style={styles.note}>
              <View style={styles.dot} />
              <Text style={[scrapText.body, styles.fill]}>{note}</Text>
            </View>
          ))}
        </Scrap>
      ) : null}
      <Text style={[scrapText.quiet, styles.aside]}>Likes, comments and the lists you made there stay behind.</Text>
    </View>
  );
}

const FilmLine = memo(function FilmLine({ fate, item, wording, seed }: {
  fate: Fate;
  item: ItemView | undefined;
  wording: Wording;
  seed: number;
}) {
  const { film, outcome, changes } = fate;
  const done = item?.status === 'done';
  const when = done ? dayMonthYear(item.doneAt) : '';
  const times = film.days.length;
  const small = [
    film.year,
    done ? (when ? `${upperFirst(wording.done)} ${when}` : `${upperFirst(wording.done)}, no date`) : upperFirst(wording.todo),
    times > 1 ? `${times} times` : null,
    item?.tags?.join(', '),
  ].filter(Boolean).join(' · ');
  const title = item?.title ?? film.title;
  const shows = outcome === 'same' ? undefined : item?.note;
  const big = grown(useWindowDimensions().fontScale, PLAIN);
  // Much bigger words put the score on a line of its own, so the name is not broken in two.
  const under = big > PAINTED;
  return (
    <View
      accessible
      accessibilityLabel={[
        title, small, outcome === 'changed' ? changesText(changes) : '',
        film.stars ? `${starsSpoken(film.stars)} there${item?.score === undefined ? '' : `, ${formatScore(item.score)} here`}` : '', shows,
      ].filter(Boolean).join('. ')}
      style={[styles.line, under && { flexWrap: 'wrap' }]}>
      <PencilTick seed={seed} ticked={done} />
      <View style={[styles.fill, under && { flexBasis: '70%' }]}>
        <Lined style={styles.title} numberOfLines={2}>{title}</Lined>
        <Lined style={styles.small} numberOfLines={2}>{small}</Lined>
        {outcome === 'changed' ? (
          <View style={styles.did}>
            <Sketch mark="swipe" color={colors.highlighter} seed={seed + 3} />
            <Text style={styles.didText}>{changesText(changes)}</Text>
          </View>
        ) : null}
        {shows ? <Lined style={styles.review} numberOfLines={2}>{shows.replace(/\n+/g, ' ')}</Lined> : null}
      </View>
      {item?.score === undefined && !film.stars ? null : (
        <View style={[styles.score, { width: 78 * big }, under && styles.scoreUnder]}>
          {item?.score === undefined ? null : (
            <View style={[styles.ring, { width: 56 * big, height: 36 * big }]}>
              <Sketch mark="ring" color={colors.ink} strokeWidth={1.6} seed={(seed % 7) + 2} />
              <Text style={styles.value} maxFontSizeMultiplier={PLAIN}>{formatScore(item.score)}</Text>
            </View>
          )}
          {film.stars ? <Text style={styles.stars} maxFontSizeMultiplier={PLAIN}>{starsText(film.stars)}</Text> : null}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  tally: { paddingBottom: space.md, borderBottomWidth: 2, borderBottomColor: colors.ink },
  big: { fontFamily: font.caveat.bold, fontSize: 30, lineHeight: 36, color: '#1D2B53', paddingRight: 6 },
  piles: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -space.sm, marginTop: space.xs },
  line: { flexDirection: 'row', gap: space.md, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.rule },
  title: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  small: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 18, color: colors.pencil },
  did: { alignSelf: 'flex-start', paddingHorizontal: 5, marginLeft: -5, marginTop: 3 },
  didText: { fontFamily: font.inter.medium, fontSize: 13, lineHeight: 19, color: colors.ink },
  review: { fontFamily: font.caveat.bold, fontSize: 19, lineHeight: 23, color: '#1D2B53', marginTop: 2, paddingRight: 6 },
  score: { alignItems: 'center', width: 78 },
  scoreUnder: { marginLeft: 36 },
  ring: { width: 56, height: 36, alignItems: 'center', justifyContent: 'center' },
  value: { fontFamily: font.mono.medium, fontSize: 17, color: colors.ink },
  stars: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 17, color: '#7A5A10' },
  aside: { marginTop: space.md },
  slip: { marginTop: space.xl },
  note: { flexDirection: 'row', gap: space.md, paddingTop: space.sm },
  dot: { width: 7, height: 7, borderRadius: 4, marginTop: 7, backgroundColor: colors.margin },
});
