/**
 * Development only: the two ways into Wrapped on any day of the year, for a
 * made-up person, without waiting for the calendar. The cards are the real
 * ones; only what they are told is made up. Putting the desk card away here is
 * the real thing too, remembered on this device.
 */
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { yearsWithTicks } from '@/core/wrapped';
import { PEOPLE, ZONE, type Person } from '@/core/wrapped/__fixtures__/people';
import { seasonOf, yearsToOpen } from '@/core/wrapped/season';
import { font } from '@/theme/fonts';
import { useLayout } from '@/ui/layout';
import { sage } from '@/ui/me/look';
import { colors, minTouch, space } from '@/ui/tokens';

import { DeskCardView } from '../DeskCard';
import { doneByYear, entryOf } from '../entry';
import { MeCardView } from '../MeCard';
import { bringBack, PUT_AWAY_KEY, usePutAway } from '../putAway';

const DAYS = [
  { on: '2026-12-30', name: 'December' },
  { on: '2027-01-15', name: 'January' },
  { on: '2026-06-10', name: 'Mid-year' },
  { on: '2026-11-20', name: 'Late November' },
  { on: '2027-03-10', name: 'The March after' },
] as const;

export interface EntryProofsProps {
  /** The day to pretend it is: 2026-12-30. */
  on?: string;
  who?: string;
  /** "1" for somebody whose membership has the earlier years. */
  member?: string;
  /** "me" or "desk", to look at one alone. */
  only?: string;
  /** "1" to leave the choices off, for a photograph. */
  bare?: string;
}

const personOf = (id: string | undefined): Person => PEOPLE.find((person) => person.id === id) ?? PEOPLE[3]!;

export function EntryProofs({ on, who, member, only, bare }: EntryProofsProps) {
  const router = useRouter();
  const { gutter, width, size } = useLayout();
  const stored = usePutAway();
  const person = personOf(who);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(on ?? '') ? on! : DAYS[0].on;
  const isMember = member === '1';

  const { entry, season, years } = useMemo(() => {
    const now = new Date(`${day}T12:00:00.000Z`);
    const { collections, trackers } = person.input;
    const season = seasonOf(now, ZONE);
    const years = yearsToOpen(season, yearsWithTicks(collections, trackers, ZONE), isMember);
    return { season, years, entry: entryOf({ season, years }, doneByYear(collections, trackers, now, ZONE)) };
  }, [day, person, isMember]);

  const room = width - gutter * 2;
  const meWidth = Math.min(room, 520);
  const deskWidth = Math.min(room, size === 'regular' ? 1120 : 520);
  const away = entry.desk && stored.season === entry.year;

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={[styles.sheet, { paddingHorizontal: gutter }]}>
        <Text style={styles.title} accessibilityRole="header">Wrapped: the ways in</Text>
        {bare === '1' ? null : (
          <>
            <Choices label="Day" chosen={day} options={DAYS.map(({ on: id, name }) => ({ id, name }))} onChoose={(id) => router.setParams({ on: id })} />
            <Choices label="Person" chosen={person.id} options={PEOPLE.map(({ id }) => ({ id, name: id }))} onChoose={(id) => router.setParams({ who: id })} />
            <Choices
              label="Membership"
              chosen={isMember ? '1' : '0'}
              options={[{ id: '0', name: 'free' }, { id: '1', name: 'member' }]}
              onChoose={(id) => router.setParams({ member: id })}
            />
          </>
        )}
        <Text style={styles.meta}>
          {day} · {entry.state} · season {season.year}{season.settled ? ', settled' : ', so far'} · opens {years.join(', ') || 'nothing'} · desk {entry.desk ? 'says so' : 'says nothing'}
        </Text>
        <Text style={styles.meta}>Read aloud: {entry.spoken}</Text>

        {only === 'desk' ? null : (
          <>
            <Text style={styles.heading} accessibilityRole="header">On the Me tab</Text>
            <View style={[styles.me, { marginHorizontal: -gutter, paddingHorizontal: gutter }]}>
              <View style={{ width: meWidth }}>
                <MeCardView entry={entry} />
              </View>
            </View>
          </>
        )}

        {only === 'me' ? null : (
          <>
            <Text style={styles.heading} accessibilityRole="header">On the home desk</Text>
            <View style={{ width: deskWidth }}>
              <DeskCardView entry={entry} width={deskWidth} />
              {entry.desk && !away ? null : (
                <Text style={styles.nothing}>
                  {away
                    ? `Put away for the ${entry.year} season. It is back on 1 December ${entry.year + 1}.`
                    : 'Nothing on the desk: it is not December or January, or there is nothing to tell.'}
                </Text>
              )}
            </View>
            <Text style={styles.meta}>
              {PUT_AWAY_KEY}: {stored.read ? (stored.season ?? 'nothing kept') : 'not read yet'}
            </Text>
            {stored.season === null ? null : (
              <Pressable accessibilityRole="button" onPress={bringBack} style={styles.tab}>
                <Text style={styles.tabText}>Forget that it was put away</Text>
              </Pressable>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Choices({ label, chosen, options, onChoose }: {
  label: string;
  chosen: string;
  options: readonly { id: string; name: string }[];
  onChoose: (id: string) => void;
}) {
  return (
    <View style={styles.tabs} accessibilityRole="tablist" accessibilityLabel={label}>
      {options.map(({ id, name }) => (
        <Pressable
          key={id}
          accessibilityRole="tab"
          accessibilityState={{ selected: id === chosen }}
          onPress={() => onChoose(id)}
          style={[styles.tab, id === chosen && styles.tabOn]}>
          <Text style={[styles.tabText, id === chosen && styles.tabTextOn]}>{name}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  sheet: { paddingVertical: space.xl, gap: space.sm },
  title: { fontFamily: font.inter.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.5, color: colors.ink },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tab: { alignSelf: 'flex-start', minHeight: minTouch, paddingHorizontal: space.lg, justifyContent: 'center', borderRadius: minTouch / 2, borderWidth: 1.5, borderColor: colors.ink },
  tabOn: { backgroundColor: colors.ink },
  tabText: { fontFamily: font.inter.semibold, fontSize: 14, color: colors.ink },
  tabTextOn: { color: colors.paper },
  meta: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 18, color: colors.ink, opacity: 0.7 },
  heading: { fontFamily: font.inter.bold, fontSize: 18, lineHeight: 24, color: colors.ink, marginTop: space.xl },
  me: { backgroundColor: sage.paper, paddingVertical: space.xl },
  nothing: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: colors.pencil },
});
