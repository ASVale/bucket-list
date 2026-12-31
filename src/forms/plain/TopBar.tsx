import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { Collection } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { fitted } from '@/ui/sketch/useWordSize';
import { colors, space, type } from '@/ui/tokens';

import { catalogue, resolveFormId } from '../catalogue';
import { ChromeButton } from '../shared/ChromeButton';
import { MAX_FONT_SCALE } from './metrics';
import { usePage, usePageState } from './pageStore';

const TOP_BAR = 52;
const FOLD = 46;

interface TopBarProps {
  collection: Collection;
  frontName: string | null;
  onBack: () => void;
  onFlip: () => void;
}

/** The top edge of the card: the way out, and the corner that turns it over. */
export function TopBar({ collection, frontName, onBack, onFlip }: TopBarProps) {
  const { metrics } = usePage();
  const titleGone = usePageState((state) => state.titleGone);
  const swap = useAnimatedStyle(() => ({ opacity: withTiming(titleGone ? 1 : 0, { duration: 180 }) }));
  const swapBack = useAnimatedStyle(() => ({
    opacity: withTiming(titleGone ? 0 : 1, { duration: 180 }),
  }));

  return (
    <View style={[styles.bar, { height: Math.round(TOP_BAR * (1 + (metrics.scale - 1) * 0.4)) }]}>
      <View style={[styles.back, { width: metrics.margin }]}>
        <ChromeButton kind="back" onPress={onBack} color={colors.ink} />
      </View>
      <Animated.View
        style={[styles.smallTitle, { left: metrics.margin + space.md }, swap]}
        aria-hidden={!titleGone}
        pointerEvents="none">
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={fitted(collection.title, type.body, metrics.width - metrics.margin - FOLD - 2 * space.md, metrics.scale)}
          style={styles.smallTitleText}>
          {collection.title}
        </Text>
      </Animated.View>
      {frontName ? (
        <TurnOver
          frontName={frontName}
          color={catalogue[resolveFormId(collection.formId)].backdrop}
          words={swapBack}
          onPress={onFlip}
        />
      ) : null}
    </View>
  );
}

interface TurnOverProps {
  frontName: string;
  /** The front's own colour, seen on the underside of the folded corner. */
  color: string;
  words: ReturnType<typeof useAnimatedStyle>;
  onPress: () => void;
}

/** A turned-down corner. What shows on the fold is the other side of the card. */
function TurnOver({ frontName, color, words, onPress }: TurnOverProps) {
  const { scale, width } = usePage().metrics;
  const peel = useSharedValue(1);
  const fold = useAnimatedStyle(() => ({ transform: [{ scale: peel.value }] }));
  const peelTo = (value: number) => {
    peel.set(withSpring(value, { damping: 16, stiffness: 200 }));
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Turn the card over to ${frontName}`}
      onPressIn={() => peelTo(1.3)}
      onPressOut={() => peelTo(1)}
      onHoverIn={() => peelTo(1.14)}
      onHoverOut={() => peelTo(1)}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={styles.turn}>
      <Animated.View style={[styles.turnWords, words]}>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.turnLabel}>
          Turn over
        </Text>
        <Text
          maxFontSizeMultiplier={fitted(frontName, type.small, width * 0.75 - FOLD - space.sm - space.md, scale)}
          numberOfLines={1}
          style={styles.turnName}>
          {frontName}
        </Text>
      </Animated.View>
      <Animated.View style={[styles.fold, fold]}>
        <Svg width={FOLD + 6} height={FOLD + 6} viewBox={`-6 0 ${FOLD + 6} ${FOLD + 6}`}>
          {/* Where the corner was: the desk under the card. */}
          <Path d={`M0 0H${FOLD}V${FOLD}Z`} fill={colors.rule} />
          {/* The shadow the fold drops on the paper. */}
          <Path d={`M-4 2L${FOLD} ${FOLD + 5}L3 ${FOLD + 4}Q-4 ${FOLD + 4} -4 ${FOLD - 4}Z`} fill={colors.ink} opacity={0.1} />
          <Path
            d={`M0 0L${FOLD} ${FOLD}H7Q0 ${FOLD} 0 ${FOLD - 7}Z`}
            fill={color}
            stroke={colors.ink}
            strokeOpacity={0.25}
            strokeWidth={0.75}
          />
          {/* Light catching the crease. */}
          <Path d={`M1 2L${FOLD - 2} ${FOLD - 1}`} stroke={colors.card} strokeOpacity={0.45} strokeWidth={1.5} />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', zIndex: 3 },
  back: { alignItems: 'center' },
  smallTitle: { position: 'absolute', right: FOLD + space.md },
  smallTitleText: { fontFamily: font.inter.semibold, fontSize: type.body, color: colors.ink },
  turn: {
    marginLeft: 'auto',
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: FOLD + space.sm,
    paddingLeft: space.md,
    maxWidth: '75%',
  },
  turnWords: { alignItems: 'flex-end', flexShrink: 1 },
  turnLabel: { fontFamily: font.inter.semibold, fontSize: type.label, color: colors.ink },
  turnName: { fontFamily: font.inter.regular, fontSize: type.small, color: colors.pencil },
  fold: { position: 'absolute', top: 0, right: 0, transformOrigin: 'top right' },
});
