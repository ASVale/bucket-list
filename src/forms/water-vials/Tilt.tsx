import { SensorType, useAnimatedReaction, useAnimatedSensor, type SharedValue } from 'react-native-reanimated';

/**
 * Keeps the water level as the phone is tipped. Only mounted on a phone: the
 * web build has no sensor worth asking for.
 */
export function Tilt({ tilt, stir }: { tilt: SharedValue<number>; stir: () => void }) {
  const gravity = useAnimatedSensor(SensorType.GRAVITY, { interval: 50 });
  useAnimatedReaction(
    () => gravity.sensor.value.x,
    (x) => {
      // Gravity's sideways share, about ±9.8: gently, and never past the glass.
      const slope = Math.max(-0.26, Math.min(0.26, x * 0.045));
      if (Math.abs(slope - tilt.value) > 0.03) stir();
      tilt.set(tilt.value + (slope - tilt.value) * 0.25);
    },
  );
  return null;
}
