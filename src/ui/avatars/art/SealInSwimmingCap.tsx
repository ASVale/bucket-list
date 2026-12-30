import { Circle, Ellipse, Path } from 'react-native-svg';

import { Eye, Stroke, type ArtProps } from '../parts';

function Flower({ x, y, c }: { x: number; y: number; c: ArtProps['c'] }) {
  return (
    <>
      <Circle
        cx={x}
        cy={y}
        r={3.3}
        fill="none"
        stroke={c.cut}
        strokeWidth={3.8}
        strokeLinecap="round"
        strokeDasharray="0.1 4.05"
      />
      <Circle cx={x} cy={y} r={2} fill={c.yellow} />
    </>
  );
}

/** Grey seal, rubber flower-petal swimming cap, goggles pushed up. */
export default function SealInSwimmingCap({ c, fine }: ArtProps) {
  return (
    <>
      <Path d="M24 100Q22 72 29 54Q31 32 50 32Q69 32 71 54Q78 72 76 100Z" fill={c.grey} />
      <Ellipse cx={43} cy={64} rx={8} ry={6.5} fill={c.cut} />
      <Ellipse cx={57} cy={64} rx={8} ry={6.5} fill={c.cut} />
      <Path d="M45.5 56.5Q50 54 54.5 56.5L50 62Z" fill={c.ink} />
      <Eye x={38.5} y={51} r={3.6} c={c} fine={fine} />
      <Eye x={61.5} y={51} r={3.6} c={c} fine={fine} />
      {fine ? (
        <>
          <Stroke d="M36 63L26 61M36 66L26.5 68M64 63L74 61M64 66L73.5 68" s={c.slate} w={0.9} />
          <Path
            d="M34 78A1.8 1.8 0 1 0 34 81.6A1.8 1.8 0 1 0 34 78ZM64 82A1.5 1.5 0 1 0 64 85A1.5 1.5 0 1 0 64 82ZM41 86A1.3 1.3 0 1 0 41 88.6A1.3 1.3 0 1 0 41 86ZM58 74A1.3 1.3 0 1 0 58 76.6A1.3 1.3 0 1 0 58 74Z"
            fill={c.slate}
          />
          <Stroke
            d="M41 61.5V61.6M44 60.5V60.6M40.5 65V65.1M59 61.5V61.6M56 60.5V60.6M59.5 65V65.1"
            s={c.slate}
            w={1.1}
          />
        </>
      ) : null}
      {/* The cap. */}
      <Path d="M28 47Q26 13 50 13Q74 13 72 47Q61 39 50 39Q39 39 28 47Z" fill={c.coral} />
      <Flower x={36} y={24} c={c} />
      <Flower x={50} y={19} c={c} />
      <Flower x={64} y={24} c={c} />
      {/* The goggles, up out of the way. */}
      <Stroke d="M28 43Q50 30 72 43" s={c.ink} w={2.2} />
      <Ellipse cx={41.5} cy={35.5} rx={7} ry={5.4} fill={c.ink} />
      <Ellipse cx={58.5} cy={35.5} rx={7} ry={5.4} fill={c.ink} />
      <Ellipse cx={41.5} cy={35.5} rx={4.8} ry={3.4} fill={c.sky} />
      <Ellipse cx={58.5} cy={35.5} rx={4.8} ry={3.4} fill={c.sky} />
      {/* The sea. */}
      <Path d="M0 90Q12.5 85 25 90T50 90T75 90T100 90V100H0Z" fill={c.teal} />
      {fine ? <Stroke d="M12 80Q18 77.5 24 80M77 81Q83 78.5 89 81" s={c.cut} w={1.3} /> : null}
    </>
  );
}
