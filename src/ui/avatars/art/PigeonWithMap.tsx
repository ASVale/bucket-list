import { Circle, Path } from 'react-native-svg';

import { Eye, Plate, Stroke, type ArtProps } from '../parts';

/** City pigeon in profile, holding a map upside down with complete confidence. */
export default function PigeonWithMap({ c, fine }: ArtProps) {
  return (
    <>
      <Path d="M18 68L2 84L24 84Z" fill={c.slate} />
      <Stroke d="M32 86V94M27 95H37M44 86V94M39 95H49" s={c.coral} w={2.2} />
      <Path d="M28 34Q10 50 14 70Q18 88 40 88Q58 88 58 66Q58 46 50 34Z" fill={c.grey} />
      <Circle cx={38} cy={27} r={12.5} fill={c.grey} />
      <Path d="M27 34Q38 41 50 34Q53 42 51 49Q38 55 25 46Q25 40 27 34Z" fill={c.teal} />
      <Path d="M25 46Q38 55 51 49Q51 53 50 56Q38 60 26 52Z" fill={c.plum} />
      <Path d="M49 22L62 27.5L49 31Z" fill={c.slate} />
      <Circle cx={50} cy={23.5} r={2.6} fill={c.cut} />
      <Eye x={40} y={25} r={2.2} c={c} fine={fine} on={c.coral} />
      {/* The map. North is at the bottom. */}
      <Path d="M52 50L65 46L78 50L91 46V76L78 80L65 76L52 80Z" fill={c.cut} />
      <Plate>
        <Stroke d="M57 73Q62 60 70 64T85 55" s={c.red} w={1.6} />
        <Path d="M85 61Q81.5 56 85 52Q88.5 56 85 61Z" fill={c.red} />
      </Plate>
      {fine ? (
        <>
          <Stroke d="M65 46V76M78 50V80" s={c.sand} w={1} />
          <Stroke d="M58 54V62M55.8 59.5L58 62.5L60.2 59.5" s={c.ink} w={1.1} />
          <Stroke d="M70 71H75M82 68H87M82 72H85" s={c.grey} w={1} />
        </>
      ) : null}
      {/* The wing that holds it, with its two bars. */}
      <Path d="M20 54Q34 46 46 56Q56 60 58 68Q50 72 44 70Q36 84 22 80Q14 68 20 54Z" fill={c.slate} />
      <Stroke d="M25 72Q32 70 37 62M31 77Q38 74 43 66" s={c.ink} w={2.4} />
    </>
  );
}
