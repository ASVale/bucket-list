import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { memo, useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { SheetImage } from '../shared/SheetImage';
import { drawSheet } from './draw/sheet';
import { C } from './palette';

/**
 * A varnished bar top. Planks run along the bar; the grain is made of growth
 * rings cut lengthwise and bent round a couple of knots. Across, the noise
 * repeats exactly once per `width`; down it, after `planks` of them, so the bar
 * can go on for as long as there are mats.
 *
 * On a phone this is the one thing drawn on a live canvas: the grain is far too
 * much arithmetic for the processor (seconds), and nothing at all for the
 * graphics chip. It is drawn once and then only moved. In a browser starting
 * two canvases held the page up for half a second, and there it is a sheet like
 * the rest, one repeat of it laid end to end: there the chip paints sheets, and
 * this one mostly comes ready painted (`shared/baked.web.ts`).
 */
const SOURCE = `
uniform float width;
uniform float from;
uniform float turn;

float hash(float2 p) {
  p = fract(p * float2(0.1031, 0.1137));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x * 17.0 + p.y * 31.0);
}
float n(float2 p, float across) {
  float2 i = floor(p);
  float2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  float x0 = mod(i.x, across);
  float x1 = mod(i.x + 1.0, across);
  return mix(
    mix(hash(float2(x0, i.y)), hash(float2(x1, i.y)), f.x),
    mix(hash(float2(x0, i.y + 1.0)), hash(float2(x1, i.y + 1.0)), f.x), f.y);
}
half4 main(float2 at) {
  float x = at.x / width;
  // Counted from the top of a plank, and starting again after a whole number
  // of them: the gap between two planks hides the join.
  float y = turn > 0.0 ? mod(at.y + from, turn) - 36.0 : at.y + from;
  float k = floor(width / 380.0 + 0.5);
  float plank = floor((y + 36.0) / 118.0);
  float in_plank = fract((y + 36.0) / 118.0) * 118.0;
  float s = hash(float2(plank + 3.0, 7.0)) * 90.0;

  float bend = n(float2(x * 2.0 * k, y * 0.011 + s), 2.0 * k) * 6.5
             + n(float2(x * 6.0 * k, y * 0.035 + s), 6.0 * k) * 1.5;
  float v = y * 0.062 + bend + s;

  // One knot in most planks, never near a join.
  float kx = 0.22 + 0.56 * hash(float2(plank, 21.0));
  float ky = 30.0 + 58.0 * hash(float2(plank, 5.0));
  float has = step(0.35, hash(float2(plank, 77.0)));
  float2 d = float2((fract(x) - kx) * width * 0.42, in_plank - ky);
  float near = exp(-dot(d, d) / 520.0) * has;
  v += near * 4.2;

  float ring = fract(v);
  float late = smoothstep(0.35, 0.93, ring) * (1.0 - smoothstep(0.93, 1.0, ring));
  float fibre = n(float2(x * 11.0 * k, y * 1.5 + s * 5.0), 11.0 * k) * 0.55
              + n(float2(x * 30.0 * k, y * 3.4 + s), 30.0 * k) * 0.45;
  float pore = smoothstep(0.70, 0.95, n(float2(x * 34.0 * k, y * 1.25 + s * 3.0), 34.0 * k));
  float cloud = n(float2(x * 3.0 * k, y * 0.02 + s * 2.0), 3.0 * k);

  float tone = 0.60 - late * 0.34 + (fibre - 0.5) * 0.30 + (cloud - 0.5) * 0.34
             - pore * 0.20 + (hash(float2(plank, 41.0)) - 0.5) * 0.16;
  tone -= smoothstep(0.55, 1.0, near) * 0.45;

  float3 deep = float3(0.150, 0.080, 0.038);
  float3 mid = float3(0.352, 0.216, 0.122);
  float3 pale = float3(0.560, 0.360, 0.200);
  float3 c = tone < 0.5 ? mix(deep, mid, clamp(tone * 2.0, 0.0, 1.0))
                        : mix(mid, pale, clamp(tone * 2.0 - 1.0, 0.0, 1.0));

  // The gap between planks: a dark line, a lit arris below it.
  float gap = min(in_plank, 118.0 - in_plank);
  c *= 0.30 + 0.70 * smoothstep(0.2, 1.7, gap);
  c += float3(0.085, 0.058, 0.032) * (1.0 - smoothstep(0.0, 1.3, abs(in_plank - 2.3)));
  return half4(half3(c), 1.0);
}`;

let effect: ReturnType<typeof Skia.RuntimeEffect.Make> | undefined;

export interface WoodProps {
  /** One stretch of bar. */
  width: number;
  height: number;
  /** Repeat down the bar after this many planks. */
  planks?: number;
  /** Which part of the timber this is, so the ledge is not the bar again. */
  from?: number;
  top?: number;
  /** After the other one: starting a live canvas holds the page up, and two at once is too long. */
  late?: boolean;
}

/** How deep a plank is, as in the shader. */
export const PLANK = 118;

const LATE_MS = 120;

const timber = (width: number, height: number, from: number, turn: number) =>
  drawSheet(`wood-${width}-${height}-${from}-${turn}`, width, height, (canvas) => {
    effect ??= Skia.RuntimeEffect.Make(SOURCE);
    if (!effect) return;
    const paint = Skia.Paint();
    paint.setShader(effect.makeShader([width, from, turn]));
    canvas.drawRect(Skia.XYWHRect(0, 0, width, height), paint);
  }, { opaque: true, density: 2, rank: 0 });

function LaidWood({ width, height, planks = 0, from = 0, top = 0 }: WoodProps) {
  const turn = planks * PLANK;
  const sheet = timber(width, turn || height, from, turn);
  return (
    <View pointerEvents="none" style={[styles.wood, styles.cut, { top, width, height }]}>
      {Array.from({ length: turn ? Math.ceil(height / turn) : 1 }, (_, at) => <SheetImage key={at} sheet={sheet} y={at * turn} />)}
    </View>
  );
}

const LiveWood = memo(function Wood({ width, height, planks = 0, from = 0, top = 0, late = false }: WoodProps) {
  const [here, setHere] = useState(!late);
  useEffect(() => {
    if (here) return;
    const timer = setTimeout(() => setHere(true), LATE_MS);
    return () => clearTimeout(timer);
  }, [here]);
  effect ??= Skia.RuntimeEffect.Make(SOURCE);
  return (
    <View pointerEvents="none" style={[styles.wood, { top, width, height }]}>
      {effect && here ? (
        <Canvas style={styles.canvas}>
          <Fill>
            <Shader source={effect} uniforms={{ width, from, turn: planks * PLANK }} />
          </Fill>
        </Canvas>
      ) : null}
    </View>
  );
});

export const Wood = Platform.OS === 'web' ? memo(LaidWood) : LiveWood;

const styles = StyleSheet.create({
  wood: { position: 'absolute', left: 0, backgroundColor: C.wood },
  cut: { overflow: 'hidden' },
  canvas: { flex: 1 },
});
