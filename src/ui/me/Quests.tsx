import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { POINTS } from '@/core/rewards';
import { haptic } from '@/forms/shared/haptics';
import { useWeeklyQuests, type QuestView } from '@/state/rewards';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';

import { PencilTick } from '../social/bits';
import { Sketch } from '../sketch/Sketch';
import { colors, space } from '../tokens';
import { sage } from './look';

const PAPER = ['#FFF6D8', '#FDE9E4', '#E6F1F4'] as const;
const PIN = ['#C93A3F', '#2F5D9B', '#2F7D5B'] as const;

/** Where to go to get on with it. */
function placeFor({ kind, collectionId }: QuestView): string {
  if (kind === 'create-list') return '/new';
  if (kind === 'save-list') return '/discover';
  return collectionId && useStore.getState().lists[collectionId] ? `/list/${collectionId}` : '/';
}

/** This week's three, each on its own slip with a drawing pin through it. */
export function Quests({ side = false }: { side?: boolean }) {
  const router = useRouter();
  const quests = useWeeklyQuests();
  if (quests.length === 0) {
    return <Text style={styles.none}>There will be three small suggestions here once your lists have loaded.</Text>;
  }
  return (
    <View style={[styles.stack, side && styles.side]}>
      {quests.map((quest, index) => {
        const { value, goal, done } = quest.progress;
        return (
          <Pressable
            key={quest.id}
            accessibilityRole="button"
            accessibilityLabel={`${quest.text} ${done ? 'Done' : goal > 1 ? `${value} of ${goal} so far` : 'Not done yet'}`}
            accessibilityHint={done ? undefined : 'Goes to where you can do it'}
            onPress={() => {
              haptic.tap();
              router.push(placeFor(quest) as Href);
            }}
            style={({ pressed }) => [
              styles.slip,
              side && styles.slipSide,
              { backgroundColor: PAPER[index % 3], transform: [{ rotate: `${[-0.7, 0.6, -0.4][index % 3]}deg` }, { translateY: pressed ? 2 : 0 }] },
            ]}>
            <View style={[styles.pin, { backgroundColor: PIN[index % 3] }]}><View style={styles.glint} /></View>
            <View style={styles.boxes}>
              {Array.from({ length: Math.min(goal, 5) }, (_, i) => (
                <View key={i} style={styles.box}>
                  <Sketch mark="box" color={colors.ink} strokeWidth={1.4} seed={i + index * 4 + 2} />
                  {i < value ? <View style={styles.tick}><PencilTick size={27} /></View> : null}
                </View>
              ))}
            </View>
            <Text style={[styles.text, done && styles.done]}>{quest.text}</Text>
            <Text style={styles.points}>{done ? `Done. ${POINTS.quest} points.` : `${POINTS.quest} points`}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  none: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: sage.pencil },
  stack: { gap: space.md, paddingTop: 6 },
  side: { flexDirection: 'row' },
  slip: { paddingTop: 20, paddingBottom: space.md, paddingHorizontal: space.lg, borderRadius: 2, boxShadow: `1px 4px 8px ${sage.shadow}` },
  slipSide: { flex: 1 },
  pin: { position: 'absolute', top: -6, alignSelf: 'center', width: 17, height: 17, borderRadius: 9, boxShadow: '2px 4px 4px rgba(30,30,10,0.4)' },
  glint: { position: 'absolute', left: 4, top: 3, width: 5, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.7)' },
  boxes: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  box: { width: 25, height: 25 },
  tick: { position: 'absolute', left: 2, top: -5 },
  text: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  done: { textDecorationLine: 'line-through', textDecorationColor: colors.tickGreen },
  points: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 18, color: '#5E594F', marginTop: 2 },
});
