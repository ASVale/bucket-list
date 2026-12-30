import { useEffect, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { colors } from '../tokens';
import { highlighterSwipe, roughBox, roughRing, roughSlab, squiggle } from './paths';

const AnimatedPath = Animated.createAnimatedComponent(Path);

export type Mark = 'box' | 'ring' | 'slab' | 'swipe' | 'squiggle';

const DRAW: Record<Mark, (width: number, height: number, seed: number) => string> = {
  box: roughBox,
  ring: roughRing,
  slab: roughSlab,
  swipe: highlighterSwipe,
  squiggle,
};

export interface SketchProps {
  mark: Mark;
  color?: string;
  strokeWidth?: number;
  seed?: number;
  dashed?: boolean;
  /** Draw the stroke on as if by hand, starting after this many ms. */
  drawAfter?: number;
  style?: StyleProp<ViewStyle>;
}

/** A hand-drawn mark that fills its parent (or the box given by `style`). */
export function Sketch({
  mark,
  color = colors.pencil,
  strokeWidth = 1.5,
  seed = 1,
  dashed = false,
  drawAfter,
  style,
}: SketchProps) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const filled = mark === 'slab' || mark === 'swipe';
  const d = size ? DRAW[mark](size.width, size.height, seed) : '';
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setSize((old) =>
          old && Math.abs(old.width - width) < 0.5 && Math.abs(old.height - height) < 0.5
            ? old
            : { width, height },
        );
      }}>
      {size && size.width > 0 && size.height > 0 ? (
        <Svg width={size.width} height={size.height} style={styles.svg}>
          {drawAfter !== undefined && !filled ? (
            <DrawnPath
              d={d}
              color={color}
              strokeWidth={strokeWidth}
              length={(size.width + size.height) * 2.2}
              delay={drawAfter}
            />
          ) : (
            <Path
              d={d}
              fill={filled ? color : 'none'}
              stroke={filled ? 'none' : color}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={dashed ? '5 5' : undefined}
            />
          )}
        </Svg>
      ) : null}
    </View>
  );
}

function DrawnPath(props: { d: string; color: string; strokeWidth: number; length: number; delay: number }) {
  const { d, color, strokeWidth, length, delay } = props;
  const reduced = useReducedMotion();
  const drawn = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) return;
    drawn.value = withDelay(delay, withTiming(1, { duration: 420, easing: Easing.bezier(0.4, 0, 0.3, 1) }));
  }, [drawn, delay, reduced]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: length * (1 - drawn.value),
    // A round cap would leave a dot before the stroke starts.
    strokeOpacity: drawn.value > 0.01 ? 1 : 0,
  }));

  return (
    <AnimatedPath
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={`${length} ${length}`}
      animatedProps={animatedProps}
    />
  );
}

const styles = StyleSheet.create({ svg: { overflow: 'visible' } });
