import { useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BADGES } from '@/core/rewards';
import { FULL_FROM } from '@/core/wrapped/stats';
import { useRewards } from '@/state/rewards';
import { useSession } from '@/state/session';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';

import { useLayout } from '../layout';
import { AccountPrompt } from '../onboarding/AccountPrompt';
import { Rhythm } from '../rewards/Rhythm';
import { count, inWords, rhythmLine } from '../rewards/words';
import { useContentWidth } from '../shell/room';
import { TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { OnThisDay, useMemoryToday } from '../memories/OnThisDay';
import { MeCardView } from '../wrapped/entry/MeCard';
import { ExampleHistory } from './ExampleHistory';
import { FirstBadge, isBeginner } from './FirstBadge';
import { YourLevel } from './YourLevel';
import { Part, sage, SagePaper } from './look';
import { MembershipCard } from './MembershipCard';
import { Newest } from './Newest';
import { NextUp } from './NextUp';
import { Quests } from './Quests';
import { Receipt } from './Receipt';
import { useSpot } from './useSpot';
import { YourCalendar } from './YourCalendar';

/** The Me tab: your card, how you are getting on, and your badges. */
export function Me() {
  const insets = useSafeAreaInsets();
  const { size, gutter } = useLayout();
  const room = useContentWidth();
  const hydrated = useStore((state) => state.hydrated);
  const guest = useSession((state) => state.status === 'guest');
  const router = useRouter();
  const badges = useRewards((state) => state.counts.badges);
  const beginner = useRewards(isBeginner);
  const spot = useSpot();
  const today = useMemoryToday();
  const go = (to: string) => () => router.push(to as Href);

  // Two columns as soon as each can hold a card; the rail has been taken off.
  const two = size === 'regular' && room >= 640;
  const width = Math.min(room - gutter * 2, two ? 1040 : 520);
  const gap = room > 860 ? 40 : 28;
  const left = two ? Math.min(400, Math.floor((width - gap) * 0.46)) : width;
  const right = two ? width - gap - left : width;

  const card = <MembershipCard width={left} />;
  const invitation = guest ? (
    <AccountPrompt reason="Everything on this page is yours already. An account adds a username, friends to compare with and a profile to put it on." />
  ) : null;
  const kept = <Part title="Your level"><YourLevel width={left} /></Part>;
  // The calendar has the run of weeks said under it, so the row of boxes is only for before there is one.
  const rhythm = !spot || spot.calendar ? null : <Part title="Week by week"><Weeks width={left} /></Part>;
  const calendar = spot?.calendar ? <YourCalendar width={right} /> : null;
  const main = spot && (spot.main === 'calendar' ? calendar : (
    <>
      <View>
        <MeCardView entry={spot.entry} />
        {spot.calendar ? null : <Text style={styles.soon}>Your calendar appears here after {inWords(FULL_FROM).toLowerCase()} things, or a month, whichever comes first.</Text>}
      </View>
      {spot.below ? calendar : null}
    </>
  ));
  // A line of its own under the calendar, on the days there is one.
  const memory = today.memory ? <OnThisDay today={today} width={right} /> : null;
  const next = beginner ? (
    <Part title="Your first badge"><FirstBadge /></Part>
  ) : (
    <Part title="Nearly yours"><NextUp /></Part>
  );
  const newest = (
    <Part
      title={beginner ? 'Then these' : 'Newest badges'}
      more={{ label: `All ${badges} of ${BADGES.length}`, spoken: `See every badge. ${badges} of ${BADGES.length} badges`, onPress: go('/me/trophies') }}>
      <Newest width={right} />
    </Part>
  );
  const quests = (
    <Part title="Three for this week" more={{ label: 'How it works', spoken: 'How the three weekly suggestions work', onPress: go('/me/quests') }}>
      <Quests side={two && right > 560} />
    </Part>
  );
  const receipt = <Receipt />;
  const links = (
    <View style={styles.links}>
      <TextButton label="Edit profile" onPress={go('/me/edit')} />
      <TextButton label="Settings" onPress={go('/settings')} />
      <TextButton label="Membership" onPress={go('/premium')} />
    </View>
  );

  return (
    <View style={styles.fill}>
      <StatusBar style="dark" />
      <SagePaper />
      {hydrated && today.settled ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xxxl, alignItems: 'center' }}>
          {two ? (
            <View style={[styles.columns, { width, gap }]}>
              <View style={[styles.column, { width: left }]}><ExampleHistory />{card}{invitation}{rhythm}{kept}{receipt}{links}</View>
              <View style={[styles.column, { width: right }]}>{beginner ? next : null}{main}{memory}{beginner ? null : next}{newest}{quests}</View>
            </View>
          ) : (
            <View style={[styles.column, { width }]}>
              <ExampleHistory />{card}{beginner ? next : null}{invitation}{main}{memory}{rhythm}{beginner ? null : next}{newest}{quests}{kept}{receipt}{links}
            </View>
          )}
        </ScrollView>
      ) : null}
    </View>
  );
}

function Weeks({ width }: { width: number }) {
  const streak = useRewards((state) => state.streak);
  const shown = 12;
  return (
    <View>
      <Rhythm weeks={streak.recent.slice(-shown)} cell={Math.min(40, Math.floor((width - 2) / shown))} />
      <Text style={styles.line}>{rhythmLine(streak)}</Text>
      {streak.longest > 1 ? <Text style={styles.small}>Your longest run is {count(streak.longest, 'week')}. One quiet week a month is always forgiven.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: sage.paper },
  columns: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { gap: 30 },
  line: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink, marginTop: space.md },
  soon: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: sage.pencil, marginTop: space.md },
  small: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: sage.pencil, marginTop: 2 },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, justifyContent: 'center' },
});
