import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { useRewards } from '@/state/rewards';
import { font } from '@/theme/fonts';

import { LevelObject } from '../rewards/art';
import { levelKey, trophyPath } from '../rewards/words';
import { colors, space } from '../tokens';
import { sage } from './look';

/**
 * How far along they are: what the collection is kept in now, and the next
 * thing, being inked in from the foot up as the points come.
 */
export function KeptIn({ width }: { width: number }) {
  const router = useRouter();
  const level = useRewards((state) => state.level);
  const size = Math.min(128, (width - 60) / 2);
  const { next } = level;
  const left = level.span - level.into;
  const open = (n: number) => () => {
    haptic.tap();
    router.push(trophyPath(levelKey(n)) as Href);
  };
  return (
    <View>
      <View style={styles.pair}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Now: ${level.name}, level ${level.level}`} onPress={open(level.level)} style={styles.one}>
          <LevelObject level={level.level} size={size} />
          <Text style={styles.name}>{level.name}</Text>
          <Text style={styles.when}>now</Text>
        </Pressable>
        {next ? (
          <>
            <Svg width={34} height={26} style={{ marginTop: size / 2 - 10 }}>
              <Path d="M2 15Q14 8 30 13M22 6L31 13L23 21" fill="none" stroke={sage.pencil} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Next: ${next.name}. ${left} points to go`}
              onPress={open(next.level)}
              style={styles.one}>
              <LevelObject level={next.level} size={size} inked={Math.min(0.96, level.fraction)} />
              <Text style={styles.name}>{next.name}</Text>
              <Text style={styles.when}>{left === 1 ? '1 point to go' : `${left.toLocaleString('en-GB')} points to go`}</Text>
            </Pressable>
          </>
        ) : null}
      </View>
      <Text style={styles.line}>{level.line}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', justifyContent: 'space-between' },
  one: { flex: 1, alignItems: 'center' },
  name: { fontFamily: font.inter.semibold, fontSize: 15.5, lineHeight: 21, color: colors.ink, textAlign: 'center', marginTop: space.sm },
  when: { fontFamily: font.mono.medium, fontSize: 12.5, lineHeight: 18, color: sage.pencil, textAlign: 'center' },
  line: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: sage.pencil, marginTop: space.md },
});
