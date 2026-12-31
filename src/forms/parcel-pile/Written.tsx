import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';

import type { Fitted } from './hand';
import { randomFrom, hashOf } from './seed';

/** The line sits this far down its own height, so that tails are not cut. */
const LEADING = 1.02;

/**
 * Felt-tip, written and not set: words wander off the line and lean a little,
 * letters are not all one size, and the pen runs dry and is pressed again. All of
 * it goes by the words themselves, so that it is the same hand every time.
 * Already measured (`fitHand`), so it never wraps by itself. Not read out: what
 * it is written on says it.
 */
export const Written = memo(function Written({ text: { lines, size }, colour, seed = '' }: { text: Fitted; colour: string; seed?: string }) {
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {lines.map((line, row) => {
        const random = randomFrom(hashOf(`${seed}${line}${row}`));
        // A line written freehand climbs or falls, and does not start where the last one did.
        const climb = (random() - 0.55) * 1.5;
        return (
          <View key={row} style={[styles.line, { height: size * LEADING, marginLeft: row ? random() * 5 - 1 : 0, transform: [{ rotate: `${climb}deg` }] }]}>
            {line.split(' ').map((word, at) => (
              <Text
                key={at}
                allowFontScaling={false}
                style={{
                  fontFamily: font.gochi.regular,
                  fontSize: size,
                  lineHeight: size * 1.18,
                  color: colour,
                  flexShrink: 0,
                  marginRight: size * 0.24,
                  // Room for a last letter that leans out, given back beside it.
                  paddingRight: 4,
                  marginLeft: at ? -4 : 0,
                  transform: [{ translateY: (random() - 0.5) * size * 0.1 }, { rotate: `${(random() - 0.5) * 3}deg` }],
                }}>
                {letters(word, size, random)}
              </Text>
            ))}
          </View>
        );
      })}
    </View>
  );
});

function letters(word: string, size: number, random: () => number) {
  let press = 0.93 + random() * 0.07;
  return [...word].map((letter, at) => {
    press = Math.min(1, Math.max(0.86, press + (random() - 0.5) * 0.1));
    return (
      <Text key={at} allowFontScaling={false} style={{ fontSize: size * (0.965 + random() * 0.075), opacity: press }}>{letter}</Text>
    );
  });
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', transformOrigin: 'left center' },
});
