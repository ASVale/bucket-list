import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { Collection, FormId, ItemView } from '@/core';

import { Art } from '../pictures/Art';
import { MountedPhoto, MOUNTS, mountSize } from '../pictures/mounts';
import { usePictureUri } from '../pictures/useArtwork';
import { ItemObject } from '../together/objects/ItemObject';
import { sizeIn, type Size } from '../together/objects/shared';
import { album } from './album';

/** How far the mount shows round what is stuck on it. */
const MOUNT = 9;
const CORNER = 25;

/** These print the picture on the object itself. For the rest the photograph goes in the album, in its style's own mount if it has one. */
const PRINTS: readonly FormId[] = ['beer-mats', 'sticker-album'];
const isPhoto = (collection: Collection, item: ItemView) => !!item.picture && !PRINTS.includes(collection.formId);

/** The size it takes up, mount and all. */
export function mountedSize(collection: Collection, item: ItemView, room: Size): Size {
  const most = inner(room);
  const { width, height } = isPhoto(collection, item) ? mountSize(collection.formId, most) : sizeIn(collection.formId, most);
  return { width: width + MOUNT * 2, height: height + MOUNT * 2 };
}

const inner = ({ width, height }: Size): Size => ({ width: width - MOUNT * 2, height: height - MOUNT * 2 });

/** A thing from a list, stuck in the album by its corners. */
export function Mounted({ collection, item, room }: { collection: Collection; item: ItemView; room: Size }) {
  const { width, height } = mountedSize(collection, item, room);
  const uri = usePictureUri(item.picture);
  const art = useMemo(() => (uri ? { source: { uri } } : null), [uri]);
  return (
    <View style={{ width, height }}>
      <View style={styles.mount} />
      <View style={styles.thing}>
        {!isPhoto(collection, item) ? (
          <ItemObject collection={collection} item={item} room={inner(room)} plain />
        ) : uri !== null && MOUNTS[collection.formId] ? (
          <MountedPhoto formId={collection.formId} item={item} art={art} room={inner(room)} />
        ) : art ? (
          <Art art={art} width={width - MOUNT * 2} height={height - MOUNT * 2} />
        ) : null}
      </View>
      <Corners width={width} height={height} />
    </View>
  );
}

/** Four gummed corners, or the four that something once sat in. */
export function Corners({ width, height }: Size) {
  return (
    <View pointerEvents="none" style={styles.corners}>
      {[0, 1, 2, 3].map((at) => (
        <View
          key={at}
          style={{
            position: 'absolute',
            left: at % 2 ? width - CORNER + 3 : -3,
            top: at > 1 ? height - CORNER + 3 : -3,
            transform: [{ scaleX: at % 2 ? -1 : 1 }, { scaleY: at > 1 ? -1 : 1 }],
          }}>
          <Svg width={CORNER} height={CORNER} viewBox="0 0 25 25">
            <Path d="M1.5 2.5H25L2.5 25.5Z" fill="#000" opacity={0.3} />
            <Path d="M0 0H24L0 24Z" fill={album.corner} />
            <Path d="M3 3H16.5L3 16.5Z" fill="none" stroke="#B9AC8E" strokeWidth={0.9} />
          </Svg>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  mount: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#E9DFC8',
    boxShadow: '1px 3px 7px rgba(0,0,0,0.45)',
  },
  thing: { position: 'absolute', left: MOUNT, top: MOUNT },
  corners: { ...StyleSheet.absoluteFill },
});
