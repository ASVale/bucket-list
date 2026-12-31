import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { C } from './palette';

const n = (value: number) => value.toFixed(2);

/** A printer's swelled rule: hair-fine at its ends, thickest where it meets the lozenge. */
export const SwelledRule = memo(function SwelledRule({ width, color = C.gold }: { width: number; color?: string }) {
  const mid = width / 2;
  const gap = 15;
  const half = (way: 1 | -1) =>
    `M${n(mid + way * width / 2)} 6 Q${n(mid + way * (gap + width * 0.16))} 5.7 ${n(mid + way * gap)} 5 L${n(mid + way * (gap - 3))} 6 L${n(mid + way * gap)} 7 Q${n(mid + way * (gap + width * 0.16))} 6.300 ${n(mid + way * width / 2)} 6Z`;
  return (
    <Svg width={width} height={12}>
      <Path d={half(1) + half(-1)} fill={color} />
      <Path d={`M${n(mid - 8.5)} 6 L${n(mid)} 1.600 L${n(mid + 8.5)} 6 L${n(mid)} 10.400Z`} fill="none" stroke={color} strokeWidth={1.1} strokeLinejoin="miter" />
      <Path d={`M${n(mid - 3)} 6 L${n(mid)} 4.400 L${n(mid + 3)} 6 L${n(mid)} 7.600Z`} fill={color} />
    </Svg>
  );
});

/** The border of a title card: a fine line and a finer, stepped at the corners, with a fan in each. `inset` keeps it off an edge that is not straight. */
export const CardFrame = memo(function CardFrame({ width, height, line = C.lamp, corner = C.gold, inset = 0 }: { width: number; height: number; line?: string; corner?: string; inset?: number }) {
  const stepped = (from: number, step: number) => {
    const [l, t, r, b] = [from + inset, from + inset, width - from - inset, height - from - inset];
    return `M${l + step * 2} ${t} H${r - step * 2} V${t + step} H${r - step} V${t + step * 2} H${r} V${b - step * 2} H${r - step} V${b - step} H${r - step * 2} V${b} H${l + step * 2} V${b - step} H${l + step} V${b - step * 2} H${l} V${t + step * 2} H${l + step} V${t + step} H${l + step * 2}Z`;
  };
  // Five blades from the corner, the middle one longest.
  const fan = [0.16, 0.47, 0.785, 1.1, 1.41]
    .map((angle, at) => {
      const reach = [11, 15, 18, 15, 11][at];
      return `M${n(Math.cos(angle) * 5)} ${n(Math.sin(angle) * 5)} L${n(Math.cos(angle) * reach)} ${n(Math.sin(angle) * reach)}`;
    })
    .join('');
  const fanAt = inset + 14;
  const corners: [number, number, number, number][] = [[fanAt, fanAt, 1, 1], [width - fanAt, fanAt, -1, 1], [fanAt, height - fanAt, 1, -1], [width - fanAt, height - fanAt, -1, -1]];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height}>
        <Path d={stepped(0.75, 5)} fill="none" stroke={line} strokeOpacity={0.3} strokeWidth={0.8} />
        <Path d={stepped(5.5, 5)} fill="none" stroke={line} strokeOpacity={0.72} strokeWidth={1.1} />
        {corners.map(([x, y, sx, sy]) => (
          <G key={`${sx}${sy}`} transform={`translate(${x} ${y}) scale(${sx} ${sy})`}>
            <Path d={fan} stroke={corner} strokeWidth={0.9} strokeLinecap="round" />
            <Path d="M4.400 0 A4.400 4.400 0 0 1 0 4.400" fill="none" stroke={corner} strokeWidth={0.9} />
          </G>
        ))}
      </Svg>
    </View>
  );
});

/** The outline of a plate with a bite out of each corner. */
export function plateOutline(w: number, h: number, inset: number, bite: number): string {
  const [l, t, r, b] = [inset, inset, w - inset, h - inset];
  const arc = (x: number, y: number) => `A${bite} ${bite} 0 0 0 ${n(x)} ${n(y)}`;
  return `M${l + bite} ${t} H${r - bite} ${arc(r, t + bite)} V${b - bite} ${arc(r - bite, b)} H${l + bite} ${arc(l, b - bite)} V${t + bite} ${arc(l + bite, t)}Z`;
}

