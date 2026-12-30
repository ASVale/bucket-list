import { Circle, G, Path } from 'react-native-svg';

import { Eye, Stroke, type ArtProps } from '../parts';

const BLAZE =
  'M10 100Q3 52 13 34Q15 45 22 41Q17 24 30 11Q30 24 38 22Q40 9 50 3Q60 9 62 22Q70 24 70 11Q83 24 78 41Q85 45 87 34Q97 52 90 100Z';

/** Glorious burning phoenix in a sensible buttoned cardigan, singed at one cuff. */
export default function PhoenixInCardigan({ c, fine }: ArtProps) {
  return (
    <>
      <Path d={BLAZE} fill={c.red} />
      <G transform="matrix(.8 0 0 .92 10 8)">
        <Path d={BLAZE} fill={c.coral} />
      </G>
      <G transform="matrix(.6 0 0 .86 20 14)">
        <Path d={BLAZE} fill={c.yellow} />
      </G>
      {/* The cardigan. */}
      <Path d="M24 100Q22 71 37 61Q44 57.5 50 57.5Q56 57.5 63 61Q78 71 76 100Z" fill={c.teal} />
      <Path d="M42 59.5L50 78L58 59.5Q50 56 42 59.5Z" fill={c.red} />
      <Stroke d="M41.5 60L50 78.5L58.5 60M50 78.5V100" s={c.navy} w={2} />
      <Circle cx={54.5} cy={84} r={2.2} fill={c.cut} />
      <Circle cx={54.5} cy={93} r={2.2} fill={c.cut} />
      {/* One sleeve up, and what became of its cuff. */}
      <Path d="M17 57Q13 46 20 38Q20 45 24 43Q22 50 26 56Z" fill={c.yellow} />
      <Path d="M30 82Q15 78 15 61L26 59Q27 68 36 71Z" fill={c.teal} />
      <Path d="M13.5 63L15 56L17.8 59.5L20.3 55L22.8 59L25.8 55.5L27.5 61.5Z" fill={c.ink} />
      {fine ? (
        <>
          <Stroke d="M19 34Q16 30 19 27Q22 24 19 20" s={c.grey} w={1.3} />
          <Stroke d="M36 68V100M64 68V100" s={c.navy} w={1} />
        </>
      ) : null}
      {/* The head. */}
      <Path
        d="M37.5 39Q37.5 29 44 27L43 19L48 25L50 16L52 25L57 19L56 27Q62.5 29 62.5 39Q62.5 52 50 52Q37.5 52 37.5 39Z"
        fill={c.red}
      />
      <Path d="M45.5 41.5H54.5L50 50Z" fill={c.mustard} />
      <Eye x={44} y={37} r={2.4} c={c} fine={fine} />
      <Eye x={56} y={37} r={2.4} c={c} fine={fine} />
    </>
  );
}
