import { Skia, type SkRuntimeEffect } from '@shopify/react-native-skia';

/**
 * The vial and the shelf, as shaders. A shader rather than paths because glass
 * is all about what happens across its width (dark walls, a bright streak, the
 * water acting as a lens), and because one small rectangle per vial with a few
 * numbers changing is the cheapest way to keep water moving.
 *
 * Light comes from the top left, as everywhere in the app.
 */
function compile(source: string): SkRuntimeEffect {
  const effect = Skia.RuntimeEffect.Make(source);
  if (!effect) throw new Error('water-vials: shader did not compile');
  return effect;
}

export const vialShader = compile(`
uniform float2 uC;      // centre of the rim
uniform float uR;       // outer radius
uniform float uH;       // rim to bottom
uniform float uPx;      // one device pixel, in points
uniform float uLevel;   // 0..1 of the tube
uniform float uSolid;   // 0 waiting (dashed) .. 1 real glass
uniform float uCork;    // cork opacity
uniform float uCorkY;   // cork height above its seat
uniform float uTime;
uniform float uTilt;    // slope of the surface
uniform float uChop;    // height of the ripples
uniform float uBubbles;
uniform float uSeed;
uniform float uGround;  // 1 standing on the shelf .. 0 in the air
uniform float uAlpha;
uniform float3 uCol;

float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float hash2(float2 p) { return fract(sin(dot(p, float2(12.9898, 78.233))) * 43758.5453); }
float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + float2(1.0, 0.0)), f.x),
             mix(hash2(i + float2(0.0, 1.0)), hash2(i + float2(1.0, 1.0)), f.x), f.y);
}
float4 over(float4 dst, float3 c, float a) {
  a = clamp(a, 0.0, 1.0);
  return float4(clamp(c, 0.0, 1.0) * a + dst.rgb * (1.0 - a), a + dst.a * (1.0 - a));
}
float tube(float2 p, float r, float h) {
  float yc = h - r;
  float d = p.y < yc ? abs(p.x) - r : length(float2(p.x, p.y - yc)) - r;
  return max(d, -p.y);
}
float box(float2 p, float2 b, float r) {
  float2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float fill(float d) { return clamp(0.5 - d / uPx, 0.0, 1.0); }

half4 main(float2 xy) {
  float2 p = xy - uC;
  float R = uR;
  float H = uH;
  float wall = R * 0.115;
  float Ri = R - wall;
  float yc = H - R;
  float4 o = float4(0.0);
  float3 lifted = uCol / max(max(uCol.r, max(uCol.g, uCol.b)), 0.001);
  float grey = dot(uCol, float3(0.3, 0.59, 0.11));
  // The same water with light through it: brighter, and no more vivid.
  float3 lit = mix(uCol, mix(lifted, float3(grey / max(max(uCol.r, max(uCol.g, uCol.b)), 0.001)), 0.3), 0.34);

  // Shadow on the wall behind, and where the glass meets the wood.
  float ds = tube(p - float2(R * 0.26, R * 0.2), R, H);
  o = over(o, float3(0.07, 0.2, 0.24), (1.0 - smoothstep(-R * 0.3, R * 0.34, ds)) * mix(0.05, 0.2, uSolid));
  float e = length((p - float2(R * 0.12, H - 1.0)) / float2(R * 1.05, R * 0.2));
  o = over(o, float3(0.16, 0.08, 0.02), (1.0 - smoothstep(0.35, 1.0, e)) * mix(0.22, 0.5, uSolid) * uGround);
  // Light that has come through the water and pooled on the shelf.
  float c = length((p - float2(R * 0.98, H + R * 0.02)) / float2(R * 0.8, R * 0.17));
  o = over(o, mix(lit * 1.25, float3(1.0), 0.3), (1.0 - smoothstep(0.0, 1.0, c)) * 0.75 * smoothstep(0.15, 0.6, uLevel) * uGround);

  float d = tube(p, R, H);
  float di = tube(p, Ri, H - wall);
  float glass = fill(d);
  float x = p.x / R;

  o = over(o, float3(0.95, 0.985, 0.985), glass * mix(0.34, 0.5, uSolid));

  // Water.
  if (uLevel > 0.001) {
    float bottom = H - wall;
    float ws = bottom - uLevel * (bottom - R * 0.45);
    float hw = ws < yc ? Ri : sqrt(max(Ri * Ri - (ws - yc) * (ws - yc), 1.0));
    float wave = uTilt * p.x
      + uChop * (sin(p.x * 0.23 + uTime * 5.2 + uSeed * 9.0) + 0.55 * sin(p.x * 0.39 - uTime * 7.4 + uSeed * 4.0));
    // The meniscus: water climbing the glass at each side.
    float climb = -R * 0.1 * exp(-max(0.0, hw - abs(p.x)) / (R * 0.1));
    float ry = hw * 0.15 * sqrt(max(0.0, 1.0 - (p.x / hw) * (p.x / hw)));
    float mid = ws + wave + climb;
    float front = mid + ry;
    float back = mid - ry;
    float inside = fill(di);
    float body = inside * smoothstep(front - uPx, front + uPx, p.y);
    float nx = p.x / Ri;
    float depth = clamp((p.y - ws) / max(bottom - ws, 1.0), 0.0, 1.0);

    float3 w = mix(lit * 1.08, uCol, smoothstep(0.0, 0.45, depth));
    w = mix(w, uCol * 0.5, depth * depth * 0.85);
    // A cylinder of water is a lens: dim at the walls, bright off centre.
    w *= 0.62 + 0.46 * (1.0 - nx * nx * nx * nx);
    w += lit * 0.2 * exp(-pow((nx - 0.52) / 0.2, 2.0)) * (1.0 - 0.45 * depth);
    // Cloudiness, slowly turning over.
    float cloud = noise(float2(p.x * 0.09 + uSeed * 40.0, p.y * 0.055 - uTime * 0.05));
    w *= 0.93 + 0.15 * cloud;
    // The bowl gathers the light at the side away from the lamp.
    float2 q = p - float2(0.0, yc);
    if (q.y > -R * 0.2) {
      float r = length(q) / Ri;
      float toward = max(0.0, dot(normalize(q + 0.001), normalize(float2(0.55, 0.83))));
      w += (lit * 0.62 + 0.14) * smoothstep(0.5, 0.86, r) * (1.0 - smoothstep(0.88, 1.0, r)) * toward * toward * toward * 0.8;
    }
    // Natural water is never neon: ease off the colour and round off the peaks.
    w = mix(w, float3(dot(w, float3(0.3, 0.59, 0.11))), 0.14);
    float peak = max(w.r, max(w.g, w.b));
    w *= peak > 0.72 ? (0.72 + (peak - 0.72) * 0.42) / peak : 1.0;
    o = over(o, w, body * 0.95);

    // Specks held in the water.
    for (int i = 0; i < 5; i++) {
      float n = float(i) + uSeed * 57.0;
      float2 m = float2((hash(n) - 0.5) * 1.5 * Ri + sin(uTime * 0.3 + n) * 1.6,
                        mix(ws + R * 0.35, bottom - R * 0.45, fract(hash(n + 3.0) + uTime * 0.004)));
      float s = 0.45 + 0.4 * hash(n + 7.0);
      o = over(o, lit * 1.2 + 0.25, body * 0.4 * (1.0 - smoothstep(s, s + 0.6, length(p - m))));
    }
    if (uBubbles > 0.01) {
      for (int i = 0; i < 9; i++) {
        float n = float(i) * 3.7 + uSeed * 31.0;
        float rise = fract(uTime * (0.55 + 0.7 * hash(n)) + hash(n + 1.0));
        float r = R * (0.045 + 0.085 * hash(n + 2.0)) * (0.7 + 0.5 * rise);
        float2 b = float2((hash(n + 4.0) - 0.5) * 1.25 * Ri + sin(uTime * 6.0 + n) * R * 0.06,
                          mix(bottom - R * 0.3, ws + r, rise));
        float bd = length(p - b) - r;
        o = over(o, lit * 0.6 + 0.5, body * uBubbles * 0.8 * (1.0 - smoothstep(0.35, 1.0, abs(bd))));
        o = over(o, float3(1.0), body * uBubbles * 0.9 * (1.0 - smoothstep(0.2, 0.9, length(p - b + r * 0.4))));
      }
    }

    // The surface itself, seen a little from above, with a bright lip.
    float disc = inside * smoothstep(back - uPx, back + uPx, p.y) * (1.0 - smoothstep(front - uPx, front + uPx, p.y));
    float3 top = mix(lit, float3(1.0), 0.34 + 0.22 * clamp(-nx, 0.0, 1.0));
    o = over(o, top, disc * 0.88);
    o = over(o, uCol * 0.55, inside * 0.35 * exp(-abs(p.y - back) / 0.55));
    o = over(o, mix(lit, float3(1.0), 0.75), inside * 0.8 * exp(-abs(p.y - front) / 0.6));
  }

  // Cork: tapered, pressed into the neck, specked.
  if (uCork > 0.001) {
    float2 k = p + float2(0.0, uCorkY);
    float ct = -R * 0.72;
    float cb = R * 0.62;
    float v = clamp((k.y - ct) / (cb - ct), 0.0, 1.0);
    float half_ = mix(Ri * 1.0, Ri * 0.84, v);
    float cap = R * 0.15 * sqrt(max(0.0, 1.0 - (k.x / half_) * (k.x / half_)));
    float side = clamp(0.5 - (abs(k.x) - half_) / uPx, 0.0, 1.0);
    float corkMask = side * smoothstep(ct - cap - uPx, ct - cap, k.y) * (1.0 - smoothstep(cb + cap - uPx, cb + cap, k.y));
    float grain = noise(k * float2(0.55, 0.8) + uSeed * 80.0);
    float pits = smoothstep(0.7, 0.86, noise(k * float2(0.75, 1.15) + uSeed * 31.0));
    float3 kc = float3(0.765, 0.585, 0.375) * (0.86 + 0.26 * grain);
    float kx = k.x / half_;
    kc *= 1.1 - 0.42 * smoothstep(-0.35, 1.0, kx) - 0.18 * smoothstep(0.6, 1.0, -kx);
    kc = mix(kc, float3(0.4, 0.26, 0.13), pits * 0.65);
    float face = 1.0 - smoothstep(ct + cap - uPx, ct + cap, k.y);
    kc = mix(kc, float3(0.86, 0.69, 0.48) * (0.9 + 0.2 * grain) * (1.0 - pits * 0.3), face);
    // Behind glass once it is below the rim.
    float sunk = smoothstep(-0.5, 1.0, p.y);
    kc = mix(kc, kc * 0.82 + float3(0.06, 0.09, 0.09), sunk);
    o = over(o, kc, corkMask * uCork);
  }

  // The front of the glass: walls first.
  float along = p.y < yc ? p.y : yc + atan(p.y - yc, max(abs(p.x), 0.001)) * R;
  float dash = smoothstep(0.2, 0.3, abs(fract(along / (R * 0.36)) - 0.5) + 0.02);
  float line = glass * exp(-pow(max(0.0, abs(d + 0.9) - 0.4) / 0.6, 2.0));
  o = over(o, float3(0.45, 0.59, 0.61), line * mix(dash * 0.95, 0.85, uSolid) * step(1.0, p.y));
  o = over(o, float3(0.36, 0.52, 0.55), glass * smoothstep(0.7, 1.0, abs(x)) * 0.3 * uSolid);
  o = over(o, float3(1.0), glass * exp(-abs(di + 0.3) / 0.55) * 0.35 * uSolid);

  // Then its reflections: a window streak, a fine second, a return on the right.
  float top = smoothstep(R * 0.3, R * 0.62, p.y);
  float fade = 1.0 - smoothstep(yc - R * 0.35, yc + R * 0.25, p.y);
  float shine = mix(0.42, 1.0, uSolid);
  float streak = 1.0 - smoothstep(R * 0.085, R * 0.085 + 1.1, abs(p.x + R * 0.56));
  o = over(o, float3(1.0), streak * top * fade * 0.78 * shine);
  float fine = 1.0 - smoothstep(R * 0.02, R * 0.02 + 0.8, abs(p.x + R * 0.33));
  o = over(o, float3(1.0), fine * top * (1.0 - smoothstep(H * 0.42, H * 0.6, p.y)) * 0.5 * shine);
  float right = 1.0 - smoothstep(0.3, 1.3, abs(p.x - R * 0.78));
  o = over(o, float3(1.0), right * smoothstep(H * 0.2, H * 0.4, p.y) * fade * 0.4 * uSolid);
  float2 g = p - float2(0.0, yc);
  float arc = (1.0 - smoothstep(0.4, 1.5, abs(length(g) - R * 0.8)))
    * smoothstep(0.82, 0.98, dot(normalize(g + 0.001), normalize(float2(-0.72, 0.6))));
  o = over(o, float3(1.0), arc * 0.6 * shine * step(0.0, g.y));

  // The rolled rim.
  float rimHalf = R * 0.125;
  float dr = box(p, float2(R * 1.14, rimHalf), rimHalf);
  float ry2 = p.y / rimHalf;
  float3 rc = mix(float3(0.83, 0.905, 0.91), float3(0.47, 0.61, 0.635), smoothstep(-0.6, 1.0, ry2));
  rc = mix(rc, float3(1.0), exp(-pow((ry2 + 0.35) / 0.3, 2.0)) * (0.55 + 0.4 * exp(-pow((x + 0.55) / 0.25, 2.0))));
  rc *= 1.0 - 0.16 * smoothstep(0.6, 1.15, abs(x));
  o = over(o, rc, fill(dr) * mix(0.7, 0.96, uSolid));
  o = over(o, float3(0.07, 0.2, 0.24), glass * exp(-max(0.0, p.y - rimHalf) / 1.6) * step(rimHalf, p.y) * 0.22);

  return half4(o * uAlpha);
}`);