const GLOW = Array.from({ length: 9 }, (_, at) => 38 - at * 4);

/** What a button is lettered on: `lit` is projector light itself, `line` only its outline, `dark` an outline on a plate of its own. */
export const Plate = memo(function Plate({ width, height, look, color = C.gold }: { width: number; height: number; look: 'lit' | 'line' | 'dark'; color?: string }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width + 40} height={height + 40} viewBox={`-20 -20 ${width + 40} ${height + 40}`} style={styles.plate}>
        {look === 'lit' ? (
          <>
            {/* Light spreads from its true outline, bites and all. */}
            {GLOW.map((wide) => <Path key={wide} d={plateOutline(width, height, 0.5, 8)} fill="none" stroke="#FFFFF0" strokeOpacity={0.016} strokeWidth={wide} strokeLinejoin="round" />)}
            <Path d={plateOutline(width, height, 0.5, 8)} fill={C.lamp} />
            <Path d={plateOutline(width, height, 4.5, 7)} fill="none" stroke={C.ink} strokeOpacity={0.75} strokeWidth={0.9} />
          </>
        ) : (
          <>
            <Path d={plateOutline(width, height, 0.8, look === 'dark' ? 8 : 6)} fill={look === 'dark' ? C.plate : 'none'} stroke={color} strokeWidth={look === 'dark' ? 1.4 : 1.1} />
            {look === 'dark' ? <Path d={plateOutline(width, height, 4.8, 7)} fill="none" stroke={color} strokeOpacity={0.45} strokeWidth={0.8} /> : null}
          </>
        )}
      </Svg>
    </View>
  );
});

/**
 * The cue mark: the oval scratched into the top corner of the last frames to tell
 * the projectionist the reel is ending. Scratched by hand, so each has its own wobble.
 */
export const CueMark = memo(function CueMark({ seed, size = 26, weight = 1.3, filled = false, color = C.lamp }: { seed: number; size?: number; weight?: number; filled?: boolean; color?: string }) {
  const c = size / 2;
  const ring = (radius: number, turn: number) => {
    const points = Array.from({ length: 14 }, (_, at) => {
      const angle = (at / 14) * Math.PI * 2 + seed * 6 + turn;
      const off = radius + Math.sin(angle * 3 + seed * 40) * 0.24 + Math.sin(angle * 5 + turn + seed * 17) * 0.14;
      return [c + Math.cos(angle) * off, c + Math.sin(angle) * off * 0.8];
    });
    return points.map(([x, y], at) => {
      const [bx, by] = points[(at + 1) % points.length];
      return `${at ? 'Q' : `M${n((points[13][0] + x) / 2)} ${n((points[13][1] + y) / 2)}Q`}${n(x)} ${n(y)} ${n((x + bx) / 2)} ${n((y + by) / 2)}`;
    }).join('') + 'Z';
  };
  return (
    <Svg width={size} height={size}>
      {filled ? <Path d={ring(c - 5.5, 1)} fill={color} /> : null}
      <Path d={ring(c - 2.2, 0)} fill="none" stroke={color} strokeWidth={weight} />
      {filled ? null : <Path d={ring(c - 5.200, 2.300)} fill="none" stroke={color} strokeOpacity={0.55} strokeWidth={weight * 0.62} />}
    </Svg>
  );
});

/** A die that has just stopped rolling. */
export const Die = memo(function Die({ size = 24, color = C.ink, paper = C.lamp }: { size?: number; color?: string; paper?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 26 26">
      <G transform="rotate(-11 13 13)">
        <Path d="M6.200 3.600 Q13 3 19.900 3.600 Q22.300 3.900 22.500 6.200 Q23 13 22.500 19.900 Q22.200 22.300 19.900 22.500 Q13 23 6.200 22.500 Q3.800 22.200 3.600 19.900 Q3 13 3.600 6.200 Q3.900 3.800 6.200 3.600Z" fill={color} />
        {[[8.300, 8.300], [17.800, 8.300], [13, 13.100], [8.300, 17.800], [17.800, 17.800]].map(([x, y]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={1.85} fill={paper} />)}
      </G>
    </Svg>
  );
});

/** Two small arrowheads, the way the credits go. */
export const Upward = memo(function Upward({ size = 14, color = C.lit }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 14 14">
      <Path d="M2.500 7 L7 2.500 L11.500 7 M2.500 12 L7 7.500 L11.500 12" fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="miter" />
    </Svg>
  );
});

