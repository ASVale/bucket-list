import IconX from '@tabler/icons-react-native/IconX';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown } from 'react-native-reanimated';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { useLive } from '@/ui/a11y/Live';
import { PAINTED } from '@/ui/a11y/textScale';
import { useStageDimensions } from '@/ui/shell/stage';

import { dayMonth } from '../shared/dates';
import { haptic } from '../shared/haptics';
import { css, lookOf, tempOf } from './look';
import { palette } from './palette';
import type { VialWords } from './wording';

/** The paper tag that comes up with the droplet's choice written on it. */
export function PickTag({
  item,
  words,
  isNext,
  only,
  reduced,
  bottom,
  onAccept,
  onAgain,
  onDismiss,
  onTogether,
  onLayout,
}: {
  item: ItemView;
  words: VialWords;
  isNext: boolean;
  /** It is the only water in the pool, so there is no other to pick. */
  only: boolean;
  reduced: boolean;
  bottom: number;
  onAccept: () => void;
  onAgain: () => void;
  onDismiss: () => void;
  onTogether?: () => void;
  onLayout: (event: LayoutChangeEvent) => void;
}) {
  const swum = item.status === 'done';
  const when = dayMonth(item.doneAt);
  const temp = tempOf(item);
  const { width, fontScale } = useStageDimensions();
  const narrow = width < 360;
  // In larger letters a phone has room for one of them across, not two.
  const stacked = fontScale > 1 && width < 600;
  const kicker = swum
    ? `${when ? `${words.Done} ${when}` : `${words.Done} before`} \u00B7 go back?`
    : isNext
      ? 'Already first in line'
      : 'The drop fell in';
  const accept = swum ? `Look back at this ${words.one}` : isNext ? `Keep it as my next ${words.one}` : `Make it my next ${words.one}`;

  const live = useLive(`${kicker}. ${item.title}`);

  return (
    <Animated.View
      onLayout={onLayout}
      {...live}
      entering={reduced ? FadeIn.duration(180) : SlideInDown.springify().damping(17).stiffness(170)}
      exiting={FadeOut.duration(150)}
      style={[styles.holder, { paddingBottom: bottom }]}>
      <View style={styles.string} />
      <View style={styles.tag}>
        <View style={styles.eyelet} />
        <View style={[styles.sample, { backgroundColor: css(lookOf(item).rgb) }]}>
          <View style={styles.sampleShine} />
        </View>
        <Text maxFontSizeMultiplier={PAINTED} style={styles.kicker}>
          {kicker}
        </Text>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={PAINTED}
          numberOfLines={2}
          style={[styles.title, item.title.length > 24 && styles.longTitle]}>
          {item.title}
        </Text>
        {item.subtitle || temp ? (
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={fontScale > 1 ? 2 : 1} style={styles.facts}>
            {[item.subtitle, temp ? `usually about ${temp}` : ''].filter(Boolean).join('  \u00B7  ')}
          </Text>
        ) : null}
        <View style={[styles.actions, stacked && styles.stacked]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${accept}: ${item.title}`}
            onPress={onAccept}
            style={({ pressed }) => [styles.accept, stacked ? styles.acceptStacked : styles.acceptBeside, pressed && styles.pressed]}>
            <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.acceptText, narrow && styles.smallText]}>
              {accept}
            </Text>
          </Pressable>
          {only ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Pick again"
              onPress={() => {
                haptic.tap();
                onAgain();
              }}
              style={({ pressed }) => [styles.again, pressed && styles.pressed]}>
              <Text maxFontSizeMultiplier={PAINTED} style={[styles.againText, narrow && styles.smallText]}>
                Pick again
              </Text>
            </Pressable>
          )}
        </View>
        {onTogether ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose it together instead"
            onPress={() => {
              haptic.tap();
              onTogether();
            }}
            style={({ pressed }) => [styles.together, pressed && styles.pressed]}>
            <Text maxFontSizeMultiplier={PAINTED} style={[styles.againText, narrow && styles.smallText]}>
              Choose it together instead
            </Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Put the tag away"
          hitSlop={4}
          onPress={() => {
            haptic.tap();
            onDismiss();
          }}
          style={styles.close}>
          <IconX size={19} color="#6B5630" strokeWidth={2} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  holder: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14, alignItems: 'center' },
  string: { width: 1.5, height: 18, marginBottom: -13, backgroundColor: palette.string, zIndex: 2 },
  tag: {
    width: '100%',
    maxWidth: 440,
    paddingTop: 25,
    paddingBottom: 14,
    paddingHorizontal: 18,
    backgroundColor: palette.manila,
    borderWidth: 1,
    borderColor: palette.manilaEdge,
    borderRadius: 5,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    boxShadow: '0px 8px 22px rgba(23, 59, 68, 0.3), 0px 1px 2px rgba(23, 59, 68, 0.25)',
  },
  eyelet: {
    position: 'absolute',
    top: 7,
    alignSelf: 'center',
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: '#C49A55',
    backgroundColor: '#6E5227',
  },
  sample: {
    position: 'absolute',
    right: 24,
    top: 62,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.75)',
    boxShadow: '0px 1px 3px rgba(60, 40, 10, 0.4)',
  },
  sampleShine: {
    position: 'absolute',
    left: 4,
    top: 4,
    width: 7,
    height: 5,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  kicker: { fontFamily: font.mono.medium, fontSize: 12, color: '#6B5630' },
  title: {
    fontFamily: font.fraunces.semiboldItalic,
    fontSize: 27,
    lineHeight: 32,
    color: palette.ink,
    marginTop: 2,
    marginRight: 44,
  },
  longTitle: { fontSize: 20, lineHeight: 24 },
  facts: { fontFamily: font.inter.medium, fontSize: 13, color: '#4F4A36', marginTop: 3, marginRight: 40 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 13 },
  stacked: { flexDirection: 'column', alignItems: 'stretch', gap: 0 },
  acceptStacked: { height: 52, borderRadius: 26 },
  acceptBeside: { flex: 1 },
  accept: {
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    backgroundColor: palette.teal,
  },
  acceptText: { fontFamily: font.inter.semibold, fontSize: 14, color: '#fff' },
  again: { height: 46, paddingHorizontal: 7, alignItems: 'center', justifyContent: 'center' },
  together: { minHeight: 44, marginBottom: -10, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  againText: {
    fontFamily: font.inter.semibold,
    fontSize: 14,
    color: palette.tealDeep,
    textDecorationLine: 'underline',
  },
  smallText: { fontSize: 13 },
  pressed: { opacity: 0.75 },
  close: {
    position: 'absolute',
    right: 8,
    top: 8,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
