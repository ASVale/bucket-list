import { StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Sketch } from '../sketch/Sketch';
import { useWordSize } from '../sketch/useWordSize';
import { colors } from '../tokens';
import { ordinal } from './words';

const SHOWN = 5;

/** Where an item stands in the queue (or on the shortlist): a hand of cards with this one marked. */
export function QueueStrip({ rank, total, where = 'in the queue' }: { rank: number; total: number; where?: string }) {
  const { scale, large } = useWordSize();
  const first = rank === 1;
  // Slide the window so this card is always one of those shown.
  const start = Math.max(1, Math.min(rank - 2, total - SHOWN + 1));
  const places = Array.from({ length: Math.min(SHOWN, total) }, (_, index) => start + index);
  return (
    <View accessible accessibilityLabel={first ? 'Next up' : `${ordinal(rank)} ${where}`}>
      <View style={[styles.sentence, large && styles.wrap]}>
        {first ? <Sketch mark="swipe" color={colors.highlighter} seed={5} style={styles.swipe} /> : null}
        <Text maxFontSizeMultiplier={PLAIN} style={styles.big}>{first ? 'Next up' : ordinal(rank)}</Text>
        {first ? null : <Text maxFontSizeMultiplier={PLAIN} style={styles.rest}>{where}</Text>}
      </View>
      <View style={[styles.cards, large && styles.wrap]}>
        {start > 1 ? <Text maxFontSizeMultiplier={PLAIN} style={styles.more}>…</Text> : null}
        {places.map((place) => {
          const here = place === rank;
          return (
            <View
              key={place}
              style={[
                styles.card,
                // Three figures in big print want a wider card.
                place > 99 && { width: 38 + 14 * (scale - 1) },
                { transform: [{ rotate: `${((place * 37) % 7) - 3}deg` }, { translateY: here ? -5 : 0 }] },
                here && styles.here,
              ]}>
              <Text maxFontSizeMultiplier={PLAIN} style={[styles.place, here && styles.placeHere]}>{place}</Text>
            </View>
          );
        })}
        {start + SHOWN - 1 < total ? <Text maxFontSizeMultiplier={PLAIN} style={styles.more}>…</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sentence: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    alignSelf: 'flex-start',
    paddingRight: 8,
  },
  swipe: { left: -5, top: 12, bottom: 2 },
  big: { fontFamily: font.mono.bold, fontSize: 32, letterSpacing: -1.5, color: colors.ink },
  rest: { fontFamily: font.inter.regular, fontSize: 16, color: colors.pencil },
  wrap: { flexWrap: 'wrap', rowGap: 8 },
  cards: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 12 },
  card: {
    width: 38,
    height: 48,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: colors.faint,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '1px 2px 4px rgba(60,48,24,0.12)',
  },
  here: { backgroundColor: colors.highlighter, borderColor: colors.ink },
  place: { fontFamily: font.mono.regular, fontSize: 13, color: colors.pencil },
  placeHere: { fontFamily: font.mono.bold, color: colors.ink },
  more: { fontFamily: font.mono.regular, fontSize: 16, color: colors.pencil, paddingHorizontal: 2 },
});
