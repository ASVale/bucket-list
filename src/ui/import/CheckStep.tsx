import { memo, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { countOf, hasRecipe, type ItemView, type Wording } from '@/core';
import { upperFirst } from '@/core/schedule/words';
import { MOST_TROUBLES, type Reading } from '@/core/import';
import { PencilTick } from '@/forms/plain/PencilTick';
import { dayMonthYear, score as formatScore } from '@/forms/shared/dates';
import { font } from '@/theme/fonts';
import { grown, PAINTED, PLAIN } from '@/ui/a11y/textScale';

import { Scrap, scrapText } from '../listsettings/scraps';
import { Sketch } from '../sketch/Sketch';
import { TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { number, skipCounts, skipText, things } from './words';
import { Lined } from '../Lined';
import { LiveView } from '../a11y/Live';

const FIRST = 10;
const MORE = 40;
const FEW = 4;

/** What will be on the list, drawn as it will be, and everything that will not. */
export function CheckStep({ reading, items, wording }: {
  reading: Reading;
  /** The new things as the list will show them, in its order. */
  items: readonly ItemView[];
  wording: Wording;
}) {
  const [shown, setShown] = useState(FIRST);
  const { rows, skipped, troubles, shortened, tickedByRating } = reading;
  const done = rows.filter((row) => row.done).length;
  const dated = rows.filter((row) => row.doneAt).length;
  const rated = rows.filter((row) => row.score !== undefined).length;
  const noted = rows.filter((row) => row.note).length;
  const counts = skipCounts(reading);
  const inSheet = new Map(rows.map((row) => [`r${row.row}`, row]));

  return (
    <View>
      <LiveView arrives={false} style={styles.tally}>
        <Text style={styles.big}>{rows.length === 0 ? `No ${wording.noun} to bring in` : `${things(rows.length, wording.noun)} to come in`}</Text>
        <Text style={scrapText.body}>
          {[
            done > 0 && `${number(done)} ${wording.done}${dated < done ? `, ${dated === 0 ? 'none' : number(dated)} with a date` : ''}`,
            rated > 0 && `${number(rated)} rated`,
            noted > 0 && `${number(noted)} with a note`,
          ].filter(Boolean).join(' · ') || (rows.length > 0 ? `None ${wording.done} yet` : 'Every row was left out, for the reasons below.')}
        </Text>
      </LiveView>

      {items.slice(0, shown).map((item, index) => (
        <Line key={item.id} item={item} given={inSheet.get(item.id)?.score} row={inSheet.get(item.id)?.row ?? 0} wording={wording} seed={index} />
      ))}
      {items.length > shown ? (
        <TextButton
          label={items.length - shown > MORE ? `Show ${MORE} more of ${number(items.length - shown)}` : `Show the other ${items.length - shown}`}
          onPress={() => setShown(shown + MORE)}
        />
      ) : null}

      {rated > 0 ? (
        <Text style={[scrapText.quiet, styles.aside]}>
          A score here is a place in your order, best at the top, not a number kept. So the ringed score can be a little off the one in your sheet, and it shifts as you rate more.
        </Text>
      ) : null}
      {tickedByRating > 0 ? (
        <Text style={[scrapText.quiet, styles.aside]}>
          {tickedByRating === 1 ? 'One is' : `${number(tickedByRating)} are`} ticked because {tickedByRating === 1 ? 'it has' : 'they have'} a rating.
        </Text>
      ) : null}
      {shortened > 0 ? (
        <Text style={[scrapText.quiet, styles.aside]}>
          {shortened === 1 ? 'One was' : `${shortened} were`} cut to fit: a name can be 120 letters and a note 2,000.
        </Text>
      ) : null}

      {troubles.length > 0 ? (
        <Slip title={`Worth a look: ${troubles.length < MOST_TROUBLES ? troubles.length : `the first ${MOST_TROUBLES}`}`} colour="#FFF6D2" tilt={-0.4}>
          <Text style={[scrapText.quiet, styles.slipLead]}>
            These come in, but without the part that could not be read. Put it right in the sheet and bring it in again, or carry on.
          </Text>
          <Some of={troubles.map(({ row, column, title, text }) => ({ place: `${column}${row}`, name: title, text }))} />
        </Slip>
      ) : null}

      {counts.length > 0 ? (
        <Slip title="Staying behind" colour={colors.card} tilt={0.3}>
          <Text style={[scrapText.body, styles.slipLead]}>
            {upperFirst(counts.map(({ count, text }) => `${number(count)} ${text}`).join(', '))}.
          </Text>
          <Some of={skipped.map((one) => ({ place: `Row ${one.row}`, name: '', text: skipText(one) }))} />
        </Slip>
      ) : null}
    </View>
  );
}

const Line = memo(function Line({ item, given, row, wording, seed }: {
  item: ItemView;
  /** The rating as it was in the sheet, turned into one out of 10. */
  given: number | undefined;
  row: number;
  wording: Wording;
  seed: number;
}) {
  const done = item.status === 'done';
  const big = grown(useWindowDimensions().fontScale, PLAIN);
  // Much bigger words put the score on a line of its own, so the name is not broken in two.
  const under = big > PAINTED;
  const when = done ? dayMonthYear(item.doneAt) : '';
  const small = [
    item.subtitle,
    item.group,
    done ? (when ? `${upperFirst(wording.done)} ${when}` : `${upperFirst(wording.done)}, no date`) : null,
    item.dueOn ? `Due ${dayMonthYear(`${item.dueOn}T12:00`)}` : null,
    item.lat !== undefined ? 'On the map' : null,
    item.details ? (hasRecipe(item) ? recipeWords(item) : 'Recipe details') : null,
    item.tags?.join(', '),
  ].filter(Boolean).join(' · ');
  return (
    <View
      accessible
      accessibilityLabel={[
        item.title, small, given === undefined ? '' : `${formatScore(given)} in the sheet, ${formatScore(item.score)} here`, item.note, `From row ${row}`,
      ].filter(Boolean).join('. ')}
      style={[styles.line, under && { flexWrap: 'wrap' }]}>
      <PencilTick seed={seed} ticked={done} />
      <View style={[styles.words, under && { flexBasis: '70%' }]}>
        <Lined style={styles.title} numberOfLines={2}>{item.title}</Lined>
        {small ? <Lined style={styles.small} numberOfLines={2}>{small}</Lined> : null}
        {item.note ? <Lined style={styles.note} numberOfLines={2}>{item.note.replace(/\n+/g, ' ')}</Lined> : null}
      </View>
      {item.score === undefined ? null : (
        <View style={[styles.score, { width: 74 * big }, under && styles.scoreUnder]}>
          <View style={[styles.ring, { width: 56 * big, height: 36 * big }]}>
            <Sketch mark="ring" color={colors.ink} strokeWidth={1.6} seed={(seed % 7) + 2} />
            <Text style={styles.value} maxFontSizeMultiplier={PLAIN}>{formatScore(item.score)}</Text>
          </View>
          {given === undefined ? null : (
            <Text style={styles.given} maxFontSizeMultiplier={PLAIN}>{formatScore(given)} in sheet</Text>
          )}
        </View>
      )}
    </View>
  );
});

function recipeWords({ details }: ItemView): string {
  const { ingredients, method } = details!;
  return upperFirst([
    ingredients.length > 0 && countOf(ingredients.length, 'ingredient'),
    method.length > 0 && countOf(method.length, 'step'),
  ].filter(Boolean).join(', '));
}

function Slip({ title, colour, tilt, children }: { title: string; colour: string; tilt: number; children: ReactNode }) {
  return (
    <Scrap title={title} colour={colour} tilt={tilt} style={styles.slip}>
      {children}
    </Scrap>
  );
}

/** The first few of a long run of remarks, and the rest for the asking. */
function Some({ of }: { of: readonly { place: string; name: string; text: string }[] }) {
  const [most, setMost] = useState(FEW);
  const big = grown(useWindowDimensions().fontScale, PLAIN);
  return (
    <View>
      {of.slice(0, most).map(({ place, name, text }, index) => (
        <View key={index} style={styles.remark}>
          <Text style={[styles.place, { width: 62 * big }]} maxFontSizeMultiplier={PLAIN}>{place}</Text>
          <View style={styles.words}>
            {name ? <Lined style={styles.remarkName} numberOfLines={1}>{name}</Lined> : null}
            <Text style={scrapText.quiet}>{text}</Text>
          </View>
        </View>
      ))}
      {of.length > most ? (
        <TextButton label={`Show ${Math.min(MORE, of.length - most)} more`} onPress={() => setMost(most + MORE)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tally: { paddingBottom: space.md, borderBottomWidth: 2, borderBottomColor: colors.ink },
  big: { fontFamily: font.caveat.bold, fontSize: 30, lineHeight: 36, color: '#1D2B53', paddingRight: 6 },
  line: { flexDirection: 'row', gap: space.md, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.rule },
  words: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  small: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 18, color: colors.pencil },
  note: { fontFamily: font.caveat.bold, fontSize: 19, lineHeight: 23, color: '#1D2B53', marginTop: 2, paddingRight: 6 },
  score: { alignItems: 'center', width: 74 },
  scoreUnder: { marginLeft: 36 },
  ring: { width: 56, height: 36, alignItems: 'center', justifyContent: 'center' },
  value: { fontFamily: font.mono.medium, fontSize: 17, color: colors.ink },
  given: { fontFamily: font.inter.regular, fontSize: 11, lineHeight: 15, color: colors.pencil },
  aside: { marginTop: space.md },
  slip: { marginTop: space.xl },
  slipLead: { marginBottom: space.sm },
  remark: { flexDirection: 'row', gap: space.md, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: 'rgba(90,72,40,0.16)' },
  place: { width: 62, fontFamily: font.mono.medium, fontSize: 12, lineHeight: 20, color: '#5F5A50' },
  remarkName: { fontFamily: font.inter.semibold, fontSize: 14, lineHeight: 20, color: colors.ink },
});