/** The old machine from the box at the back, drawn as an engraver would: line only, and its beam. */
export const Projector = memo(function Projector({ width, color, body }: { width: number; color: string; body: string }) {
  const reel = (x: number, y: number, r: number, turn: number) => (
    <G key={x}>
      <Circle cx={x} cy={y} r={r} stroke={color} strokeWidth={1.3} fill="none" />
      <Circle cx={x} cy={y} r={r - 3} stroke={color} strokeOpacity={0.5} strokeWidth={0.7} fill="none" />
      <Circle cx={x} cy={y} r={r * 0.15} stroke={color} strokeWidth={1} fill="none" />
      {Array.from({ length: 5 }, (_, at) => {
        const angle = turn + (at / 5) * Math.PI * 2;
        return <Circle key={at} cx={x + Math.cos(angle) * r * 0.52} cy={y + Math.sin(angle) * r * 0.52} r={r * 0.21} stroke={color} strokeOpacity={0.85} strokeWidth={0.9} fill="none" />;
      })}
    </G>
  );
  return (
    <Svg width={width} height={width * 0.58} viewBox="0 0 200 116">
      {/* The beam, stronger near the lens. */}
      {[0, 1, 2, 3, 4, 5, 6].map((at) => {
        const y = 28 + at * 11.500;
        return <Path key={at} d={`M137 ${61 + at * 1.300} L${n(196)} ${y}`} stroke={color} strokeOpacity={at === 0 || at === 6 ? 0.42 : 0.14} strokeWidth={0.8} strokeDasharray={at === 0 || at === 6 ? undefined : [9, 5]} />;
      })}
      {reel(44, 27, 24, 0.3)}
      {reel(91, 30, 20, 1)}
      {/* The film, down off one reel, through the gate and up to the other. */}
      <Path d="M22 36 C26 56 40 52 46 60 M108 40 C112 50 104 52 98 58" stroke={color} strokeOpacity={0.7} strokeWidth={0.9} fill="none" />
      <Path d="M38 57 H104 L109 62 V88 H34 V61Z" stroke={color} strokeWidth={1.4} fill={body} strokeLinejoin="round" />
      <Path d="M109 60 H121 V72 H109 M121 57.500 H136 V74.500 H121Z M126 57.500 V74.500 M130 57.500 V74.500" stroke={color} strokeWidth={1.2} fill="none" />
      {/* Lamp house louvres, a door with its catch, and the crank. */}
      <Path d="M41 65 H54 M41 69 H54 M41 73 H54 M41 77 H54" stroke={color} strokeOpacity={0.75} strokeWidth={0.9} />
      <Path d="M63 63 H96 V82 H63Z M91 71 V75" stroke={color} strokeOpacity={0.8} strokeWidth={0.9} fill="none" />
      <Circle cx={74} cy={72.500} r={4.400} stroke={color} strokeWidth={0.9} fill="none" />
      <Path d="M74 72.500 L82 79 M80.500 80.500 L84 77.500" stroke={color} strokeWidth={1.1} />
      {/* Its stand, one foot on a folded programme to stop the wobble. */}
      <Path d="M28 88 H115 V92 H28Z M44 92 L30 112 M100 92 L114 109.500 M71 92 V112 M38 101 H107" stroke={color} strokeWidth={1.2} fill="none" />
      <Path d="M107 109.700 H122 V112 H107Z M107 110.800 H122" stroke={color} strokeOpacity={0.75} strokeWidth={0.7} fill="none" />
      <Path d="M18 112.700 H134" stroke={color} strokeOpacity={0.4} strokeWidth={0.7} />
    </Svg>
  );
});

const styles = StyleSheet.create({ plate: { position: 'absolute', left: -20, top: -20 } });
