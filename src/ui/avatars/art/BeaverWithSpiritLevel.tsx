import { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import { Eye, Stroke, type ArtProps } from '../parts';

/** Beaver in a tool belt, checking with a spirit level. The bubble is dead centre. */
export default function BeaverWithSpiritLevel({ c, fine }: ArtProps) {
  return (
    <>
      <Path d="M22 98Q4 84 10 62Q22 58 28 78Z" fill={c.umber} />
      {fine ? (
        <Stroke d="M11 68L22 76M10 76L22 85M15 62L25 69M20 64L13 74M24 72L15 84" s={c.brown} w={1} />
      ) : null}
      <Path d="M20 100Q20 68 36 59H64Q80 68 80 100Z" fill={c.brown} />
      <Circle cx={30} cy={19} r={6.5} fill={c.brown} />
      <Circle cx={70} cy={19} r={6.5} fill={c.brown} />
      <Circle cx={30} cy={19} r={3} fill={c.umber} />
      <Circle cx={70} cy={19} r={3} fill={c.umber} />
      <Path d="M25 39Q25 14 50 14Q75 14 75 39Q75 58 50 58Q25 58 25 39Z" fill={c.brown} />
      <Ellipse cx={41.5} cy={43} rx={10} ry={8.5} fill={c.sand} />
      <Ellipse cx={58.5} cy={43} rx={10} ry={8.5} fill={c.sand} />
      <Rect x={45} y={46} width={10} height={11} rx={1.8} fill={c.cut} />
      <Stroke d="M50 47V57" s={c.sand} w={1} />
      <Ellipse cx={50} cy={38.5} rx={5} ry={3.6} fill={c.ink} />
      <Eye x={39} y={30} c={c} fine={fine} />
      <Eye x={61} y={30} c={c} fine={fine} />
      {/* The tool belt. */}
      <Path d="M22 86Q50 93 78 86V94Q50 101 22 94Z" fill={c.sand} />
      <Path d="M56 89H68V100H56Z" fill={c.umber} />
      <Stroke d="M60 90V82M64.5 90V84" s={c.red} w={2.2} />
      {/* The level. */}
      <Rect x={11} y={64} width={78} height={12.5} rx={2} fill={c.yellow} />
      <Rect x={41} y={66.5} width={18} height={7.5} rx={3.7} fill={c.green} />
      <Ellipse cx={50} cy={70.2} rx={3.4} ry={2.5} fill={c.cut} />
      {fine ? (
        <>
          <Stroke d="M45.5 66.5V74M54.5 66.5V74" s={c.ink} w={0.8} />
          <Path
            d="M11 66Q11 64 13 64H16V76.5H13Q11 76.5 11 74.5ZM84 64H87Q89 64 89 66V74.5Q89 76.5 87 76.5H84Z"
            fill={c.umber}
          />
        </>
      ) : null}
      <Ellipse cx={28} cy={70.5} rx={5.5} ry={7.5} fill={c.umber} />
      <Ellipse cx={72} cy={70.5} rx={5.5} ry={7.5} fill={c.umber} />
    </>
  );
}
