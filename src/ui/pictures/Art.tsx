import { Image, StyleSheet, View } from 'react-native';

import type { Artwork } from './useArtwork';

/**
 * A picture filling a space, and nothing else: whatever it is printed on goes
 * over it. Decorative, so what holds it says whose picture it is.
 */
export function Art({ art, width, height, contain = false }: {
  art: Artwork;
  width: number;
  height: number;
  /** All of it, with room round it. For artwork with a shape of its own. */
  contain?: boolean;
}) {
  const { source, cut } = art;
  if (!cut) {
    return (
      <Image
        source={source}
        resizeMode={contain ? 'contain' : 'cover'}
        fadeDuration={0}
        style={{ width, height }}
        accessible={false}
        aria-hidden
      />
    );
  }
  // The square that was cut covers the space, as the finished picture will.
  const size = Math.max(width, height);
  const scale = size / (cut.crop.side * Math.min(cut.width, cut.height));
  return (
    <View style={[styles.window, { width, height }]} aria-hidden>
      <Image
        source={source}
        fadeDuration={0}
        accessible={false}
        style={{
          position: 'absolute',
          width: cut.width * scale,
          height: cut.height * scale,
          left: (width - size) / 2 - cut.crop.x * cut.width * scale,
          top: (height - size) / 2 - cut.crop.y * cut.height * scale,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ window: { overflow: 'hidden' } });
