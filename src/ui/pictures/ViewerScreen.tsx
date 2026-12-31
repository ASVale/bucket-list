import IconX from '@tabler/icons-react-native/IconX';
import IconZoomIn from '@tabler/icons-react-native/IconZoomIn';
import IconZoomOut from '@tabler/icons-react-native/IconZoomOut';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ComponentType } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { isExamplePicture, visitsOf, type ItemPicture } from '@/core';
import { dayMonthYear } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import { getCollection, useStore } from '@/state/store';
import { useItem } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { MissingCard } from '../sheets/MissingCard';
import { useCloseSheet } from '../sheets/Sheet';
import { usePictureUri } from './useArtwork';
import { picturePaths } from './words';
import { Lined } from '../Lined';
import { BucketScreen } from '@/ui/brand/BucketLoad';

const CLOSEST = 5;

/** The whole picture, on nothing, as close as you like. */
export default function ViewerScreen() {
  const { id, itemId, visit } = useLocalSearchParams<{ id: string; itemId: string; visit?: string }>();
  const hydrated = useStore((state) => state.hydrated);
  const found = useItem(id, itemId);
  const item = found?.item;
  const picture = visit ? visitsOf(found?.list.tracker.entries[itemId]).find((one) => one.id === visit)?.picture : item?.picture;
  const close = useCloseSheet(getCollection(id) ? id : undefined);
  if (!hydrated) return <BucketScreen label="Fetching the picture" quiet dark style={styles.room} />;
  if (!item || !picture) {
    return (
      <MissingCard
        eyebrow="Nothing in the frame"
        title={item?.title ?? 'This card is blank'}
        text="There is no picture here. It may have been taken off."
        onClose={close}
      />
    );
  }
  return <Viewer listId={id} itemId={item.id} visitId={visit} title={item.title} picture={picture} onClose={close} />;
}

function Viewer({ listId, itemId, visitId, title, picture, onClose }: {
  listId: string;
  itemId: string;
  visitId?: string;
  title: string;
  picture: ItemPicture;
  onClose: () => void;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const window = useWindowDimensions();
  const uri = usePictureUri(picture, 'whole');
  const top = insets.top + 62;
  const foot = insets.bottom + 78;
  const fit = Math.min((window.width - 24) / picture.width, (window.height - top - foot) / picture.height);
  const wide = picture.width * fit;
  const tall = picture.height * fit;

  const zoom = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  /** For the buttons, which can only be pressed when they would do something. */
  const [close, setClose] = useState(1);

  /** No further than its own edges, and dead centre when all of it shows. */
  const place = (k: number, left: number, up: number, glide = false) => {
    'worklet';
    const to = Math.min(CLOSEST, Math.max(1, k));
    const roomX = Math.max(0, (wide * to - window.width) / 2);
    const roomY = Math.max(0, (tall * to - (window.height - top - foot)) / 2);
    const toX = Math.min(roomX, Math.max(-roomX, left));
    const toY = Math.min(roomY, Math.max(-roomY, up));
    const go = (value: number) => (glide && !reduced ? withTiming(value, { duration: 190 }) : value);
    zoom.set(go(to));
    x.set(go(toX));
    y.set(go(toY));
    return to;
  };
  const pan = usePanGesture({
    onUpdate: (event) => {
      'worklet';
      place(zoom.get(), x.get() + event.changeX, y.get() + event.changeY);
    },
  });
  const pinch = usePinchGesture({
    onUpdate: (event) => {
      'worklet';
      const before = zoom.get();
      const after = Math.min(CLOSEST, Math.max(1, before * event.scaleChange));
      const px = event.focalX - window.width / 2;
      const py = event.focalY - (window.height + top - foot) / 2;
      const grown = after / before;
      place(after, px - (px - x.get()) * grown, py - (py - y.get()) * grown);
    },
    onDeactivate: () => {
      'worklet';
      scheduleOnRN(setClose, zoom.get());
    },
  });
  const twice = useTapGesture({
    numberOfTaps: 2,
    onActivate: () => {
      'worklet';
      scheduleOnRN(setClose, zoom.get() > 1.05 ? place(1, 0, 0, true) : place(2.5, x.get() * 2.5, y.get() * 2.5, true));
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch, twice);
  const step = (by: number) => {
    const to = Math.min(CLOSEST, Math.max(1, close * by));
    setClose(place(to, (x.get() * to) / close, (y.get() * to) / close, true));
  };

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  }, [onClose]);

  const laid = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: zoom.value }],
  }));

  return (
    <View style={styles.room}>
      <StatusBar style="light" />
      <GestureDetector gesture={gesture}>
        <View
          style={[styles.table, { paddingTop: top, paddingBottom: foot }]}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Picture of ${title}`}
          collapsable={false}>
          {uri ? (
            <Animated.View style={[{ width: wide, height: tall }, laid]}>
              <Image source={{ uri }} fadeDuration={0} accessible={false} style={{ width: wide, height: tall }} />
            </Animated.View>
          ) : (
            <Text style={styles.gone}>{uri === null ? 'This picture is no longer on this device.' : ''}</Text>
          )}
        </View>
      </GestureDetector>
      <View style={[styles.bar, { paddingTop: insets.top + 8 }]}>
        <Round say="Close the picture" icon={IconX} onPress={onClose} />
        <View style={styles.words}>
          <Lined style={styles.title} numberOfLines={1} maxFontSizeMultiplier={PLAIN} accessibilityRole="header">{title}</Lined>
          <Lined style={styles.when} numberOfLines={1} maxFontSizeMultiplier={PLAIN}>{isExamplePicture(picture.id) ? 'Drawn for the example' : `Added ${dayMonthYear(picture.addedAt)}`}</Lined>
        </View>
      </View>
      <View style={[styles.foot, { paddingBottom: insets.bottom + 14 }]}>
        <Round say="Further away" icon={IconZoomOut} off={close <= 1.01} onPress={() => step(1 / 1.6)} />
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            haptic.tap();
            router.replace(picturePaths(listId, itemId, visitId).edit as never);
          }}
          style={({ pressed }) => [styles.change, pressed && { opacity: 0.6 }]}>
          <Text style={styles.changeText} maxFontSizeMultiplier={PLAIN}>Move or change it</Text>
        </Pressable>
        <Round say="Closer" icon={IconZoomIn} off={close >= CLOSEST - 0.01} onPress={() => step(1.6)} />
      </View>
    </View>
  );
}

function Round({ say, icon: Icon, off = false, onPress }: {
  say: string;
  icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  off?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={say}
      aria-disabled={off}
      disabled={off}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.round, (pressed || off) && { opacity: 0.5 }]}>
      <Icon size={24} color="#FFFFFF" strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  room: { flex: 1, backgroundColor: '#141210', overflow: 'hidden' },
  table: { flex: 1, alignItems: 'center', justifyContent: 'center', touchAction: 'none', userSelect: 'none' } as object,
  gone: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: '#E9E4DA', padding: 24, textAlign: 'center' },
  bar: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingBottom: 8, backgroundColor: 'rgba(20,18,16,0.78)' },
  words: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.inter.semibold, fontSize: 17, lineHeight: 22, color: '#FFFFFF' },
  when: { fontFamily: font.mono.medium, fontSize: 12.5, lineHeight: 17, color: '#CFC8BA' },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18, paddingTop: 12, backgroundColor: 'rgba(20,18,16,0.78)' },
  round: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.15)' },
  change: { minHeight: 46, justifyContent: 'center', paddingHorizontal: 12 },
  changeText: { fontFamily: font.inter.semibold, fontSize: 16, color: '#FFFFFF', textDecorationLine: 'underline' },
});
