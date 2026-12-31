import { useEffect, useState, type Ref } from 'react';
import { StyleSheet, Text, TextInput, type TextInputInstance, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Sketch } from '../sketch/Sketch';
import { colors } from '../tokens';

export const CODE_LENGTH = 6;
const BOX = [0, 1, 2, 3, 4, 5];

/**
 * Six boxes, one field. The field lies invisibly over the boxes, so pasting,
 * the keyboard's own "from Messages" and deleting all work as they do anywhere.
 */
export function CodeBoxes({
  code,
  onChange,
  wrongs,
  disabled,
  accepted,
  ref,
}: {
  code: string;
  onChange: (code: string) => void;
  /** Goes up with every refusal: the boxes shake their heads. */
  wrongs: number;
  disabled: boolean;
  accepted: boolean;
  ref?: Ref<TextInputInstance>;
}) {
  const reduced = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const shake = useSharedValue(0);
  useEffect(() => {
    if (wrongs === 0 || reduced) return;
    const to = (x: number) => withTiming(x, { duration: 55 });
    shake.set(withSequence(to(-9), to(8), to(-6), to(4), to(0)));
  }, [wrongs, reduced, shake]);
  const shaking = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));

  return (
    <Animated.View style={[styles.row, shaking]}>
      {BOX.map((index) => {
        const digit = code[index];
        const active = focused && !disabled && index === Math.min(code.length, CODE_LENGTH - 1);
        return (
          <View key={index} style={[styles.box, index === 3 && styles.gap]} aria-hidden>
            {active ? (
              <Sketch mark="swipe" color={colors.highlighter} seed={index + 2} style={styles.swipe} />
            ) : null}
            <Sketch
              mark="box"
              seed={index * 5 + 2}
              strokeWidth={active || digit ? 2 : 1.4}
              dashed={disabled}
              color={accepted ? colors.tickGreen : digit || active ? colors.ink : colors.faint}
            />
            {digit ? (
              <Animated.View key={digit} entering={reduced ? undefined : ZoomIn.duration(130)}>
                <Text
                  style={[styles.digit, disabled && { color: colors.faint }, accepted && { color: colors.tickGreen }]}
                  maxFontSizeMultiplier={PLAIN}>
                  {digit}
                </Text>
              </Animated.View>
            ) : null}
          </View>
        );
      })}
      <TextInput
        ref={ref}
        accessibilityLabel="Six-digit code"
        editable={!disabled}
        value={code}
        // Pasted codes often come with a space or a dash in the middle.
        onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, CODE_LENGTH))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        keyboardType="number-pad"
        inputMode="numeric"
        caretHidden
        selectionColor="transparent"
        style={styles.field}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6, maxWidth: 400 },
  box: { flex: 1, minHeight: 62, alignItems: 'center', justifyContent: 'center' },
  gap: { marginLeft: 8 },
  swipe: { top: 10, bottom: 10, left: 6, right: 6 },
  digit: { fontFamily: font.mono.bold, fontSize: 29, lineHeight: 36, color: colors.ink },
  field: {
    ...StyleSheet.absoluteFill,
    color: 'transparent',
    backgroundColor: 'transparent',
    fontSize: 16,
    outlineColor: 'transparent',
  },
});
