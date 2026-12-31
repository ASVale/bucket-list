/**
 * Development only: the proof sheet of a made-up group, as `Proofs` is for a
 * made-up person: its story in order, which cards there are, and the picture's
 * lines, which must name nobody.
 */
import { useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { groupWrapped } from '@/core/wrapped';
import { GROUPS } from '@/core/wrapped/__fixtures__/groups';
import { useLayout } from '@/ui/layout';

import { groupOf } from './GroupProof';
import { proofSheet as styles } from './Proofs';

export function GroupProofs({ group: id }: { group: string }) {
  const router = useRouter();
  const { gutter, width } = useLayout();
  const made = groupOf(id);
  const story = useMemo(() => groupWrapped(made.input), [made]);
  const open = (card: string) => router.push(`/dev/wrapped?group=${made.id}&card=${card}` as Href);
  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={[styles.sheet, { paddingHorizontal: gutter, maxWidth: Math.min(width, 900) }]}>
        <Text style={styles.title} accessibilityRole="header">Wrapped: proofs of a group’s</Text>
        <View style={styles.tabs} accessibilityRole="tablist">
          {GROUPS.map((one) => (
            <Pressable key={one.id} accessibilityRole="tab" accessibilityState={{ selected: one.id === made.id }} onPress={() => router.setParams({ group: one.id })} style={[styles.tab, one.id === made.id && styles.tabOn]}>
              <Text style={[styles.tabText, one.id === made.id && styles.tabTextOn]}>{one.id}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.about}>{made.about}</Text>
        <Text style={styles.meta}>
          {story.group.name} · {story.period.label} · {story.tier} · {story.total} done · {story.voices} of {story.members.length} ticked something · {story.story.length} told of {story.candidates.length} considered
        </Text>
        <Pressable accessibilityRole="link" onPress={() => router.push(`/group/x/wrapped?who=${made.id}` as Href)} style={styles.play}>
          <Text style={styles.playText}>Play this story</Text>
        </Pressable>
        <View style={styles.tabs}>
          {[...(story.tier === 'empty' ? ['bare'] : ['cover', 'finale']), 'notyet', 'closed', 'unread'].map((card) => (
            <Pressable key={card} accessibilityRole="link" onPress={() => open(card)} style={styles.tab}>
              <Text style={styles.tabText}>{card}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.heading} accessibilityRole="header">Every stat considered, with those told first</Text>
        {[...story.story, ...story.candidates.filter(({ chosen }) => !chosen).map(({ stat }) => stat)].map((stat, index) => (
          <Pressable key={stat.id} accessibilityRole="link" onPress={() => open(stat.kind)} style={styles.row}>
            <Text style={styles.lead}>{index < story.story.length ? index + 1 : '·'}</Text>
            <View style={styles.body}>
              <Text style={styles.headline}>{stat.headline}</Text>
              <Text style={styles.said}>{stat.line}</Text>
              <Text style={styles.small}>{stat.kind} · {stat.act} · {stat.score.toFixed(2)}</Text>
              <Text style={styles.small}>Read aloud: {stat.spoken}</Text>
            </View>
          </Pressable>
        ))}

        <Text style={styles.heading} accessibilityRole="header">On the picture</Text>
        <View style={styles.lines}>
          {story.summary.lines.map((line, index) => <Text key={index} style={styles.line}>{line || ' '}</Text>)}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
