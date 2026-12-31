import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import type { Wording } from '@/core';
import { dayMonthYear } from '@/forms/shared/dates';
import { font } from '@/theme/fonts';

import { Earned } from '../import/Summary';
import { number, things } from '../import/words';
import { scrapText } from '../listsettings/scraps';
import { InkButton, TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import type { BroughtFilms } from './bringFilms';
import { sortFates } from './words';
import { useLive } from '../a11y/Live';

/** One page for the lot, however many films there were. */
export function FilmsDone({ brought, title, wording, onOpen, onTakeBack }: {
  brought: BroughtFilms;
  title: string;
  wording: Wording;
  onOpen: () => void;
  onTakeBack: () => void;
}) {
  const reduced = useReducedMotion();
  const { fresh, changed } = sortFates(brought.fates);
  const seen = fresh.filter(({ film }) => film.seen);
  const days = seen.flatMap(({ film }) => film.days.at(-1) ?? []).sort();
  const day = (on: string) => dayMonthYear(`${on}T12:00`);
  const said = [
    seen.length > 0 && `${seen.length === fresh.length ? 'All of them' : `${number(seen.length)} of them`} ${wording.done} already${
      days.length === 0 ? '' : days[0] === days[days.length - 1] ? `, on ${day(days[0])}` : `, between ${day(days[0])} and ${day(days[days.length - 1])}`
    }. That is your own history, so it counts.`,
    fresh.length > 0 && changed.length > 0 && `${things(changed.length, 'film')} already here ${changed.length === 1 ? 'was' : 'were'} brought up to date.`,
  ].filter(Boolean);
  const live = useLive(fresh.length > 0 ? `${things(fresh.length, 'film')} ${fresh.length === 1 ? 'is' : 'are'} in` : `${things(changed.length, 'film')} brought up to date`);
  return (
    <Animated.View entering={reduced ? undefined : FadeInDown.duration(260)} {...live}>
      <Text style={styles.title} accessibilityRole="header">
        {fresh.length > 0
          ? `${things(fresh.length, 'film')} ${fresh.length === 1 ? 'is' : 'are'} in`
          : `${things(changed.length, 'film')} brought up to date`}
      </Text>
      <Text style={styles.on}>{brought.made ? `“${title}” is made.` : fresh.length > 0 ? `Added to “${title}”.` : `On “${title}”.`}</Text>
      {said.length > 0 ? <Text style={[scrapText.body, styles.said]}>{said.join(' ')}</Text> : null}
      <Earned brought={brought} />
      <View style={styles.again}>
        <Text style={scrapText.quiet}>
          Watched more since? Ask Letterboxd for a new file and bring it in the same way. Only what has changed will come in.
        </Text>
      </View>
      <InkButton label="Open the list" onPress={onOpen} style={styles.open} />
      <TextButton
        label="Take it all back out"
        accessibilityLabel={brought.made ? 'Take it all back out: the list goes, and what it brought' : 'Take it all back out: the list goes back to how it was before'}
        destructive
        onPress={onTakeBack}
        style={styles.back}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: font.inter.bold, fontSize: 28, lineHeight: 35, letterSpacing: -0.6, color: colors.ink },
  on: { fontFamily: font.caveat.bold, fontSize: 24, lineHeight: 30, color: '#1D2B53', paddingRight: 6 },
  said: { marginTop: space.md },
  again: { marginTop: space.lg },
  open: { marginTop: space.xl },
  back: { alignSelf: 'center', marginTop: space.sm },
});
