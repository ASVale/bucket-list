/**
 * Development only: Wrapped's proof sheet. For each made-up person, the story
 * the engine chose in the order it is told, every stat it considered with why
 * it was or was not chosen, and the lines that go on the picture.
 */
import { useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { wrapped, type Candidate, type Stat } from '@/core/wrapped';
import { PEOPLE, type Person } from '@/core/wrapped/__fixtures__/people';
import { font } from '@/theme/fonts';
import { useLayout } from '@/ui/layout';
import { colors, minTouch, space } from '@/ui/tokens';

import { CARDS } from '../lap/cards';

const personOf = (id: string | undefined): Person => PEOPLE.find((person) => person.id === id) ?? PEOPLE[3]!;

export function Proofs({ who, children }: { who?: string; children?: (person: Person) => React.ReactNode }) {
  const router = useRouter();
  const { gutter, width } = useLayout();
  const person = personOf(who);
  const result = useMemo(() => wrapped(person.input), [person]);
  const left = result.candidates.filter(({ chosen }) => !chosen);

  return (
    <SafeAreaView style={proofSheet.page}>
      <ScrollView contentContainerStyle={[proofSheet.sheet, { paddingHorizontal: gutter, maxWidth: Math.min(width, 900) }]}>
        <Text style={proofSheet.title} accessibilityRole="header">Wrapped: proofs</Text>
        <View style={proofSheet.tabs} accessibilityRole="tablist">
          {PEOPLE.map(({ id }) => (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected: id === person.id }}
              onPress={() => router.setParams({ who: id })}
              style={[proofSheet.tab, id === person.id && proofSheet.tabOn]}>
              <Text style={[proofSheet.tabText, id === person.id && proofSheet.tabTextOn]}>{id}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={proofSheet.about}>{person.about}</Text>
        <Text style={proofSheet.meta}>
          {result.period.label} · {result.tier} · {result.total} done · {result.story.length} told of {result.candidates.length} considered
        </Text>
        <Pressable accessibilityRole="link" onPress={() => router.push(`/wrapped?who=${person.id}` as Href)} style={proofSheet.play}>
          <Text style={proofSheet.playText}>Play this story</Text>
        </Pressable>

        {children?.(person)}

        <Text style={proofSheet.heading} accessibilityRole="header">The lap of honour: its cards</Text>
        <Text style={proofSheet.about}>
          Each opens by itself at the size of the window, as it rests. Add &motion=1 to the address to watch it arrive. A card only opens for a person the engine made that stat for.
        </Text>
        <View style={proofSheet.tabs}>
          {['cover', ...Object.keys(CARDS), 'finale'].map((kind) => {
            const made = kind === 'cover' || kind === 'finale' ? result.tier !== 'empty' : result.candidates.some(({ stat }) => stat.kind === kind);
            return (
              <Pressable
                key={kind}
                accessibilityRole="link"
                disabled={!made}
                onPress={() => router.push(`/dev/wrapped?card=${kind}&who=${person.id}` as Href)}
                style={[proofSheet.tab, !made && proofSheet.tabOff]}>
                <Text style={proofSheet.tabText}>{kind}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={proofSheet.heading} accessibilityRole="header">The story, in order</Text>
        {result.story.map((stat, index) => <Row key={stat.id} stat={stat} lead={`${index + 1}`} />)}

        <Text style={proofSheet.heading} accessibilityRole="header">On the picture</Text>
        <View style={proofSheet.lines}>
          {result.summary.lines.map((line, index) => <Text key={index} style={proofSheet.line}>{line || ' '}</Text>)}
        </View>

        <Text style={proofSheet.heading} accessibilityRole="header">Considered and left out</Text>
        {left.length === 0 ? <Text style={proofSheet.about}>Nothing was left out.</Text> : null}
        {left.map((candidate) => <Left key={candidate.stat.id} candidate={candidate} />)}
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ stat, lead }: { stat: Stat; lead: string }) {
  return (
    <View style={proofSheet.row}>
      <Text style={proofSheet.lead}>{lead}</Text>
      <View style={proofSheet.body}>
        <Text style={proofSheet.headline}>{stat.headline}</Text>
        <Text style={proofSheet.said}>{stat.line}</Text>
        <Text style={proofSheet.small}>{stat.kind} · {stat.act} · {stat.score.toFixed(2)}{stat.private ? ' · private, never on the picture' : ''}</Text>
        <Text style={proofSheet.small}>Read aloud: {stat.spoken}</Text>
      </View>
    </View>
  );
}

function Left({ candidate: { stat, reason } }: { candidate: Candidate }) {
  return (
    <View style={proofSheet.row}>
      <Text style={proofSheet.lead}>·</Text>
      <View style={proofSheet.body}>
        <Text style={proofSheet.leftHead}>{stat.headline}</Text>
        <Text style={proofSheet.small}>{stat.kind} · {stat.act} · {stat.score.toFixed(2)} · {reason}</Text>
      </View>
    </View>
  );
}

/** How a proof sheet looks: a person's here, and a group's (`GroupProofs`). */
export const proofSheet = StyleSheet.create({
  tabOff: { opacity: 0.35 },
  page: { flex: 1, backgroundColor: colors.paper },
  sheet: { paddingVertical: space.xl, gap: space.sm, alignSelf: 'center', width: '100%' },
  title: { fontFamily: font.inter.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.5, color: colors.ink },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  tab: { minHeight: minTouch, paddingHorizontal: space.lg, justifyContent: 'center', borderRadius: minTouch / 2, borderWidth: 1.5, borderColor: colors.ink },
  tabOn: { backgroundColor: colors.ink },
  tabText: { fontFamily: font.inter.semibold, fontSize: 14, color: colors.ink },
  tabTextOn: { color: colors.paper },
  about: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: colors.ink, marginTop: space.sm },
  meta: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 18, color: colors.ink, opacity: 0.7 },
  play: { alignSelf: 'flex-start', minHeight: minTouch, justifyContent: 'center', paddingHorizontal: space.xl, borderRadius: minTouch / 2, backgroundColor: colors.ink, marginTop: space.sm },
  playText: { fontFamily: font.inter.semibold, fontSize: 15, color: colors.paper },
  heading: { fontFamily: font.inter.bold, fontSize: 18, lineHeight: 24, color: colors.ink, marginTop: space.xl },
  row: { flexDirection: 'row', gap: space.md, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.ink },
  lead: { width: 24, fontFamily: font.mono.medium, fontSize: 13, lineHeight: 24, color: colors.ink, opacity: 0.6 },
  body: { flex: 1, gap: 2 },
  headline: { fontFamily: font.inter.bold, fontSize: 17, lineHeight: 24, color: colors.ink },
  leftHead: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 22, color: colors.ink },
  said: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: colors.ink },
  small: { fontFamily: font.mono.regular, fontSize: 12, lineHeight: 18, color: colors.ink, opacity: 0.65 },
  lines: { borderWidth: 1.5, borderColor: colors.ink, borderRadius: 12, padding: space.lg },
  line: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: colors.ink },
});
