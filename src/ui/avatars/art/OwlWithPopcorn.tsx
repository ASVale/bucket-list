import { Circle, Path } from 'react-native-svg';

import { Eye, Plate, Stroke, type ArtProps } from '../parts';

/** Wide-eyed tawny owl lit by a screen, striped popcorn box under one wing. */
export default function OwlWithPopcorn({ c, fine }: ArtProps) {
  return (
    <>
      <Path d="M18 100Q12 50 28 30Q38 17 50 17Q62 17 72 30Q88 50 82 100Z" fill={c.brown} />
      {/* The light of the film, on one side of it. */}
      <Path d="M18 100Q12 50 28 30Q20 54 25 100Z" fill={c.sky} />
      <Path d="M32 100Q30 72 50 65Q62 68 66 82V100Z" fill={c.sand} />
      {fine ? (
        <Stroke
          d="M39 78L42 81L45 78M49 76L52 79L55 76M43 88L46 91L49 88M53 87L56 90L59 87"
          s={c.brown}
          w={1.3}
        />
      ) : null}
      <Path
        d="M27 43Q27 25 40 25Q47 25 50 31Q53 25 60 25Q73 25 73 43Q73 58 60 60Q54 60 50 55Q46 60 40 60Q27 58 27 43Z"
        fill={c.sand}
      />
      <Circle cx={39} cy={42} r={10} fill={c.cut} />
      <Circle cx={61} cy={42} r={10} fill={c.cut} />
      <Eye x={40} y={42} r={5} c={c} fine={fine} />
      <Eye x={60} y={42} r={5} c={c} fine={fine} />
      <Path d="M46.5 50H53.5L50 59Z" fill={c.mustard} />
      {/* The popcorn, and one piece that never arrived. */}
      <Path d="M61 59A5 5 0 1 0 61 69A5 5 0 1 0 61 59ZM79 59A5 5 0 1 0 79 69A5 5 0 1 0 79 59Z" fill={c.cut} />
      <Circle cx={70} cy={61} r={5.6} fill={c.yellow} />
      <Path d="M54 67H86L82 100H58Z" fill={c.cut} />
      <Plate>
        <Path d="M59.5 67H66L66.5 100H62.5ZM73 67H79.5L77.5 100H73.5Z" fill={c.red} />
      </Plate>
      <Path d="M84 58Q96 68 91 92Q87 84 83 82Z" fill={c.brown} />
      <Circle cx={51.5} cy={62.5} r={2.6} fill={c.cut} />
    </>
  );
}
