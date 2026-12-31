import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ItemPicture } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { HAND_ROOM } from '../launcher/format';
import { colors } from '../tokens';
import { Art } from './Art';
import { usePictureUri } from './useArtwork';

/** A small square photograph with a white border, as it comes from the chemist's. */
export function Print({ picture, size, caption, tilt = 0, label, onPress }: {
  picture: ItemPicture;
  /** Of the picture; the border is extra. */
  size: number;
  /** Written on the border underneath. */
  caption?: string;
  tilt?: number;
  /** Spoken. Without it the print is decoration, and whatever it is beside must say so. */
  label?: string;
  onPress?: () => void;
}) {
  const uri = usePictureUri(picture);
  const border = Math.max(2, Math.round(size * 0.06));
  const inside = (
    <>
      <View style={[styles.window, { width: size, height: size }]}>
        {uri ? <Art art={{ source: { uri } }} width={size} height={size} /> : null}
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(255,255,255,0.22)', 'rgba(255,255,255,0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.5, y: 0.5 }}
          style={styles.gloss}
        />
      </View>
      {caption ? (
        <Text numberOfLines={1} maxFontSizeMultiplier={PLAIN} style={[styles.caption, { width: size }]}>
          {caption}
        </Text>
      ) : null}
    </>
  );
  const style = [styles.print, { padding: border, paddingBottom: caption ? 1 : border, transform: [{ rotate: `${tilt}deg` }] }];
  if (!onPress) {
    return (
      <View style={style} accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label} aria-hidden={!label}>
        {inside}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [style, pressed && { opacity: 0.75 }]}>
      {inside}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  print: { backgroundColor: '#FDFCF8', borderRadius: 1.5, boxShadow: '1px 2px 5px rgba(50,40,20,0.32), 0px 0px 0.5px rgba(50,40,20,0.6)' },
  window: { backgroundColor: '#D9D3C5', overflow: 'hidden' },
  // The paper has a little shine, from the top left like all the light in the app.
  gloss: {
    ...StyleSheet.absoluteFill,
    boxShadow: 'inset 0px 0px 0px 0.5px rgba(40,30,10,0.35)',
  },
  caption: { fontFamily: font.caveat.bold, fontSize: 17, lineHeight: 22, color: colors.ink, textAlign: 'center', paddingHorizontal: HAND_ROOM },
});
