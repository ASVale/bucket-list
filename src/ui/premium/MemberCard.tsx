import { useEffect } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';

import type { Entitlements } from '@/core/entitlements';
import { dayMonthYear, stamp } from '@/forms/shared/dates';
import { font } from '@/theme/fonts';
import { grown, PLAIN } from '@/ui/a11y/textScale';

import { Sketch } from '../sketch/Sketch';
import { MEMBERSHIP } from './copy';
import { Guilloche } from './drawings';

const CARD = '#1E4D43';
const LINE = '#F3E7C6';

/** The membership card, stamped when it is handed over. */
export function MemberCard({ entitlements, width }: { entitlements: Entitlements; width: number }) {
  const preview = entitlements.source === 'preview';
  const reduced = useReducedMotion();
  const down = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    down.set(reduced ? 1 : withDelay(350, withSpring(1, { damping: 13, stiffness: 210 })));
  }, [down, reduced]);
  const stamped = useAnimatedStyle(() => ({
    opacity: Math.min(1, down.get() * 2),
    transform: [{ rotate: '-11deg' }, { scale: 2.1 - down.get() * 1.1 }],
  }));

  const since = dayMonthYear(entitlements.since ?? undefined);
  // Deeper for larger words, with the stamp clear above the date.
  const bigger = grown(useWindowDimensions().fontScale, PLAIN) - 1;
  const lead = preview ? 'Preview since' : 'Member since';
  return (
    <View
      accessible
      accessibilityLabel={`${MEMBERSHIP} membership card${entitlements.tier === 'for-two' ? ', admits two' : ''}. ${lead} ${since}.`}
      style={[styles.card, { width, height: width / 1.55 + bigger * 170 }]}>
      <View style={styles.engraving}>
        <Guilloche size={width * 0.92} color={LINE} opacity={0.3} />
      </View>
      <View style={styles.keyline} />
      <Text style={[styles.name, { fontSize: width * 0.125, lineHeight: width * 0.135 }]} maxFontSizeMultiplier={1}>
        {MEMBERSHIP}
      </Text>
      <Text style={styles.admits} maxFontSizeMultiplier={PLAIN}>
        {entitlements.tier === 'for-two' ? 'Two people. Every style.' : 'One person. Every style.'}
      </Text>
      <View style={styles.foot}>
        <Text style={styles.lead} maxFontSizeMultiplier={PLAIN}>
          {lead}
        </Text>
        <Text style={styles.since} maxFontSizeMultiplier={PLAIN}>
          {since}
        </Text>
      </View>
      <Animated.View style={[styles.stamp, { bottom: 24 + bigger * 100 }, stamped]}>
        <Sketch mark="box" color="#FFD9C9" strokeWidth={3} seed={6} />
        <Text style={styles.stampWord} maxFontSizeMultiplier={1}>
          {preview ? 'Preview' : 'Member'}
        </Text>
        <Text style={styles.stampDate} maxFontSizeMultiplier={1}>
          {stamp(entitlements.since ?? undefined)}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: CARD,
    borderRadius: 12,
    padding: 22,
    overflow: 'hidden',
    boxShadow: '3px 10px 20px rgba(40,30,6,0.35)',
  },
  engraving: { position: 'absolute', right: '-26%', top: '-18%' },
  keyline: {
    position: 'absolute',
    left: 8,
    right: 8,
    top: 8,
    bottom: 8,
    borderWidth: 1,
    borderColor: LINE,
    borderRadius: 7,
    opacity: 0.7,
  },
  name: { fontFamily: font.inter.bold, letterSpacing: -1.6, color: LINE },
  admits: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: LINE, marginTop: 4 },
  foot: { position: 'absolute', left: 22, bottom: 20 },
  lead: { fontFamily: font.inter.medium, fontSize: 13, lineHeight: 18, color: LINE },
  since: { fontFamily: font.mono.bold, fontSize: 16, lineHeight: 21, color: LINE },
  stamp: { position: 'absolute', right: 20, bottom: 24, paddingHorizontal: 13, paddingVertical: 7, alignItems: 'center' },
  stampWord: {
    fontFamily: font.barlow.bold,
    fontSize: 25,
    lineHeight: 27,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: '#FFD9C9',
  },
  stampDate: { fontFamily: font.mono.bold, fontSize: 11, lineHeight: 14, color: '#FFD9C9' },
});
