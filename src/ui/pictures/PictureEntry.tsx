import IconCamera from '@tabler/icons-react-native/IconCamera';
import IconZoomIn from '@tabler/icons-react-native/IconZoomIn';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Collection, ItemPicture, ItemView } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useSettings } from '@/state/settings';
import { useStore } from '@/state/store';
import type { ListState } from '@/state/useList';
import { font } from '@/theme/fonts';

import { Entry } from '../sheets/Sheet';
import { Sketch } from '../sketch/Sketch';
import { TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { Art } from './Art';
import { Tape } from './paint';
import { Print } from './Print';
import { usePictureUri } from './useArtwork';
import { picturePaths, pictureWords } from './words';

/** The whole picture taped to whatever it is on, as large as fits. */
export function TapedPicture({ picture, title, room, tilt = -0.8, onPress }: {
  picture: ItemPicture;
  title: string;
  /** The most it may take up, border and all. */
  room: { width: number; height: number };
  tilt?: number;
  onPress: () => void;
}) {
  const uri = usePictureUri(picture, 'whole');
  const border = 9;
  const scale = Math.min((room.width - border * 2) / picture.width, (room.height - border * 2) / picture.height);
  const width = Math.round(picture.width * scale);
  const height = Math.round(picture.height * scale);
  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel={uri === null ? `The picture of ${title} is no longer on this device` : `Picture of ${title}`}
      accessibilityHint="Opens it large"
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.taped, { padding: border, transform: [{ rotate: pressed ? '0deg' : `${tilt}deg` }] }]}>
      <View style={[styles.window, { width, height }]}>
        {uri ? <Art art={{ source: { uri } }} width={width} height={height} /> : null}
        {uri === null ? <Text style={styles.gone}>This picture is no longer on this device.</Text> : null}
      </View>
      {uri ? (
        <View style={styles.glass}>
          <IconZoomIn size={17} color="#FFFFFF" strokeWidth={2.2} />
        </View>
      ) : null}
      <Tape />
    </Pressable>
  );
}

/** On an item's card: its picture, large, or the place for one. */
export function PictureEntry({ collection, item }: { collection: Collection; item: ItemView }) {
  const router = useRouter();
  const [width, setWidth] = useState(0);
  const to = picturePaths(collection.id, item.id);
  const words = pictureWords(collection, item);
  const edit = () => router.push(to.edit as Href);
  return (
    <Entry>
      <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
        {item.picture ? (
          <View style={styles.has}>
            {width > 0 ? (
              <TapedPicture
                picture={item.picture}
                title={item.title}
                room={{ width: Math.min(width, 440), height: 340 }}
                onPress={() => router.push(to.view as Href)}
              />
            ) : null}
            <TextButton label="Move or change it" accessibilityLabel={`Move or change the picture of ${item.title}`} onPress={edit} />
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Give ${item.title} a picture. ${words.goes}`}
            onPress={() => {
              haptic.tap();
              edit();
            }}
            style={({ pressed }) => [styles.empty, pressed && { backgroundColor: colors.paper }]}>
            <Sketch mark="box" color={colors.pencil} strokeWidth={1.3} seed={6} dashed />
            <IconCamera size={26} color={colors.ink} strokeWidth={1.6} />
            <View style={styles.words}>
              <Text style={styles.give}>Give it a picture</Text>
              <Text style={styles.goes}>{words.goes}</Text>
            </View>
          </Pressable>
        )}
      </View>
    </Entry>
  );
}

/**
 * One line on the card that comes up when something is ticked. It is there once
 * for each item, waits for nothing, and can be switched off in Settings.
 */
export function PictureOffer({ list, item }: { list: ListState; item: ItemView }) {
  const router = useRouter();
  const { collection, tracker } = list;
  const wanted = useSettings((state) => state.offerPictures);
  // Decided as the card comes up, so that the line stays while the card does.
  const [offer] = useState(() => wanted && !item.picture && !tracker.entries[item.id]?.pictureOffered);
  useEffect(() => {
    if (offer) useStore.getState().pictureOffered(collection.id, item.id);
  }, [offer, collection.id, item.id]);
  if (!offer) return null;
  const words = pictureWords(collection, item);
  return (
    <Entry mark={item.picture ? 'done' : 'none'}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.picture ? `Picture of ${item.title}. Move or change it` : `${words.snap}. ${words.goes}`}
        onPress={() => {
          haptic.tap();
          router.push(picturePaths(collection.id, item.id).edit as Href);
        }}
        style={({ pressed }) => [styles.offer, pressed && { opacity: 0.55 }]}>
        {item.picture ? <Print picture={item.picture} size={46} tilt={-3} /> : <IconCamera size={24} color={colors.ink} strokeWidth={1.7} />}
        <View style={styles.words}>
          <Text style={[styles.give, styles.link]}>{item.picture ? 'That’s its picture' : words.snap}</Text>
          <Text style={styles.goes}>{item.picture ? 'Tap to move or change it.' : words.goes}</Text>
        </View>
      </Pressable>
    </Entry>
  );
}

const styles = StyleSheet.create({
  taped: { alignSelf: 'flex-start', backgroundColor: '#FDFCF8', boxShadow: '2px 5px 12px rgba(60,48,24,0.32), 0px 0px 1px rgba(60,48,24,0.6)' },
  window: { backgroundColor: '#D9D3C5', overflow: 'hidden', justifyContent: 'center' },
  gone: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 21, color: '#4A453B', textAlign: 'center', padding: 16 },
  glass: { position: 'absolute', right: 16, bottom: 16, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(20,18,16,0.62)' },
  has: { gap: space.sm, paddingTop: 6 },
  empty: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  words: { flex: 1, minWidth: 0 },
  give: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  link: { textDecorationLine: 'underline', textDecorationColor: colors.faint },
  goes: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
  offer: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: space.md },
});