export const woodShader = compile(`
uniform float2 uX;      // left and right end
uniform float uTop;
uniform float uDepth;   // height of the top face, seen at an angle
uniform float uFront;
uniform float uLeft;    // first column
uniform float uPitch;
uniform float uR;
uniform float uSeed;
uniform float uPx;

float hash2(float2 p) { return fract(sin(dot(p, float2(12.9898, 78.233))) * 43758.5453); }
float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + float2(1.0, 0.0)), f.x),
             mix(hash2(i + float2(0.0, 1.0)), hash2(i + float2(1.0, 1.0)), f.x), f.y);
}
float grain(float2 p) {
  float bend = noise(p * float2(0.012, 0.05) + uSeed) * 9.0;
  float rings = 0.5 + 0.5 * sin((p.y + bend) * 1.15 + noise(p * float2(0.03, 0.4) + uSeed) * 3.0);
  float fibre = noise(p * float2(0.07, 2.1) + uSeed * 3.0);
  return rings * 0.55 + fibre * 0.45;
}

half4 main(float2 p) {
  float edge = uTop + uDepth;
  float foot = edge + uFront;
  float inset = (1.0 - clamp((p.y - uTop) / uDepth, 0.0, 1.0)) * uDepth * 0.7;
  float across = clamp((p.x - uX.x - inset) / uPx, 0.0, 1.0) * clamp((uX.y - inset - p.x) / uPx, 0.0, 1.0);

  if (p.y >= foot) {
    float ends = smoothstep(uX.x, uX.x + 14.0, p.x) * (1.0 - smoothstep(uX.y - 6.0, uX.y + 8.0, p.x));
    float a = exp(-(p.y - foot) / 4.5) * 0.34 * ends;
    return half4(float4(float3(0.1, 0.15, 0.14) * a, a));
  }
  float down = clamp((p.y - uTop) / uPx, 0.0, 1.0);
  float g = grain(p);
  float3 col;
  if (p.y < edge) {
    float v = (p.y - uTop) / uDepth;
    col = mix(float3(0.7, 0.51, 0.325), float3(0.8, 0.605, 0.4), v) * (0.88 + 0.2 * g);
    // Sockets the vials stand in.
    float column = floor((p.x - uLeft) / uPitch);
    float cx = uLeft + (column + 0.5) * uPitch;
    float2 q = (p - float2(cx, uTop + uDepth * 0.54)) / float2(uR * 0.9, uDepth * 0.36);
    float hole = 1.0 - smoothstep(0.86, 1.0, length(q));
    float lip = exp(-pow((length(q) - 1.06) / 0.07, 2.0)) * step(0.0, q.y);
    float within = step(uX.x + uR, cx) * step(cx, uX.y - uR);
    col = mix(col, float3(0.3, 0.185, 0.095) * (0.75 + 0.4 * smoothstep(-1.0, 1.0, q.y)), hole * within * 0.85);
    col += 0.12 * lip * within;
  } else {
    float v = (p.y - edge) / uFront;
    col = mix(float3(0.7, 0.505, 0.315), float3(0.54, 0.37, 0.215), smoothstep(0.0, 0.75, v)) * (0.8 + 0.3 * g);
    col = mix(col, float3(0.43, 0.29, 0.165), smoothstep(0.76, 0.8, v) * 0.75);
    col += 0.2 * exp(-(p.y - edge) / 0.9);
  }
  float a = across * down;
  return half4(float4(clamp(col, 0.0, 1.0) * a, a));
}`);
