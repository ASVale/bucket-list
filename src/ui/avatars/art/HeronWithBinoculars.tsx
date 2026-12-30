import { Ellipse, Path } from 'react-native-svg';

import { Eye, Stroke, type ArtProps } from '../parts';

/** Tall grey heron, neck in an S, binoculars far too small for its beak. */
export default function HeronWithBinoculars({ c, fine }: ArtProps) {
  return (
    <>
      <Path d="M24 100Q20 76 42 72Q64 72 74 100Z" fill={c.grey} />
      <Path d="M40 100Q42 84 58 82Q68 86 72 100Z" fill={c.slate} />
      <Stroke d="M35 30C35 46 60 44 55 59C52 68 42 68 43 80" s={c.grey} w={8.5} />
      {fine ? (
        <Stroke d="M47 100Q50 90 58 88M56 100Q58 94 63 93M36 76L33 86M41 78L40 88" s={c.cut} w={1.3} />
      ) : null}
      {/* The plume, the head, and a beak that goes on for some time. */}
      <Path d="M36 16Q22 12 8 24Q20 20 30 23ZM33 21Q20 22 11 33Q22 27 32 27Z" fill={c.ink} />
      <Path d="M42 24.5L92 32L42 31.5Z" fill={c.mustard} />
      <Ellipse cx={36.5} cy={25} rx={9} ry={8} fill={c.cut} />
      <Path d="M28.5 21.5Q36 13.5 44.5 21Q36 18.5 28.5 21.5Z" fill={c.ink} />
      <Eye x={37.5} y={24} r={2.2} c={c} fine={fine} />
      {/* The binoculars, perched where a heron's eyes are not. */}
      <Path d="M45.5 13.5H52L60 11V17L52 18.5H45.5Z" fill={c.slate} />
      <Path d="M43.5 18H51L60 15V28L51 25H43.5Z" fill={c.ink} />
      <Ellipse cx={60} cy={21.5} rx={2} ry={6.5} fill={c.sky} />
      <Ellipse cx={60} cy={14} rx={1.4} ry={3} fill={c.sky} />
      {fine ? <Stroke d="M44.5 25Q40 37 31.5 32" s={c.ink} w={1} /> : null}
    </>
  );
}
