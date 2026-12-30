import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { font } from '@/theme/fonts';

import { useLayout } from '../layout';
import { TextButton } from '../sketch/buttons';
import { colors } from '../tokens';
import { BackBar } from './BackBar';
import { ENVELOPE, EnvelopeBack, EnvelopePocket } from './Envelope';
import { Thumbprint } from './Thumbprint';
import { tintOf } from './tints';
import { capital, inSentence, possessive } from './words';

/**
 * Between turns: nothing of the last person's answers is on the screen, only
 * their sealed envelope, until the next person says it is them.
 */
export function Curtain({ names, next, onReady, onLeave, width }: {
  names: string[];
  /** Whose turn it is now. Everyone before them has sealed theirs. */
  next: number;
  onReady: () => void;
  onLeave: () => void;
  width: number;
}) {
  const { size, height } = useLayout();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const regular = size === 'regular';
  const name = names[next];
  const tint = tintOf(next);
  const done = names.slice(0, next);
  const envelopeW = Math.min(regular ? 240 : height < 620 ? 118 : 178, width * 0.52);
  const who = done.length === 1 ? capital(possessive(done[0])) : `The first ${done.length === 2 ? 'two' : 'three'}`;
  return (
    <View style={[styles.fill, { width }]}>
      <BackBar label="Stop choosing" onPress={onLeave} />
      <View style={[styles.middle, { paddingBottom: insets.bottom + (regular ? 90 : 28), gap: height < 620 ? 8 : 18 }]}>
        <View style={{ height: envelopeW * ENVELOPE + (done.length - 1) * 16, width: envelopeW }}>
          {done.map((one, index) => (
            <Animated.View
              key={one}
              entering={reduced || index < done.length - 1 ? undefined : FadeInDown.duration(280)}
              style={[styles.sealed, { top: index * 16, transform: [{ rotate: `${[-4, 3, -2][index]}deg` }] }]}>
              <Sealed name={one} place={index} width={envelopeW} />
            </Animated.View>
          ))}
        </View>
        <View style={styles.words} accessibilityLiveRegion="polite">
          <Text style={styles.small} maxFontSizeMultiplier={1.3}>
            {who} {done.length === 1 ? 'envelope is' : 'envelopes are'} sealed.
          </Text>
          <Text
            style={[styles.big, regular && styles.bigger, height < 620 && styles.lesser]}
            accessibilityRole="header"
            maxFontSizeMultiplier={1.25}>
            {name === 'You' ? 'Your turn. Take the phone' : `Pass the phone to ${inSentence(name)}`}
          </Text>
        </View>
        <Animated.View entering={reduced ? undefined : FadeIn.delay(180).duration(240)} style={styles.thumb}>
          <Thumbprint
            colour={tint.leather}
            size={height < 620 ? 96 : regular ? 170 : 134}
            label={`I am ${inSentence(name)}, and nobody is looking. Press and hold to start`}
            onDone={onReady}
          />
          <Text style={styles.hint} maxFontSizeMultiplier={1.3}>
            {capital(inSentence(name))}: hold your thumb here when nobody is looking
          </Text>
          <TextButton
            label="Or tap here to start"
            accessibilityLabel={`Start ${possessive(name)} turn without holding`}
            onPress={onReady}
            style={styles.tap}
          />
        </Animated.View>
      </View>
    </View>
  );
}

/** Somebody's envelope, shut and sealed. */
export function Sealed({ name, place, width }: { name: string; place: number; width: number }) {
  const open = useSharedValue(0);
  const sealed = useSharedValue(1);
  const tint = tintOf(place);
  return (
    <View>
      <EnvelopeBack width={width} tint={tint} open={open} />
      <View style={StyleSheet.absoluteFill}>
        <EnvelopePocket width={width} tint={tint} open={open} name={name} sealed={sealed} hideName />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 26 },
  sealed: { position: 'absolute', left: 0 },
  words: { alignItems: 'center', gap: 4, marginTop: 16 },
  small: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 21, color: '#3D3A33', textAlign: 'center' },
  big: {
    maxWidth: 460,
    fontFamily: font.inter.bold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -1.1,
    color: colors.ink,
    textAlign: 'center',
  },
  bigger: { fontSize: 46, lineHeight: 53, letterSpacing: -1.8 },
  lesser: { fontSize: 25, lineHeight: 30 },
  thumb: { alignItems: 'center', gap: 8 },
  hint: { maxWidth: 260, fontFamily: font.inter.medium, fontSize: 15, lineHeight: 21, color: colors.ink, textAlign: 'center' },
  tap: { alignSelf: 'center' },
});
