import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { SENTIMENTS, type Sentiment, type Wording } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { Sketch } from '../sketch/Sketch';
import { colors } from '../tokens';
import { sentimentWords } from './words';

/** Pencil doodles, each drawn in a 48 × 40 box. */
const DOODLES: Record<Sentiment, string> = {
  // A heart gone over twice.
  loved:
    'M24 34C14 27 7 20 8 12C9 5 19 4 24 13C28 3 39 4 40 12C41 20 33 28 23 35M12 11C14 8 18 9 20 12M26 30C32 25 37 20 37 14',
  // A big easy tick with a tail.
  liked: 'M9 22C13 25 16 29 18 33C22 22 30 11 41 5M11 23C14 26 16 28 18 31',
  // A flat, so-so wave.
  meh: 'M6 21C10 14 15 14 19 20C23 27 28 27 32 20C35 15 39 15 42 18',
};

/** "How was it?": three doodled answers; the chosen one gets ringed. */
export function SentimentStep(props: {
  wording: Wording;
  current: Sentiment | undefined;
  onChoose: (sentiment: Sentiment) => void;
}) {
  const { wording, current, onChoose } = props;
  const words = sentimentWords(wording);
  return (
    <View style={styles.row}>
      {SENTIMENTS.map((sentiment, index) => {
        const on = sentiment === current;
        return (
          <Pressable
            key={sentiment}
            accessibilityRole="button"
            accessibilityLabel={`${words[sentiment].label}: ${words[sentiment].detail}`}
            aria-selected={on}
            onPress={() => {
              haptic.tap();
              onChoose(sentiment);
            }}
            style={({ pressed }) => [
              styles.option,
              { transform: [{ rotate: `${[-1.5, 1, -0.5][index]}deg` }, { scale: pressed ? 0.94 : 1 }] },
            ]}>
            {({ pressed }) => (
              <>
                <View style={styles.doodle}>
                  {on || pressed ? (
                    <Sketch mark="swipe" color={colors.highlighter} seed={index + 2} style={styles.swipe} />
                  ) : null}
                  <View>
                    <Svg width={57} height={48} viewBox="0 0 48 40">
                      <Path
                        d={DOODLES[sentiment]}
                        fill="none"
                        stroke={colors.ink}
                        strokeWidth={2.1}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </Svg>
                  </View>
                </View>
                <Text style={styles.label}>{words[sentiment].label}</Text>
                <Text style={styles.detail}>{words[sentiment].detail}</Text>
                {on ? (
                  <Sketch
                    mark="ring"
                    color={colors.ink}
                    strokeWidth={2}
                    seed={index + 5}
                    drawAfter={0}
                    style={styles.ring}
                  />
                ) : null}
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', marginLeft: -8, marginRight: -10, gap: 2, marginBottom: 8 },
  option: { flex: 1, minHeight: 128, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 4 },
  doodle: { width: 60, height: 50, alignItems: 'center', justifyContent: 'center' },
  swipe: { top: 12, bottom: 6, left: -6, right: -6 },
  label: { fontFamily: font.inter.semibold, fontSize: 15, color: colors.ink, marginTop: 4 },
  detail: {
    fontFamily: font.inter.regular,
    fontSize: 12,
    lineHeight: 15,
    color: colors.pencil,
    textAlign: 'center',
    marginTop: 2,
  },
  ring: { left: -9, right: -9, top: -4, bottom: -12 },
});
