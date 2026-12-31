import { memo } from 'react';
import { Pressable } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { haptic } from '../../shared/haptics';
import { Lettering } from '../covers/Lettering';
import type { Metrics } from '../metrics';
import { setType } from '../typeset';


export const TAG = { w: 112, h: 62 };

/**
 * The lamp's cord, with a luggage tag tied to the end of it: the button that picks one. It goes up with
 * the page, behind the shade, as if somebody were taking it in.
 */
export const Cord = memo(function Cord({ m, text, label, disabled, onPull }: {
  m: Metrics;
  /** The whole of what the tag says. */
  text: string;
  label: string;
  disabled?: boolean;
  onPull(): void;
}) {
  const [W, H] = [Math.round(TAG.w * m.grown), Math.round(TAG.h * m.grown)];
  const reduced = useReducedMotion();
  const down = useSharedValue(0);
  const swing = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: down.value }, { rotate: `${2.5 + swing.value}deg` }] }));
  const x = m.lamp.x + 92 * m.lamp.scale;
  const set = setType(text, 'caveat', { width: W - 26, height: 42 * m.grown, lines: 2, max: 21 * m.grown, min: 14, lead: 0.92 });
  const pull = () => {
    haptic.thud();
    if (!reduced) {
      down.set(withSequence(withTiming(16, { duration: 90 }), withSpring(0, { damping: 7, stiffness: 240 })));
      swing.set(withSequence(withTiming(-5, { duration: 110 }), withSpring(0, { damping: 4, stiffness: 60 })));
    }
    onPull();
  };
  return (
    <Animated.View style={[{ position: 'absolute', left: x - 34, top: -400, width: W, height: 400 + 24 + H, transformOrigin: '34px 0px' }, style]}>
      <Svg width={W} height={424 + H} style={{ position: 'absolute' }} pointerEvents="none">
        <Path d="M34 0V416" stroke="#2A1B0C" strokeOpacity={0.45} strokeWidth={1.6} transform="translate(2.5 1)" />
        <Path d="M34 0V416" stroke="#D9C48E" strokeWidth={1.8} />
        <Path d="M34 0V416" stroke="#8D7440" strokeWidth={1.8} strokeDasharray="1.6 2.6" />
        <Path d={`M12 424H${W - 3}L${W} 427V${422 + H}L${W - 2} ${424 + H}H3L0 ${421 + H}V436Z`} fill="#060C10" opacity={0.4} transform="translate(3 4)" />
        <Path d={`M12 424H${W - 3}L${W - 0.4} 427V${421 + H}L${W - 2} ${423.4 + H}H3L0.4 ${421 + H}V436Z`} fill="#EBD9AE" />
        <Path d={`M12 424H${W - 3}L${W - 0.4} 427V429H9Z`} fill="#FFF3D2" opacity={0.7} />
        <Path d={`M4 ${418 + H}V438L14 428H${W - 5}V${418 + H}Z`} fill="none" stroke="#A8814A" strokeWidth={0.7} strokeOpacity={0.8} />
        <Path d={`M${W - 22} ${423 + H}L${W - 0.4} ${405 + H}V${421 + H}L${W - 2} ${423.4 + H}Z`} fill="#C9B07A" opacity={0.35} />
        <Circle cx={34} cy={434.5} r={5.6} fill="#A64B2A" /><Circle cx={34} cy={434.5} r={2.4} fill="#2B1C10" />
        <Path d="M34 416C30 422 32 428 34 434M34 416C39 421 37 429 34 434" stroke="#D9C48E" strokeWidth={1.5} fill="none" />
        <Rect x={31.5} y={411} width={5} height={6} rx={2} fill="#D9C48E" />
        <Path d="M31.5 413h5M31.5 415h5" stroke="#8D7440" strokeWidth={0.7} />
      </Svg>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={pull}
        style={{ position: 'absolute', left: 0, top: 418, width: W, height: H + 8 }}>
        <Lettering set={set} face="caveat" colour="#3A2814" x={12} y={24 + (H - 26 - set.height) / 2} width={W - 22} align="center" />
      </Pressable>
    </Animated.View>
  );
});
