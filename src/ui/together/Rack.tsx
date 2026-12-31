import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import { font } from '@/theme/fonts';

import { HAND_ROOM } from '../launcher/format';
import { Sketch } from '../sketch/Sketch';
import { colors } from '../tokens';
import { Sealed } from './Curtain';
import { ENVELOPE } from './Envelope';
import { PENCIL, tintOf } from './tints';
import { capital, inSentence } from './words';
import { Lined } from '../Lined';

export const RACK_WIDTH = 260;

/**
 * iPad on its side: who is choosing, down the left. An envelope appears against
 * each name as it is sealed.
 */
export function Rack({ title, names, turn }: { title: string; names: string[]; turn: number }) {
  const reduced = useReducedMotion();
  return (
    <View style={styles.rack}>
      <Lined style={styles.list} numberOfLines={2}>
        {title}
      </Lined>
      <Text style={styles.title}>Pick together</Text>
      <View style={styles.people}>
        {names.map((name, at) => {
          const sealed = at < turn;
          const now = at === turn;
          return (
            <View key={name} accessible accessibilityLabel={`${name}: ${sealed ? 'sealed' : now ? 'choosing now' : 'still to choose'}`}>
              <View style={styles.nameRow}>
                {now ? <Sketch mark="swipe" color={colors.highlighter} seed={at + 2} style={styles.swipe} /> : null}
                <Lined style={styles.name} numberOfLines={1}>
                  {capital(inSentence(name))}
                </Lined>
              </View>
              <View style={[styles.place, { height: PLACE * ENVELOPE }]}>
                {sealed ? (
                  <Animated.View entering={reduced ? undefined : FadeIn.duration(260)} style={{ transform: [{ rotate: `${at % 2 ? 2 : -2}deg` }] }}>
                    <Sealed name={name} place={at} width={PLACE} />
                  </Animated.View>
                ) : (
                  <View style={[styles.gap, { backgroundColor: now ? tintOf(at).envelope : 'transparent' }]}>
                    <Sketch mark="box" dashed color={PENCIL} strokeWidth={1.1} seed={at + 5} />
                    <Text style={styles.gapText}>{now ? 'Choosing now' : 'Still to choose'}</Text>
                  </View>
                )}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const PLACE = 148;

const styles = StyleSheet.create({
  rack: { width: RACK_WIDTH, paddingLeft: 52, paddingTop: 96, paddingBottom: 110 },
  list: { fontFamily: font.mono.medium, fontSize: 13, lineHeight: 18, color: PENCIL },
  title: { fontFamily: font.inter.bold, fontSize: 25, lineHeight: 32, letterSpacing: -0.8, color: colors.ink, marginBottom: 20 },
  people: { gap: 16 },
  nameRow: { alignSelf: 'flex-start', marginLeft: -8, paddingHorizontal: 8 },
  swipe: { top: 5, bottom: 4 },
  name: { fontFamily: font.caveat.bold, fontSize: 25, lineHeight: 32, color: colors.ink, paddingHorizontal: HAND_ROOM },
  place: { width: PLACE, marginTop: 2 },
  gap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  gapText: { fontFamily: font.inter.medium, fontSize: 13, color: PENCIL },
});
