import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { wordsFor } from '@/forms/words';
import { font } from '@/theme/fonts';

import { artUnit, useLettering } from '../art/Words';
import { setName, textFact } from '../format';
import type { MiniatureProps } from '../types';

const SHIELD = { whole: 'M4 4H82V54Q82 80 43 97Q4 80 4 54Z', part: 'M4 4H43V97Q4 80 4 54Z', shine: 'M14 12H34L20 60Q14 54 14 46Z' };
/** What an album that is not of football has (`src/forms/sticker-album/crest.ts`): a rim, and a face inside it. */
const MEDAL = {
  whole: 'M43 9A41 41 0 0 1 43 91A41 41 0 0 1 43 9Z',
  part: 'M43 18A32 32 0 0 1 43 82A32 32 0 0 1 43 18Z',
  shine: 'M13 40A32 32 0 0 1 60 23C44 24 24 36 15 60A32 32 0 0 1 13 40Z',
};

/**
 * Football grounds: a foil sticker in its album slot, wearing the colours of
 * the last one got. Any other album has a medal on it. Held down, it peels up
 * off the page.
 */
export function StickerMiniature({ collection, latest, ours, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const u = artUnit(width, height);
  const cardH = height - 8;
  const cardW = Math.min(width - 12, cardH);
  const football = wordsFor(collection, 'sticker-album').home;
  const badge = football ? SHIELD : MEDAL;
  const a = football ? (textFact(latest, 'colourA') ?? '#1D4ED8') : '#1D2B53';
  const b = football ? (textFact(latest, 'colourB') ?? '#F3F3F3') : '#E9B949';
  const name = setName(collection.title, { width: cardW - 22 * u, height: cardH * 0.48, ratio: 0.53, leading: 1.02, min: 10, max: 34 * u * k, lines: 4, fewer: 0.88 });
  const shieldH = Math.min(cardH * 0.46, cardH - 24 * u - name.lines * name.size * 1.02);

  const sticker = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${-3 - press.get() * 6}deg` },
      { translateX: press.get() * 5 },
      { translateY: press.get() * -7 },
      { scale: 1 + press.get() * 0.03 },
    ],
  }));

  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[styles.slot, { width: cardW, height: cardH }]} />
      <Animated.View style={[styles.sticker, { width: cardW, height: cardH }, ours && styles.gold, sticker]}>
        <LinearGradient
          colors={['#FFD9F0', '#FFF3B0', '#B8F5E0', '#B9D4FF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.foil}>
          <Svg width={shieldH * 0.86} height={shieldH} viewBox="0 0 86 100">
            <Path d={badge.whole} fill={b} />
            <Path d={badge.part} fill={a} />
            <Path d={badge.whole} fill="none" stroke="#FFFFFF" strokeWidth={6} />
            <Path d={badge.whole} fill="none" stroke="#1B1B1B" strokeWidth={2} />
            <Path d={badge.shine} fill="#FFFFFF" opacity={0.22} />
          </Svg>
          <Text allowFontScaling={false} style={[styles.title, { fontSize: name.size, lineHeight: name.size * (name.lines > 1 ? 1.02 : 1.2) }]} numberOfLines={4}>
            {name.text}
          </Text>
        </LinearGradient>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: {
    position: 'absolute',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#A39B85',
    borderRadius: 5,
    backgroundColor: '#EFEBDD',
    transform: [{ rotate: '1.5deg' }],
  },
  sticker: {
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    padding: 5,
    transformOrigin: 'right bottom',
    boxShadow: '3px 8px 12px rgba(40,30,10,0.32)',
  },
  // A gold edge in place of the white one.
  gold: { backgroundColor: '#FFD25E' },
  foil: { flex: 1, borderRadius: 3, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  title: {
    fontFamily: font.outfit.extrabold,
    color: '#1B1B1B',
    letterSpacing: -0.5,
    textAlign: 'center',
    transform: [{ skewX: '-9deg' }],
    marginTop: 3,
  },
});
