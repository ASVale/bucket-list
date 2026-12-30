import { Skia } from '@shopify/react-native-skia';

/**
 * Water that has been swum in, painted by one small program: the water's own
 * colour, and over it the net of light that the sun throws on the bottom of
 * anything shallow enough to stand in. The net is the same size on the screen
 * however far in the map is (it is worked out at two sizes and one fades into
 * the other), and it shifts a little whenever `time` does. It is all sines:
 * nothing in it that a graphics card is slow to build.
 *
 * While a water is being ticked the same program floods it: only what lies
 * within `reach` of `from` is painted, with a ragged front and a line of foam
 * along it.
 */
const SOURCE = `
uniform float3 deep;
uniform float3 lit;
uniform float3 foam;
uniform float zoom;
uniform float time;
uniform float2 from;
uniform float reach;

const float TAU = 6.28318530718;

// The net of light the sun throws on the floor of anything shallow: bright
// wandering lines round dim cells. It repeats every 1 of p, so two turns of it
// at different sizes are laid over each other and the repeat is never seen.
float net(float2 p, float t) {
  float2 q = mod(p * TAU, TAU) - 250.0;
  float2 i = q;
  float c = 1.0;
  for (int n = 0; n < 4; n++) {
    float s = t * (1.0 - 3.5 / float(n + 1));
    i = q + float2(cos(s - i.x) + sin(s + i.y), sin(s - i.y) + cos(s + i.x));
    c += 1.0 / length(float2(q.x / (sin(i.x + s) / 0.005), q.y / (cos(i.y + s) / 0.005)));
  }
  c = 1.17 - pow(c / 4.0, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 1.0);
}

float2 turned(float2 p, float whole) {
  float a = 0.83 * mod(whole, 2.0) + 0.3;
  return float2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
}

half4 main(float2 xy) {
  float level = log2(max(zoom, 0.01));
  float whole = floor(level);
  float part = level - whole;
  float s = exp2(whole) / 84.0;
  float t = time * 0.55 + 3.0;
  float a = net(turned(xy, whole) * s, t);
  float b = net(turned(xy, whole + 1.0) * s * 2.0 + 0.37, t);
  float light = mix(a, b, smoothstep(0.0, 1.0, part));
  // Slow patches of deeper and shallower water under the net.
  float2 q = xy * s * 1.9;
  float swell = 0.5 + 0.25 * sin(q.x * 1.7 + time * 0.3) + 0.25 * sin(q.y * 2.3 - q.x * 0.6);
  float3 tone = mix(deep, lit, clamp(0.06 + 0.2 * swell + 0.95 * light * (0.55 + 0.45 * swell), 0.0, 1.0));

  // Flooding: only what the water has reached yet, with a ragged front and foam along it.
  float away = distance(xy, from);
  float ragged = sin(xy.x * s * 31.0 + time * 2.1) * sin(xy.y * s * 27.0 - time * 1.4) * 5.0 / zoom;
  float edge = reach - away + ragged;
  float cover = smoothstep(0.0, 1.4 / zoom, edge);
  float front = (1.0 - smoothstep(0.0, 5.5 / zoom, edge)) * cover;
  tone = mix(tone, foam, front * 0.85);
  return half4(half3(clamp(tone, 0.0, 1.0)) * cover, cover);
}`;

let effect: ReturnType<typeof Skia.RuntimeEffect.Make> | undefined;

/** The program, built the first time water is drawn; null if this device will not have it. */
export function waterEffect() {
  if (effect === undefined) {
    try {
      effect = Skia.RuntimeEffect.Make(SOURCE);
    } catch {
      effect = null;
    }
  }
  return effect;
}

/** Further than anything on a sheet: the whole water is under. */
export const ALL_UNDER = 1e7;
