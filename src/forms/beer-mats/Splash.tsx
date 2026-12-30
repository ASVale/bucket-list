import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { C } from './palette';
import { seededFrom } from './seed';

const DROPS = 14;

/** Colour and a little beer thrown out across the bar when a mat lands. */
export function Splash({ colour, size, id, progress }: { colour: string; size: number; id: string; progress: SharedValue<number> }) {
  const random = seededFrom(`${id}/splash`);
  const ringStyle = useAnimatedStyle(() => {
    const p = progress.get();
    return { opacity: p === 0 ? 0 : (1 - p) * 0.8, transform: [{ scale: 0.92 + p * 0.62 }] };
  });
  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: size, borderWidth: size * 0.05, borderColor: colour }, ringStyle]} />
      {Array.from({ length: DROPS }, (_, i) => {
        const angle = ((i + random() * 0.8) / DROPS) * Math.PI * 2;
        return (
          <Drop
            key={i}
            angle={angle}
            reach={size * (0.62 + random() * 0.42)}
            from={size * 0.42}
            r={size * (0.022 + random() * 0.045)}
            middle={size / 2}
            colour={i % 4 === 3 ? C.beer : i % 5 === 2 ? C.cream : colour}
            progress={progress}
          />
        );
      })}
    </View>
  );
}

interface DropProps {
  angle: number;
  reach: number;
  from: number;
  r: number;
  middle: number;
  colour: string;
  progress: SharedValue<number>;
}

function Drop({ angle, reach, from, r, middle, colour, progress }: DropProps) {
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    const out = from + (reach - from) * p;
    return {
      opacity: p === 0 ? 0 : Math.min(1, (1 - p) * 2.2),
      transform: [
        { translateX: Math.cos(angle) * out },
        { translateY: Math.sin(angle) * out - Math.sin(Math.PI * p) * 9 },
        { rotate: `${angle}rad` },
        // Stretched while it flies, a bead when it stops.
        { scaleX: 1 + (1 - p) * 1.6 },
      ],
    };
  });
  return (
    <Animated.View
      style={[{ position: 'absolute', left: middle - r, top: middle - r, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: colour }, style]}
    />
  );
}
