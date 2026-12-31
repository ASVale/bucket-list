import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Collection } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';
import { useModal } from '@/ui/a11y/useModal';

import { useLarger } from '../shell/larger';
import { colors, minTouch, space } from '../tokens';
import { useHome } from './homeStore';
import { Icon } from './Icon';
import type { IconName } from './look';
import type { Spot } from './menu';

export interface MenuChoice {
  icon: IconName;
  label: string;
  onPress: () => void;
}

const WIDTH = 224;
const EDGE = 12;

/** What can be done with one list, on a slip of card by the finger that asked. */
export function ListMenu({ collection, at, choices, onClose }: {
  collection: Collection;
  at?: Spot;
  choices: readonly MenuChoice[];
  onClose: () => void;
}) {
  const reduced = useReducedMotion();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { k } = useLarger();
  const modal = useModal(onClose);
  const pinned = useHome((state) => state.pinned.includes(collection.id));
  // Where the page itself begins: on a wide window the side rail is to the left of it.
  const [page, setPage] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => back.remove();
  }, [onClose]);

  const width = Math.min(WIDTH * Math.min(k, 1.4), window.width - EDGE * 2);
  const height = 44 * k + choices.length * Math.max(48, 30 * k + 14) + 12;
  const box = page ?? { x: 0, y: 0, width: window.width, height: window.height };
  const spot = at ? { x: at.pageX - box.x, y: at.pageY - box.y } : { x: box.width / 2, y: box.height / 2 - height / 2 };
  const top = insets.top + EDGE;
  const foot = box.height - insets.bottom - EDGE;
  const left = Math.max(EDGE, Math.min(spot.x - width / 2, box.width - width - EDGE));
  // Under the finger, or over it where there is no room below.
  const down = spot.y + 14 + height <= foot;
  const y = Math.max(top, down ? spot.y + 14 : Math.min(spot.y - 14, foot) - height);

  return (
    <View
      {...modal}
      aria-label={collection.title}
      onLayout={() => modal.ref.current?.measureInWindow((x, topOf, w, h) => setPage({ x, y: topOf, width: w, height: h }))}
      style={styles.all}>
      <Animated.View entering={reduced ? undefined : FadeIn.duration(140)} style={StyleSheet.absoluteFill}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.behind} />
      </Animated.View>
      {page ? (
        <Animated.View entering={reduced ? undefined : ZoomIn.duration(150)} style={[styles.card, { left, top: y, width, maxHeight: foot - top }]}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={PLAIN} numberOfLines={2} style={styles.title}>
            {collection.title}{pinned ? ', pinned' : ''}
          </Text>
          {choices.map(({ icon, label, onPress }) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={() => {
                haptic.tap();
                onClose();
                onPress();
              }}
              style={({ pressed }) => [styles.choice, pressed && styles.pressed]}>
              <Icon name={icon} size={21} />
              <Text maxFontSizeMultiplier={PLAIN} style={styles.label}>{label}</Text>
            </Pressable>
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { ...StyleSheet.absoluteFill, zIndex: 20 },
  behind: { flex: 1, backgroundColor: 'rgba(30,24,12,0.34)' },
  card: {
    position: 'absolute',
    paddingBottom: 6,
    backgroundColor: colors.card,
    borderTopLeftRadius: 9,
    borderTopRightRadius: 12,
    borderBottomRightRadius: 9,
    borderBottomLeftRadius: 11,
    boxShadow: '0px 14px 34px rgba(30,20,5,0.36), 0px 0px 0px 0.5px rgba(80,60,20,0.2)',
  },
  title: { fontFamily: font.inter.semibold, fontSize: 13.5, lineHeight: 18, color: colors.pencil, paddingHorizontal: space.lg, paddingTop: 13, paddingBottom: 9 },
  choice: { minHeight: Math.max(48, minTouch), flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: space.lg, paddingVertical: 7, borderTopWidth: 1, borderTopColor: colors.rule },
  pressed: { backgroundColor: colors.paper },
  label: { flexShrink: 1, fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
});
