import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import type { Wording } from '@/core';
import type { Reading } from '@/core/import';
import { dayMonthYear } from '@/forms/shared/dates';
import { font } from '@/theme/fonts';

import { Scrap, scrapText } from '../listsettings/scraps';
import { Trophy } from '../rewards/Trophy';
import { count } from '../rewards/words';
import { InkButton, TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import type { Brought } from './bring';
import { number, things } from './words';
import { Lined } from '../Lined';
import { useLive } from '../a11y/Live';

/** Named and drawn; any more are counted. */
const SHOWN = 6;

/** One page for the whole of it, in place of a ceremony for every old tick. */
export function Summary({ brought, reading, wording, title, onOpen, onTakeBack }: {
  brought: Brought;
  reading: Reading;
  wording: Wording;
  title: string;
  onOpen: () => void;
  onTakeBack: () => void;
}) {
  const reduced = useReducedMotion();
  const { rows } = reading;
  const done = rows.filter((row) => row.done).length;
  const rated = rows.filter((row) => row.score !== undefined).length;
  const days = rows.flatMap((row) => row.doneAt ?? []).sort();

  const live = useLive(`${things(rows.length, wording.noun)} ${rows.length === 1 ? 'is' : 'are'} in`);

  return (
    <Animated.View entering={reduced ? undefined : FadeInDown.duration(260)} {...live}>
      <Text style={styles.title} accessibilityRole="header">
        {things(rows.length, wording.noun)} {rows.length === 1 ? 'is' : 'are'} in
      </Text>
      <Text style={styles.on}>{brought.made ? `“${title}” is made.` : `Added to “${title}”.`}</Text>

      {done > 0 ? (
        <Text style={[scrapText.body, styles.history]}>
          {done === rows.length ? 'All of them' : `${number(done)} of them`} {wording.done} already
          {days.length > 0
            ? days.length === 1 || dayMonthYear(days[0]) === dayMonthYear(days[days.length - 1])
              ? `, on ${dayMonthYear(days[0])}`
              : `, between ${dayMonthYear(days[0])} and ${dayMonthYear(days[days.length - 1])}`
            : ''}
          {rated > 0 ? `, and ${number(rated)} with a rating` : ''}. That is your own history, so it counts.
        </Text>
      ) : null}

      <Earned brought={brought} />

      <InkButton label="Open the list" onPress={onOpen} style={styles.open} />
      <TextButton
        label="Take it all back out"
        accessibilityLabel={brought.made ? 'Take it all back out: the list goes, and what it brought' : 'Take it all back out: only what came from the sheet goes'}
        destructive
        onPress={onTakeBack}
        style={styles.back}
      />
    </Animated.View>
  );
}

/** Levels, badges and points it was worth, together. */
export function Earned({ brought }: { brought: Brought }) {
  const { unlocks, before, after } = brought;
  // The level has a line to itself.
  const earned = unlocks.filter(({ kind }) => kind !== 'level' && kind !== 'title');
  const titles = unlocks.filter(({ kind }) => kind === 'title');
  const rose = after.level.level > before.level.level;
  const points = after.points - before.points;
  const nothing = !rose && unlocks.length === 0 && points === 0;
  return (
    <Scrap title={nothing ? 'In the cabinet' : 'What it brought'} tilt={-0.4} style={styles.brought}>
      {nothing ? (
        <Text style={scrapText.body}>Nothing new yet. Tick one off and that will change.</Text>
      ) : (
        <>
          {points > 0 || rose ? (
            <View style={styles.level}>
              <Trophy kind="level" refId={String(after.level.level)} size={64} />
              <View style={styles.words}>
                <Text style={scrapText.strong}>
                  {rose ? `Up to level ${after.level.level}, ${after.level.name}` : `Still level ${after.level.level}, ${after.level.name}`}
                </Text>
                {points > 0 ? <Text style={scrapText.quiet}>{count(points, 'more point')}</Text> : null}
              </View>
            </View>
          ) : null}
          <View style={styles.trophies}>
            {earned.slice(0, SHOWN).map(({ id, kind, refId, tier, name }) => (
              <View key={id} style={styles.trophy} accessible accessibilityLabel={name}>
                <Trophy kind={kind} refId={refId} tier={tier} size={62} />
                <Lined style={styles.trophyName} numberOfLines={2}>{name}</Lined>
              </View>
            ))}
          </View>
          {earned.length > SHOWN ? <Text style={scrapText.quiet}>And {earned.length - SHOWN} more.</Text> : null}
          {titles.length > 0 ? (
            <Text style={scrapText.quiet}>
              {titles.length === 1 ? 'A title you can wear' : `${titles.length} titles you can wear`}: {titles.slice(0, 4).map(({ name }) => name).join(', ')}{titles.length > 4 ? '…' : ''}
            </Text>
          ) : null}
          <Text style={[scrapText.quiet, styles.where]}>It is all on your Me page. This week’s three suggestions only count what you do now.</Text>
        </>
      )}
    </Scrap>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: font.inter.bold, fontSize: 28, lineHeight: 35, letterSpacing: -0.6, color: colors.ink },
  on: { fontFamily: font.caveat.bold, fontSize: 24, lineHeight: 30, color: '#1D2B53', paddingRight: 6 },
  history: { marginTop: space.md },
  brought: { marginTop: space.xl },
  level: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.md },
  words: { flex: 1 },
  trophies: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginBottom: space.sm },
  trophy: { width: 88, alignItems: 'center' },
  trophyName: { fontFamily: font.inter.medium, fontSize: 12, lineHeight: 16, color: colors.ink, textAlign: 'center', marginTop: space.xs },
  where: { marginTop: space.sm },
  open: { marginTop: space.xl },
  back: { alignSelf: 'center', marginTop: space.sm },
});
