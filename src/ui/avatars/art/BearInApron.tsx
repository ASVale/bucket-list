import { Circle, Ellipse, Path } from 'react-native-svg';

import { Eye, Plate, Stroke, type ArtProps } from '../parts';

/** Large brown bear, small gingham apron, tasting from a wooden spoon. */
export default function BearInApron({ c, fine }: ArtProps) {
  return (
    <>
      <Path d="M6 100Q6 68 30 59H70Q94 68 94 100Z" fill={c.brown} />
      <Circle cx={29} cy={19} r={9} fill={c.brown} />
      <Circle cx={71} cy={19} r={9} fill={c.brown} />
      <Circle cx={29} cy={19} r={4.6} fill={c.sand} />
      <Circle cx={71} cy={19} r={4.6} fill={c.sand} />
      <Circle cx={50} cy={39} r={25} fill={c.brown} />
      <Ellipse cx={50} cy={48} rx={12} ry={10} fill={c.sand} />
      <Path d="M44.5 42.5Q50 39.5 55.5 42.5Q54.5 48 50 49Q45.5 48 44.5 42.5Z" fill={c.ink} />
      <Eye x={39} y={35} c={c} fine={fine} />
      <Eye x={61} y={35} c={c} fine={fine} />
      {fine ? <Stroke d="M35.5 29.5Q39 27.5 42.5 29M57.5 28Q61 25.5 64.5 27.5" s={c.umber} w={1.5} /> : null}
      {/* The apron, which was the largest they had. */}
      <Stroke d="M37 70Q33 62 39 60M63 70Q67 62 61 60" s={c.red} w={1.8} />
      <Path d="M36 69H64L66 96H34Z" fill={c.cut} />
      <Plate>
        <Stroke d="M41 69L40 96M50 69V96M59 69L60 96M35.5 76H64.5M35 84H65M34.5 92H65.5" s={c.red} w={2.6} />
      </Plate>
      {/* A taste. */}
      <Path d="M51.5 53Q55 59.5 58.5 54Z" fill={c.coral} />
      <Stroke d="M80 84L66 61" s={c.sand} w={3.6} />
      <Ellipse cx={63.5} cy={57.5} rx={6.5} ry={5} fill={c.sand} transform="rotate(-32 63.5 57.5)" />
      <Ellipse cx={80} cy={84} rx={8.5} ry={7.5} fill={c.umber} />
      {fine ? (
        <>
          <Stroke d="M67 46Q70 43 68 40M72 49Q75.5 46 73.5 42.5" s={c.cut} w={1.2} />
          <Stroke d="M76 80.5V84M80 79.5V83.5M84 80.5V84" s={c.brown} w={1.2} />
        </>
      ) : null}
    </>
  );
}
