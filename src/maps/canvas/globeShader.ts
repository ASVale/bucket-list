import { Skia } from '@shopify/react-native-skia';

/**
 * The globe is one rectangle painted by this shader: for each pixel on the
 * disc it works out the longitude and latitude showing there (the same sums
 * as geo/globe.ts, `screenToGlobe`) and reads three flat pictures of the world
 * that were drawn once:
 *
 *   masks  red = land, green = done, blue = next
 *   lines  red = coasts and borders, green = graticule, blue = glow of done land
 *   chosen red = the selected country
 *
 * Spinning and zooming only change four numbers, so nothing is re-drawn or
 * re-projected while a finger is down.
 */
const SOURCE = `
uniform shader masks;
uniform shader lines;
uniform shader chosen;
uniform float2 centre;
uniform float radius;
uniform float lam0;
uniform float phi0;
uniform float2 maskSize;
uniform float2 chosenSize;
uniform float3 cSea;
uniform float3 cSeaDeep;
uniform float3 cLand;
uniform float3 cDone;
uniform float3 cTodo;
uniform float3 cNext;
uniform float3 cNextStripe;
uniform float3 cSelected;
uniform float3 cCoast;
uniform float3 cGrat;
uniform float3 cRim;
uniform float3 cGlow;
uniform float glow;
uniform float shade;
uniform float gloss;
uniform float seekTodo;
uniform float hideDone;

const float PI = 3.14159265359;

half4 main(float2 xy) {
  float2 p = (xy - centre) / radius;
  float d = length(p);
  if (d > 1.0) {
    // Light round the rim, falling away quickly.
    float away = (d - 1.0) * radius;
    float halo = exp(-away / (radius * 0.07)) * 0.55 * glow + exp(-away / 2.5) * 0.25;
    return half4(cRim * halo, halo);
  }
  float px = p.x;
  float py = -p.y;
  float pz = sqrt(1.0 - d * d);
  float sinP = sin(phi0);
  float cosP = cos(phi0);
  float gy = py * cosP + pz * sinP;
  float gz = pz * cosP - py * sinP;
  float lat = asin(clamp(gy, -1.0, 1.0));
  float lng = lam0 + atan(px, gz);
  float2 uv = float2(lng / (2.0 * PI) + 0.5, 0.5 - lat / PI);

  half4 m = masks.eval(uv * maskSize);
  half4 l = lines.eval(uv * maskSize);
  half4 s = chosen.eval(uv * chosenSize);

  float land = smoothstep(0.42, 0.58, m.r);
  float done = smoothstep(0.42, 0.58, m.g) * (1.0 - hideDone);
  float next = smoothstep(0.42, 0.58, m.b);
  float picked = smoothstep(0.42, 0.58, s.r);

  float3 sea = mix(cSea, cSeaDeep, smoothstep(0.35, 1.0, d));
  sea = mix(sea, cGrat, l.g * 0.9);
  float3 ground = mix(cLand, cTodo, seekTodo * (1.0 - done));
  // Done land is at its brightest as it comes round to face you.
  float facing = smoothstep(0.05, 0.85, pz);
  ground = mix(ground, cDone * (0.74 + 0.26 * facing), done);
  float stripe = step(0.5, fract((xy.x + xy.y) / 7.0));
  ground = mix(ground, mix(cNext, cNextStripe, stripe * 0.42), next);
  ground = mix(ground, cSelected, picked * 0.3);
  ground = mix(ground, cCoast, l.r * 0.85);

  float3 colour = mix(sea, ground, land);
  colour += cGlow * l.b * glow * facing;

  // A ball, lit from the upper left; flat discs for the paper dresses.
  float3 normal = float3(px, py, pz);
  float lit = mix(1.0, 0.5 + 0.5 * pz, shade);
  colour *= lit;
  float shine = pow(max(dot(normal, normalize(float3(-0.5, 0.56, 0.66))), 0.0), 22.0);
  colour += float3(1.0) * shine * gloss;
  colour = mix(colour, cRim, pow(1.0 - pz, 4.0) * 0.5 * glow);

  float edge = smoothstep(1.0, 1.0 - 1.5 / radius, d);
  return half4(colour * edge, edge);
}
`;

let compiled: ReturnType<typeof Skia.RuntimeEffect.Make> | undefined;

export function globeEffect() {
  if (compiled === undefined) compiled = Skia.RuntimeEffect.Make(SOURCE);
  return compiled;
}
