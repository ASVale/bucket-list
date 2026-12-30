import { Skia } from '@shopify/react-native-skia';

/**
 * The floor of a water nobody has been in, painted by one small program: its
 * own stone, pitted as cut stone is. The deeper the water is cut the more
 * thickly it is pitted, which is how an engraver darkens a sea without
 * colouring it. The pits are the same size on the screen however far in the
 * map is: they are sown at two sizes and one fades into the other.
 */
const SOURCE = `
uniform float3 stone;
uniform float3 pit;
uniform float zoom;
uniform float sown;

float chance(float2 p) {
  float3 q = fract(float3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// One pit to a square of the floor, somewhere in it, in the share of squares that are sown.
float pits(float2 xy, float square) {
  float2 at = xy / square;
  float2 which = floor(at);
  float2 where = float2(chance(which + 1.7), chance(which + 9.2)) - 0.5;
  float away = length(at - which - 0.5 - where * 0.7) * square * zoom;
  return step(chance(which + 4.4), sown) * (1.0 - smoothstep(0.3, 0.95, away));
}

half4 main(float2 xy) {
  float level = log2(max(zoom, 0.01));
  float whole = floor(level);
  float part = level - whole;
  float square = 4.6 / exp2(whole);
  float coarse = pits(xy, square);
  float fine = pits(xy + 13.7, square * 0.5);
  float dark = mix(coarse, fine, smoothstep(0.1, 0.9, part));
  return half4(half3(mix(stone, pit, dark * 0.62)), 1.0);
}`;

let effect: ReturnType<typeof Skia.RuntimeEffect.Make> | undefined;

/** The program, built the first time a floor is drawn; null if this device will not have it. */
export function stoneEffect() {
  if (effect === undefined) {
    try {
      effect = Skia.RuntimeEffect.Make(SOURCE);
    } catch {
      effect = null;
    }
  }
  return effect;
}

/** How thickly each step down is pitted: the share of its squares with a pit in them. */
export const SOWN = [0.3, 0.62, 0.9] as const;
