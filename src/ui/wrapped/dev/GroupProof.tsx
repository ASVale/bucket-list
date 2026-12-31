/**
 * Development only: one card of a group's story by itself, at the size of the
 * window. The same page as `CardProof`, for the made-up groups.
 *
 *   /dev/wrapped?group=richGroup&card=tally            as it rests
 *   /dev/wrapped?group=richGroup&card=tally&motion=1   arriving; R, or a tap at the foot, plays it again
 *   /dev/wrapped?group=richGroup&card=tally&try=two    bent to an awkward shape (names in `stressGroup.ts`)
 *   /dev/wrapped?group=richGroup&card=cover            also finale, bare, notyet, closed, unread
 *
 *   /dev/wrapped?group=richGroup&card=ticket&try=2027-01-15    the ticket on the group's page, on a day (`&buttons=1` for a member of the app)
 *
 * `name=` calls the group something else on its cover and its picture.
 */
import { router, type Href } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { groupWrapped } from '@/core/wrapped';
import { seasonOf } from '@/core/wrapped/season';
import { groupDoneByYear, groupYearsToOpen } from '@/state/groupYears';
import { GroupYearView } from '@/ui/social/GroupYear';
import { page } from '@/ui/social/look';
import { GROUPS } from '@/core/wrapped/__fixtures__/groups';
import { useFontsReady } from '@/theme/loading';

import { groupEntryOf } from '../entry/groupEntry';
import { groupCards, GroupSlot, GroupStatCard } from '../lap/GroupStory';
import { GroupNotYet, GroupUnavailable } from '../lap/GroupShut';
import { Mantel } from '../lap/Mantel';
import { lapFonts } from '../lap/tokens';
import { groupMantelOf } from '../share/groupMantel';
import { proofStyles as styles, useProofPlace } from './CardProof';
import { stressedGroup } from './stressGroup';

/** The made-up group with this id, or the rich one. */
export const groupOf = (id: string | undefined) => GROUPS.find((one) => one.id === id) ?? GROUPS[GROUPS.length - 1]!;

const WHOLE = ['cover', 'finale', 'bare'];

export function GroupProof({ group, card, motion, buttons, how, name }: { group: string; card: string; motion: boolean; buttons: boolean; how?: string; name?: string }) {
  const made = groupOf(group);
  const story = useMemo(() => groupWrapped(name ? { ...made.input, group: { ...made.input.group, name } } : made.input), [made, name]);
  const mantel = useMemo(() => groupMantelOf(story), [story]);
  const ready = useFontsReady(lapFonts);
  const { place, again } = useProofPlace(motion, buttons);
  const leave = () => router.replace(`/dev/wrapped?group=${made.id}` as Href);
  const whole = useMemo(() => (WHOLE.includes(card) ? groupCards(card === 'bare' ? { ...story, tier: 'empty', story: [] } : story).find(({ what }) => what === card) : undefined), [card, story]);
  const found = story.candidates.find(({ stat }) => stat.kind === card)?.stat;
  const stat = useMemo(() => (found ? stressedGroup(found, how, story) : undefined), [found, how, story]);

  if (!ready) return <View style={styles.fill} />;
  if (card === 'ticket') return <Ticket group={made.id} on={how ?? '2026-12-30'} member={buttons} />;
  if (card === 'notyet') return <GroupNotYet waiting={how ? { year: 2026, daysLeft: Number(how) || 1 } : undefined} onLeave={leave} />;
  if (card === 'closed') return <GroupUnavailable why="not-yours" onLeave={leave} />;
  if (card === 'unread') return <GroupUnavailable why="unread" onLeave={leave} />;
  if (!whole && !stat) {
    return (
      <View style={[styles.fill, styles.none]}>
        <Text style={styles.said}>
          {made.id} has no “{card}”. Try another group, or a kind the engine made for it.
        </Text>
      </View>
    );
  }
  return (
    <View style={styles.fill}>
      {whole ? <GroupSlot card={whole} place={place} story={story} /> : stat ? <GroupStatCard stat={stat} place={place} story={story} /> : null}
      {card === 'finale' ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <Mantel model={mantel} group place={place} />
        </View>
      ) : null}
      {motion ? <Pressable accessibilityLabel="Play it again" onPress={again} style={styles.again} /> : null}
    </View>
  );
}

function Ticket({ group, on, member }: { group: string; on: string; member: boolean }) {
  const { input } = groupOf(group);
  const now = new Date(`${on}T12:00:00.000Z`);
  const season = seasonOf(now, input.timeZone);
  const done = groupDoneByYear(input, now, input.timeZone);
  const entry = groupEntryOf({ season, years: groupYearsToOpen(season, done, member) }, done);
  return (
    <View style={{ flex: 1, backgroundColor: page.paper, padding: 20 }}>
      {entry ? <GroupYearView groupId="x" entry={entry} /> : <Text>Nothing to say on this day, so no ticket.</Text>}
    </View>
  );
}
