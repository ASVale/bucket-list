import { useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BADGES } from '@/core/rewards';
import { haptic } from '@/forms/shared/haptics';
import { useRewards, useYearInReview } from '@/state/rewards';
import { useSession } from '@/state/session';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';

import { useLayout } from '../layout';
import { AccountPrompt } from '../onboarding/AccountPrompt';
import { Rhythm } from '../rewards/Rhythm';
import { count, rhythmLine } from '../rewards/words';
import { useContentWidth } from '../shell/room';
import { TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { ExampleHistory } from './ExampleHistory';
import { FirstBadge, isBeginner } from './FirstBadge';
import { KeptIn } from './KeptIn';
import { Part, sage, SagePaper } from './look';
import { MembershipCard } from './MembershipCard';
import { Newest } from './Newest';
import { NextUp } from './NextUp';
import { Quests } from './Quests';
import { Receipt } from './Receipt';
import { YearCover } from './YearCover';
import { busyMonth, yearToShow } from './yearText';

/** The Me tab: your card, how you are getting on, and what is in the cabinet. */
export function Me() {
  const insets = useSafeAreaInsets();
  const { size, gutter } = useLayout();
  const room = useContentWidth();
  const hydrated = useStore((state) => state.hydrated);
  const guest = useSession((state) => state.status === 'guest');
  const router = useRouter();
  const badges = useRewards((state) => state.counts.badges);
  const beginner = useRewards(isBeginner);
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
  const kept = <Part title="What it’s all kept in"><KeptIn width={left} /></Part>;
  const rhythm = <Part title="Week by week"><Weeks width={left} /></Part>;
  const next = beginner ? (
    <Part title="Your first badge"><FirstBadge /></Part>
  ) : (
    <Part title="Nearly yours"><NextUp /></Part>
  );
  const newest = (
    <Part
      title={beginner ? 'Then these' : 'Newest in the cabinet'}
      more={{ label: `All ${badges} of ${BADGES.length}`, spoken: `Open the trophy cabinet. ${badges} of ${BADGES.length} badges`, onPress: go('/me/trophies') }}>
      <Newest width={right} />
    </Part>
  );
  const quests = (
    <Part title="Three for this week" more={{ label: 'How it works', spoken: 'How the three weekly suggestions work', onPress: go('/me/quests') }}>
      <Quests side={two && right > 560} />
    </Part>
  );
  const year = <Year />;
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
      {hydrated ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xxxl, alignItems: 'center' }}>
          {two ? (
            <View style={[styles.columns, { width, gap }]}>
              <View style={[styles.column, { width: left }]}><ExampleHistory />{card}{invitation}{kept}{rhythm}{receipt}{links}</View>
              <View style={[styles.column, { width: right }]}>{next}{newest}{quests}{year}</View>
            </View>
          ) : (
            <View style={[styles.column, { width }]}>
              <ExampleHistory />{card}{beginner ? <>{next}{invitation}</> : <>{invitation}</>}{rhythm}{beginner ? null : next}{newest}{quests}{kept}{year}{receipt}{links}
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

function Year() {
  const router = useRouter();
  const year = yearToShow();
  const heading = year === new Date().getFullYear() ? `${year} so far` : `Your ${year}`;
  const review = useYearInReview(year);
  const busy = busyMonth(review);
  const line =
    review.total === 0
      ? 'Nothing in it yet. The pages are ruled and waiting.'
      : `${count(review.total, 'thing')} done.${busy && review.total > 2 ? ` ${busy} has been the busiest month.` : ''}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${heading}. ${line} Open the year in review`}
      onPress={() => {
        haptic.tap();
        router.push('/me/year' as Href);
      }}
      style={({ pressed }) => [styles.year, { opacity: pressed ? 0.85 : 1 }]}>
      <View style={styles.cover}><YearCover year={year} width={112} /></View>
      <View style={styles.yearText}>
        <Text style={styles.yearTitle} accessibilityRole="header">{heading}</Text>
        <Text style={styles.yearLine}>{line}</Text>
        <Text style={styles.open}>Read it through</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: sage.paper },
  columns: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { gap: 30 },
  line: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink, marginTop: space.md },
  small: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: sage.pencil, marginTop: 2 },
  year: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
  cover: { transform: [{ rotate: '-4deg' }], marginLeft: 6 },
  yearText: { flex: 1 },
  yearTitle: { fontFamily: font.inter.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.5, color: colors.ink },
  yearLine: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: sage.pencil, marginTop: 4 },
  open: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 22, color: colors.ink, textDecorationLine: 'underline', marginTop: space.sm },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, justifyContent: 'center' },
});
