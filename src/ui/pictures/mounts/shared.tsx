import { StyleSheet, View } from 'react-native';

import type { ItemView } from '@/core';

import { Words } from '../../launcher/art/Words';
import { setName } from '../../launcher/format';
import { Art } from '../Art';
import type { Artwork } from '../useArtwork';

export interface MountProps {
  item: ItemView;
  /** Null for the moment it takes to find it: the mount waits with its window empty. */
  art: Artwork | null;
  width: number;
  height: number;
  /** Too small for the small print. */
  small: boolean;
}

/** The photograph, always the whole square that was cut unless what it lies in is round. */
export function Photo({ art, size, left, top, round = false, turn = 0, border = 0 }: {
  art: Artwork | null;
  size: number;
  left: number;
  top: number;
  round?: boolean;
  turn?: number;
  /** White paper round it, outside `size`. */
  border?: number;
}) {
  const radius = round ? size / 2 : 0;
  return (
    <View
      style={[
        { position: 'absolute', left: left - border, top: top - border, padding: border, transform: [{ rotate: `${turn}deg` }] },
        border ? styles.print : null,
      ]}>
      <View style={{ width: size, height: size, borderRadius: radius, overflow: 'hidden', backgroundColor: '#CFC8B8' }}>
        {art ? <Art art={art} width={size} height={size} /> : null}
        <View pointerEvents="none" style={[styles.edge, { borderRadius: radius }]} />
      </View>
    </View>
  );
}

/** The thing's name, as large as the space it is given lets it be. */
export function Name({ text, face, colour, box, ratio, min, max, lines = 2, caps = false, align = 'center' }: {
  text: string;
  face: string;
  colour: string;
  box: { left: number; top: number; width: number; height: number };
  /** How wide a letter of this face is, as a share of its size. */
  ratio: number;
  min: number;
  max: number;
  lines?: number;
  caps?: boolean;
  align?: 'left' | 'center';
}) {
  const name = setName(text, { width: box.width, height: box.height, ratio, leading: 1.06, min, max, lines });
  return (
    <View style={[styles.name, box]}>
      <Words face={face} size={name.size} colour={colour} leading={1.06} lines={lines} caps={caps} align={align}>{name.text}</Words>
    </View>
  );
}

const styles = StyleSheet.create({
  print: { backgroundColor: '#FDFCF8', boxShadow: '1px 3px 5px rgba(20,14,6,0.4)' },
  edge: { ...StyleSheet.absoluteFill, boxShadow: 'inset 0px 0px 0px 0.6px rgba(30,20,6,0.45)' },
  name: { position: 'absolute', justifyContent: 'center' },
});
