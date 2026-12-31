import { Image, StyleSheet, View } from 'react-native';

import type { ItemPicture } from '@/core';

import { usePictureUri } from '../pictures/useArtwork';

/** A picture of the person's own, filling a space. Whatever holds it says whose it is. */
export function Photo({ picture, width, height }: { picture: ItemPicture; width: number; height: number }) {
  const uri = usePictureUri(picture, 'whole');
  return (
    <View style={[styles.window, { width, height }]} aria-hidden>
      {uri ? <Image source={{ uri }} resizeMode="cover" fadeDuration={0} accessible={false} style={{ width, height }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ window: { backgroundColor: '#CBD8CF', overflow: 'hidden' } });
