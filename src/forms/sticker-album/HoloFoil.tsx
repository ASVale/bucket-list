import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { LinearGradient } from 'expo-linear-gradient';
import { createContext, useContext } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { FOIL } from './palette';

/** One slow clock (0 to 1, looping) that every piece of foil shimmers to. */
export const SheenContext = createContext<SharedValue<number> | null>(null);

// Pastel bands that slide across the foil, a fine diffraction lattice, and a
// bright bar that sweeps over once a cycle and lights the lattice up.
const effect = Skia.RuntimeEffect.Make(`
uniform float2 size;
uniform float t;

half3 band(float x) {
  float f = fract(x) * 4.0;
  half3 pink = half3(1.0, 0.82, 0.94);
  half3 lemon = half3(1.0, 0.94, 0.64);
  half3 mint = half3(0.67, 0.96, 0.86);
  half3 sky = half3(0.68, 0.81, 1.0);
  if (f < 1.0) return mix(pink, lemon, smoothstep(0.0, 1.0, f));
  if (f < 2.0) return mix(lemon, mint, smoothstep(0.0, 1.0, f - 1.0));
  if (f < 3.0) return mix(mint, sky, smoothstep(0.0, 1.0, f - 2.0));
  return mix(sky, pink, smoothstep(0.0, 1.0, f - 3.0));
}

half4 main(float2 p) {
  float2 uv = p / size;
  float along = uv.x * 0.62 + uv.y * 0.48;
  float ripple = 0.045 * sin(uv.y * 11.0 + uv.x * 4.0 + t * 6.28318);
  half3 col = band(along * 1.15 + ripple + t);

  float sweep = t * 2.4 - 0.7;
  float bar = smoothstep(0.22, 0.0, abs(along - sweep));
  float lattice = abs(sin((p.x + p.y) * 0.8) * sin((p.x - p.y) * 0.8));
  float glint = pow(lattice, 5.0);
  float lines = 0.5 + 0.5 * sin((p.x * 0.8 + p.y) * 1.9);

  col = mix(col, col * half3(0.93, 0.93, 0.96), lines * 0.55);
  col += half3(glint * (0.10 + bar * 0.35));
  col = mix(col, half3(1.0), bar * 0.45);
  return half4(min(col, half3(1.0)), 1.0);
}
`);

export interface HoloFoilProps {
  width: number;
  height: number;
  /**
   * Shimmer. Leave off for foil that is not on the page being looked at: it
   * then draws as a still gradient, with no canvas at all.
   */
  live?: boolean;
}

/** Holographic foil filling a `width` × `height` box. */
export function HoloFoil({ width, height, live = false }: HoloFoilProps) {
  const clock = useContext(SheenContext);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient
        colors={FOIL}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0.9 }}
        style={StyleSheet.absoluteFill}
      />
      {live && clock && effect ? <LiveFoil width={width} height={height} clock={clock} /> : null}
    </View>
  );
}

function LiveFoil({ width, height, clock }: { width: number; height: number; clock: SharedValue<number> }) {
  const uniforms = useDerivedValue(() => ({ size: [width, height], t: clock.get() }));
  if (!effect) return null;
  return (
    <Animated.View entering={FadeIn.duration(300)} style={StyleSheet.absoluteFill}>
      <Canvas style={{ width, height }}>
        <Fill>
          <Shader source={effect} uniforms={uniforms} />
        </Fill>
      </Canvas>
    </Animated.View>
  );
}
