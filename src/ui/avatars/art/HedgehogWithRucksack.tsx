import { Circle, Ellipse, Path } from 'react-native-svg';

import { Eye, Plate, Stroke, type ArtProps } from '../parts';

/** Round hedgehog with a canvas rucksack; a leaf and a train ticket have stuck. */
export default function HedgehogWithRucksack({ c, fine }: ArtProps) {
  return (
    <>
      <Ellipse cx={30} cy={88} rx={6} ry={3} fill={c.ink} />
      <Ellipse cx={60} cy={88} rx={6} ry={3} fill={c.ink} />
      <Path
        d="M14 78L8 70L15 67L10 58L18 57L15 47L23 48L22 38L30 42L31 31L38 37L42 27L48 35L54 27L58 36L65 31L66 41L74 40Q76 60 70 78Z"
        fill={c.umber}
      />
      <Path d="M58 47Q74 48 91 65Q89 72 80 74Q72 86 56 86H26Q16 86 14 78H50Q58 66 58 47Z" fill={c.sand} />
      <Circle cx={61} cy={50} r={4.6} fill={c.brown} />
      <Circle cx={90.5} cy={65.5} r={3.4} fill={c.ink} />
      <Eye x={73} y={60} c={c} fine={fine} />
      {fine ? <Stroke d="M76 72Q80 73.5 83 71" s={c.ink} w={1.3} /> : null}
      {/* The rucksack. */}
      <Stroke d="M44 44Q58 52 54 80" s={c.ink} w={2.2} />
      <Path d="M20 50Q20 40 30 40H40Q50 40 50 50V66Q50 71 45 71H25Q20 71 20 66Z" fill={c.red} />
      <Path d="M20 50Q20 40 30 40H40Q50 40 50 50V53H20Z" fill={c.rust} />
      <Plate>
        <Path d="M33 51H37V57H33Z" fill={c.cut} />
        {fine ? <Stroke d="M26 61H44V67H26Z" s={c.cut} w={1.2} /> : null}
      </Plate>
      {/* A ticket and a leaf, speared in passing. */}
      <Path d="M5 46L18 40L21 47L8 53Z" fill={c.cut} />
      <Path d="M56 30Q57 19 68 16Q69 27 58 31Z" fill={c.mustard} />
      {fine ? (
        <>
          <Stroke d="M10 46.5L16 43.7M57 30.5L64 21" s={c.ink} w={1} />
          <Stroke
            d="M26 34L28 39M36 30L37 35M47 31L46 36M61 37L60 42M17 52L20 56M13 62L17 65"
            s={c.sand}
            w={1.2}
          />
        </>
      ) : null}
    </>
  );
}
