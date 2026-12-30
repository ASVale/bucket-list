import { useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { awardById, badgeById, nextUp, remainingText, type NextStep } from '@/core/rewards';
import { haptic } from '@/forms/shared/haptics';
import { useRewards } from '@/state/rewards';
import { font } from '@/theme/fonts';

import { LevelObject } from '../rewards/art';
import { Ruler } from '../rewards/Ruler';
import { Trophy } from '../rewards/Trophy';
import { levelKey, progressText, trophyPath } from '../rewards/words';
import { colors, space } from '../tokens';
import { sage } from './look';

export const stepPath = ({ kind, refId }: NextStep) => trophyPath(kind === 'level' ? levelKey(Number(refId)) : refId) as Href;

/** The three things nearest to being theirs, each with its own ruler. */
export function NextUp() {
  const router = useRouter();
  const state = useRewards();
  const steps = useMemo(() => nextUp(state, 3), [state]);
  return (
    <View style={styles.stack}>
      {steps.map((step, index) => {
        const measure = (step.kind === 'badge' ? badgeById(step.refId) : awardById(step.refId))?.measure;
        const reached = step.kind === 'badge' && (step.tier ?? 1) > 1;
        return (
          <Pressable
            key={`${step.kind}${step.refId}`}
            accessibilityRole="button"
            accessibilityLabel={`${step.name}. ${step.how} ${remainingText(step)}`}
            onPress={() => {
              haptic.tap();
              router.push(stepPath(step));
            }}
            style={({ pressed }) => [
              styles.card,
              { transform: [{ rotate: `${[-0.5, 0.45, -0.3][index]}deg` }, { translateY: pressed ? 2 : 0 }], marginLeft: index === 1 ? 6 : 0, marginRight: index === 1 ? 0 : 6 },
            ]}>
            {step.kind === 'level' ? (
              <LevelObject level={Number(step.refId)} size={66} inked={Math.max(0.05, step.fraction)} />
            ) : (
              // The tier already held, or bare board if there is none yet.
              <Trophy kind={step.kind} refId={step.refId} tier={reached ? step.tier! - 1 : 1} size={66} earned={reached} />
            )}
            <View style={styles.text}>
              <Text style={styles.name}>{step.name}</Text>
              <Text style={styles.how}>{step.how}</Text>
              {/* Nothing to measure when once is enough. */}
              {step.goal > 1 ? <View style={styles.ruler}><Ruler value={step.value} goal={step.goal} /></View> : null}
              <Text style={styles.left}>
                {measure && step.goal > 1 ? `${progressText(measure, step.value, step.goal)}. ` : ''}
                <Text style={styles.leftStrong}>{remainingText(step)}</Text>
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 10 },
  card: { flexDirection: 'row', gap: space.md, alignItems: 'center', backgroundColor: colors.card, borderRadius: 3, padding: space.md, boxShadow: `1px 4px 9px ${sage.shadow}` },
  text: { flex: 1, minWidth: 0 },
  name: { fontFamily: font.inter.semibold, fontSize: 16.5, lineHeight: 22, color: colors.ink },
  how: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 19, color: colors.pencil },
  ruler: { marginTop: 12 },
  left: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 17, color: colors.pencil, marginTop: 6 },
  leftStrong: { fontFamily: font.mono.bold, color: colors.ink },
});
