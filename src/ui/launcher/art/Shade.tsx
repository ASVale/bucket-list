import { View } from 'react-native';

/** The soft shadow of something lying on the desk. Goes under its drawing: an SVG cannot blur on a phone. */
export function Shade({ width, height, top = 0, left = 0, lift = 1, turn = 0 }: { width: number; height: number; top?: number; left?: number; lift?: number; turn?: number }) {
  return (
    <View
      style={{
        position: 'absolute', left: left + 2, top: top + 2, width: width - 4, height: height - 3, borderRadius: 2, transform: [{ rotate: `${turn}deg` }],
        boxShadow: `${3 * lift}px ${7 * lift}px ${11 * lift}px rgba(40,28,14,0.3), 1px 2px 3px rgba(40,28,14,0.32)`,
      }}
    />
  );
}
