import { Circle, Ellipse, Path } from 'react-native-svg';

import { Eye, Plate, Stroke, type ArtProps } from '../parts';

/** Furry moth in striped pyjamas, gazing at a desk lamp with love. */
export default function MothByLamplight({ c, fine }: ArtProps) {
  return (
    <>
      {/* The lamp, and its light. */}
      <Path d="M60 33H84L96 100H50Z" fill={c.yellow} />
      <Stroke d="M72 17Q90 8 90 40L86 96" s={c.grey} w={2.6} />
      <Path d="M58 34Q59 16 72 16Q85 16 86 34Z" fill={c.red} />
      <Ellipse cx={72} cy={34.5} rx={7} ry={3} fill={c.cut} />
      <Path d="M49 24Q45 19.5 48.5 17.5Q51 16.5 52 19.5Q53.5 16.5 56 18Q58.5 20.5 53 26Z" fill={c.pink} />
      {/* The moth. */}
      <Path d="M27 49Q3 33 4 59Q6 73 25 68ZM37 49Q57 37 56 59Q54 71 39 68Z" fill={c.cut} />
      <Path d="M25 66Q9 72 14 84Q22 88 28 76ZM39 66Q52 72 49 84Q42 88 36 76Z" fill={c.sand} />
      <Plate>
        <Circle cx={13} cy={55} r={3.4} fill={c.sand} />
        <Circle cx={48} cy={56} r={3} fill={c.sand} />
      </Plate>
      <Ellipse cx={32} cy={68} rx={9.5} ry={19} fill={c.cut} />
      <Plate>
        <Stroke d="M25.5 61.5H38.5M24.5 69.5H39.5M25.5 77.5H38.5M29.5 85H34.5" s={c.blue} w={3.6} />
      </Plate>
      <Stroke d="M29 28Q24 16 15 15M36 28Q40 16 48 13" s={c.sand} w={1.8} />
      {fine ? (
        <>
          <Stroke
            d="M26 21L22 23M22.5 17.5L19 20M19 15.5L16.5 18.5M38.5 21L42.5 22.5M41.5 17L45 19M44.5 14.5L47.5 16.5"
            s={c.sand}
            w={1.1}
          />
          <Stroke d="M32 53V58" s={c.blue} w={1.1} />
          <Stroke d="M28 90V95H25M36 90V95H39" s={c.sand} w={1.6} />
        </>
      ) : null}
      <Path d="M22 39Q22 28 33 28Q44 28 44 39Q44 50 33 50Q22 50 22 39Z" fill={c.sand} />
      <Eye x={30} y={38} r={2.8} c={c} fine={fine} />
      <Eye x={39.5} y={37} r={2.8} c={c} fine={fine} />
      <Stroke d="M33 44Q36 46 39 43.5" s={c.ink} w={1.3} />
      <Path d="M24 50Q28 54 33 52.5Q38 54 42 50Q33 47 24 50Z" fill={c.cut} />
    </>
  );
}
