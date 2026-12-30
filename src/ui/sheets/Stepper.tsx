import IconChevronLeft from '@tabler/icons-react-native/IconChevronLeft';
import IconChevronRight from '@tabler/icons-react-native/IconChevronRight';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { colors, minTouch } from '../tokens';

const HOLD_INTERVAL = 130;

export interface StepperProps {
  label: string;
  side: 'left' | 'right';
  disabled?: boolean;
  color?: string;
  onStep: () => void;
}

/** An arrow that steps once per press and keeps stepping while held. */
export function Stepper({ label, side, disabled = false, color = colors.ink, onStep }: StepperProps) {
  const latest = useRef(onStep);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  // The interval must call the newest handler: each step changes the value.
  useEffect(() => {
    latest.current = onStep;
    if (disabled && timer.current) clearInterval(timer.current);
  });
  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );
  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };

  const Icon = side === 'left' ? IconChevronLeft : IconChevronRight;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onStep}
      onLongPress={() => {
        stop();
        timer.current = setInterval(() => latest.current(), HOLD_INTERVAL);
      }}
      onPressOut={stop}
      style={({ pressed }) => [styles.stepper, { opacity: disabled ? 0.25 : pressed ? 0.5 : 1 }]}>
      <Icon size={26} strokeWidth={1.8} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stepper: {
    width: minTouch,
    height: minTouch,
    borderRadius: minTouch / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
