import { Circle, Ellipse, Path } from 'react-native-svg';

import { Shut, Stroke, type ArtProps } from '../parts';

/** Rust-red fox in green wellies a size too big, in a puddle, pleased. */
export default function FoxInWellies({ c, fine }: ArtProps) {
  return (
    <>
      <Ellipse cx={50} cy={87} rx={38} ry={8.5} fill={c.sky} />
      {fine ? <Stroke d="M19 87q7 3 14 .5M68 90q8 1 13-2.5" s={c.cut} w={1.4} /> : null}
      <Path d="M56 71C74 79 95 67 87 35C81 50 70 58 56 58Z" fill={c.rust} />
      <Path d="M87 35Q92 48 88 57Q82 52 80 46Q85 42 87 35Z" fill={c.cut} />
      <Path d="M39 50Q36 70 40 74H60Q64 70 61 50Z" fill={c.rust} />
      <Path d="M36 64H49V86Q49 89 46 89H31Q27 89 28 85Q29 80 36 80Z" fill={c.green} />
      <Path d="M51 64H64V80Q71 80 72 85Q73 89 69 89H54Q51 89 51 86Z" fill={c.green} />
      {fine ? (
        <>
          <Stroke d="M38 67.5H47M53 67.5H62" s={c.cut} w={1.5} />
          <Circle cx={21} cy={76} r={1.7} fill={c.sky} />
          <Circle cx={79} cy={77} r={1.4} fill={c.sky} />
          <Circle cx={15} cy={80} r={1.1} fill={c.sky} />
        </>
      ) : null}
      <Path d="M27 36L24 8L45 25ZM73 36L76 8L55 25Z" fill={c.rust} />
      <Path d="M29.5 28L28.5 15L38.5 24ZM70.5 28L71.5 15L61.5 24Z" fill={c.ink} />
      <Path d="M50 59Q44 58 38 51L20 44Q26 22 50 20Q74 22 80 44L62 51Q56 58 50 59Z" fill={c.rust} />
      <Path
        d="M20 44Q32 42 40 46Q46 49 50 47Q54 49 60 46Q68 42 80 44L62 51Q56 58 50 59Q44 58 38 51Z"
        fill={c.cut}
      />
      <Ellipse cx={50} cy={55.5} rx={3.7} ry={2.9} fill={c.ink} />
      <Shut x={39} y={38.5} c={c} />
      <Shut x={61} y={38.5} c={c} />
    </>
  );
}
