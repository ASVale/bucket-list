import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { useLettering } from '../art/Words';
import { BLANK, progressLine, setName, shortProgress, shortTitle, textFact } from '../format';
import type { MiniatureProps } from '../types';

/**
 * Football grounds: a foil sticker in its album slot, wearing the colours of
 * the last one got. Held down, it peels up off the page.
 */
export function StickerMiniature({ collection, stats, next, latest, compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const cardW = Math.min(width - (compact ? 8 : 16), height * 0.84);
  const cardH = height - 8;
  const a = textFact(latest, 'colourA') ?? '#1D4ED8';
  const b = textFact(latest, 'colourB') ?? '#F3F3F3';
  const name = setName(collection.title, {
    width: cardW - (compact ? 18 : 28), ratio: 0.51, leading: 1.06, min: compact ? 10.5 : 14, max: (compact ? 24 : 29) * k, lines: 3,
    height: cardH * (compact ? 0.34 : 0.3),
  });
  const shieldH = cardH * ((compact ? 0.42 : 0.4) - (name.lines - 1) * 0.06 - (k - 1) * 0.2);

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
      <Animated.View style={[styles.sticker, compact && styles.small, { width: cardW, height: cardH }, sticker]}>
        <LinearGradient
          colors={['#FFD9F0', '#FFF3B0', '#B8F5E0', '#B9D4FF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.foil}>
          <Svg width={shieldH * 0.86} height={shieldH} viewBox="0 0 86 100">
            <Path d="M4 4H82V54Q82 80 43 97Q4 80 4 54Z" fill={b} />
            <Path d="M4 4H43V97Q4 80 4 54Z" fill={a} />
            <Path d="M4 4H82V54Q82 80 43 97Q4 80 4 54Z" fill="none" stroke="#FFFFFF" strokeWidth={6} />
            <Path d="M4 4H82V54Q82 80 43 97Q4 80 4 54Z" fill="none" stroke="#1B1B1B" strokeWidth={2} />
            <Path d="M14 12H34L20 60Q14 54 14 46Z" fill="#FFFFFF" opacity={0.22} />
          </Svg>
          <Text allowFontScaling={false}
            style={[styles.title, { fontSize: name.size, lineHeight: name.size * (name.lines > 1 ? 1.06 : 1.2) }]}
            numberOfLines={3}>
            {name.text}
          </Text>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.progress} numberOfLines={1}>
            {compact ? shortProgress(stats) : progressLine(stats, collection.wording)}
          </Text>
        </LinearGradient>
        {compact ? null : (
          <Text maxFontSizeMultiplier={PAINTED} style={styles.next} numberOfLines={1}>
            {next ? `Next: ${shortTitle(next)}` : BLANK}
          </Text>
        )}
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
    padding: 6,
    paddingBottom: 0,
    transformOrigin: 'right bottom',
    boxShadow: '3px 8px 12px rgba(40,30,10,0.32)',
  },
  small: { padding: 5, paddingBottom: 5 },
  foil: { flex: 1, borderRadius: 3, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  title: {
    fontFamily: font.outfit.extrabold,
    color: '#1B1B1B',
    letterSpacing: -0.5,
    textAlign: 'center',
    transform: [{ skewX: '-9deg' }],
    marginTop: 3,
  },
  progress: { fontFamily: font.mono.medium, fontSize: 11.5, lineHeight: 15, color: '#1B1B1B' },
  next: {
    fontFamily: font.barlow.bold,
    fontSize: 14,
    lineHeight: 24,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    textAlign: 'center',
    color: '#1B1B1B',
  },
});
