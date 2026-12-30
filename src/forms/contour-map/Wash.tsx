import { FilterMode, ImageShader, MipmapMode, Path, Shader, Skia, type SkPath } from '@shopify/react-native-skia';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { blotTile, TILE } from './grain';
import { pooled, type Paint } from './palette';

/**
 * One wash of watercolour inside one line. It runs out from where the brush
 * touched, wet at the front, and dries unevenly: thin in places, darker where it
 * pooled. The same few sums run whether it is wet or has been dry for years.
 */
const SOURCE = `
uniform shader blot;
uniform float3 paint;
uniform float3 dark;
uniform float2 brush;
uniform float front;
uniform float soft;
uniform float across;
uniform float strength;

half4 main(float2 p) {
  float2 at = p / across * ${TILE}.0;
  float slow = blot.eval(at).r - 0.5;
  float grain = blot.eval(at * 5.3 + 31.0).g - 0.5;
  float reach = distance(p, brush) + slow * soft * 2.4;
  float cover = 1.0 - smoothstep(front - soft * 0.35, front, reach);
  float wet = smoothstep(front - soft * 1.6, front - soft * 0.2, reach) * cover;
  float3 tone = mix(paint, dark, clamp(slow * 0.62 + grain * 0.2 + wet * 0.55, -0.12, 0.8));
  float alpha = cover * strength * clamp(0.93 - slow * 0.24 - grain * 0.1, 0.0, 1.0);
  return half4(half3(clamp(tone, 0.0, 1.0)) * alpha, alpha);
}`;

let effect: ReturnType<typeof Skia.RuntimeEffect.Make> | undefined;

const part = (paint: Paint) => paint.map((value) => value / 255);
const DRY = 1e9;
const SMOOTH = { filter: FilterMode.Linear, mipmap: MipmapMode.None };

export interface WashProps {
  path: SkPath;
  paint: Paint;
  /** Where the brush went down, and how far there is to go from it. */
  brush: { x: number; y: number };
  reach: number;
  /** 0 to 1 as it runs; leave out for one long dry. */
  run?: SharedValue<number>;
  /** When in the run this wash starts, and how much of it it takes. */
  from?: number;
  takes?: number;
  /** Units across one tile of blotches. */
  across: number;
  /** Paint pooled along the edge once it is dry, this many units wide. */
  pool?: SharedValue<number>;
}

export function Wash(props: WashProps) {
  return props.run ? <Running {...props} run={props.run} /> : <Dry {...props} />;
}

function Dry({ path, paint, brush, across, pool }: WashProps) {
  const uniforms = { paint: part(paint), dark: part(pooled(paint)), brush: [brush.x, brush.y], front: DRY, soft: 1, across, strength: 1 };
  return <Painted path={path} uniforms={uniforms} pool={pool} edge={{ ...uniforms, paint: uniforms.dark, strength: 0.42 }} />;
}

function Running({ path, paint, brush, reach, run, from = 0, takes = 1, across }: WashProps & { run: SharedValue<number> }) {
  const [light, dark] = [part(paint), part(pooled(paint))];
  const [x, y] = [brush.x, brush.y];
  const uniforms = useDerivedValue(() => {
    const t = Math.min(1, Math.max(0, (run.get() - from) / takes));
    const soft = reach * 0.16;
    return { paint: light, dark, brush: [x, y], front: t >= 1 ? DRY : t * (reach + soft * 3), soft, across, strength: Math.min(1, 0.35 + t) };
  });
  return <Painted path={path} uniforms={uniforms} />;
}

type Uniforms = React.ComponentProps<typeof Shader>['uniforms'];

function Painted({ path, uniforms, edge, pool }: { path: SkPath; uniforms: Uniforms; edge?: Uniforms; pool?: SharedValue<number> }) {
  effect ??= Skia.RuntimeEffect.Make(SOURCE);
  const tile = blotTile();
  if (!effect || !tile) return null;
  const noise = <ImageShader image={tile} tx="repeat" ty="repeat" fit="none" sampling={SMOOTH} />;
  return (
    <>
      <Path path={path} fillType="evenOdd"><Shader source={effect} uniforms={uniforms}>{noise}</Shader></Path>
      {pool && edge ? (
        <Path path={path} style="stroke" strokeWidth={pool} strokeJoin="round"><Shader source={effect} uniforms={edge}>{noise}</Shader></Path>
      ) : null}
    </>
  );
}
