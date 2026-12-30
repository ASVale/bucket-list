import { Circle, G, Path, Rect } from 'react-native-svg';

import { Eye, Stroke, type ArtProps } from '../parts';

const FAN = [-78, -52, -26, 0, 26, 52, 78];

/** A peacock whose tail feathers each end in a small blank scorecard. */
export default function PeacockWithScorecards({ c, fine }: ArtProps) {
  return (
    <G transform="translate(0 -8)">
      <Path d="M8 76A42 42 0 0 1 92 76Z" fill={c.teal} />
      <Path d="M22 76A28 28 0 0 1 78 76Z" fill={c.green} />
      {FAN.map((turn) => (
        <G key={turn} transform={`rotate(${turn} 50 76)`}>
          {fine ? <Stroke d="M50 76V50" s={c.navy} w={1} /> : null}
          <Rect x={44} y={37.5} width={12} height={10} rx={1.6} fill={c.cut} />
          {fine ? <Stroke d="M46.5 41H53.5M46.5 44H51" s={c.sand} w={1} /> : null}
        </G>
      ))}
      {/* The bird itself, which knows how this looks. */}
      <Path d="M36 110Q34 80 43 70Q46 62 46 56H54Q54 62 57 70Q66 80 64 110Z" fill={c.navy} />
      <Circle cx={50} cy={54} r={8} fill={c.navy} />
      <Stroke d="M50 46V38M46.5 47L43.5 40M53.5 47L56.5 40" s={c.navy} w={1.3} />
      <Path
        d="M50 35A2 2 0 1 0 50 39A2 2 0 1 0 50 35ZM43 37A2 2 0 1 0 43 41A2 2 0 1 0 43 37ZM57 37A2 2 0 1 0 57 41A2 2 0 1 0 57 37Z"
        fill={c.mustard}
      />
      <Eye x={46.5} y={53} r={1.6} c={c} fine={fine} on={c.cut} />
      <Eye x={53.5} y={53} r={1.6} c={c} fine={fine} on={c.cut} />
      <Path d="M47.8 57H52.2L50 62Z" fill={c.mustard} />
      {fine ? (
        <Stroke d="M45 82Q50 86 55 82M44 90Q50 94 56 90M43.5 98Q50 102 56.5 98" s={c.teal} w={1.3} />
      ) : null}
    </G>
  );
}
