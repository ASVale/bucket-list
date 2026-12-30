import { Circle, Ellipse, Path } from 'react-native-svg';

import { Eye, Stroke, type ArtProps } from '../parts';

/** Long-eared hare on a bicycle, ears streaming back, basket full of paper. */
export default function HareOnBicycle({ c, fine }: ArtProps) {
  return (
    <>
      <Circle cx={26} cy={76} r={13.5} fill="none" stroke={c.ink} strokeWidth={2.8} />
      <Circle cx={74} cy={76} r={13.5} fill="none" stroke={c.ink} strokeWidth={2.8} />
      <Stroke d="M26 76L39 57L47 76ZM39 57H63L47 76M65 52L74 76M61 51H70M35 56H43" s={c.ink} w={2.4} />
      {fine ? <Stroke d="M26 63V89M13 76H39M74 63V89M61 76H87" s={c.ink} w={0.8} /> : null}
      {/* Basket, and the paperwork leaving it. */}
      <Path d="M79 40L86 37L88 44L81 47ZM73 39L79 35L82 45L75 47Z" fill={c.cut} />
      <Path d="M69 46H89L86 60H72Z" fill={c.mustard} />
      <Path d="M22 34L30 30L33 37L25 41Z" fill={c.cut} />
      {fine ? (
        <>
          <Stroke d="M72 50H87M73 55H86M76 46L77.5 60M82 46L81.5 60" s={c.umber} w={0.9} />
          <Stroke d="M6 48H18M3 56H13M10 40H19" s={c.cut} w={1.4} />
        </>
      ) : null}
      {/* The hare. */}
      <Stroke d="M40 55Q52 58 47 75" s={c.brown} w={6} />
      <Ellipse cx={48.5} cy={76.5} rx={5} ry={2.6} fill={c.ink} />
      <Circle cx={32} cy={52} r={4.6} fill={c.cut} />
      <Path d="M32 56Q32 40 48 34Q60 31 63 41Q60 54 45 59Q36 61 32 56Z" fill={c.brown} />
      <Stroke d="M55 42L65.5 51" s={c.brown} w={4.6} />
      <Path
        d="M56 25Q36 6 9 14Q4 15 6 19Q36 16 52 30ZM54 29Q36 20 14 30Q10 32 13 35Q36 28 52 33Z"
        fill={c.brown}
      />
      <Path
        d="M9 14Q4 15 6 19Q13 18 19 17.6Q14 14 9 14ZM14 30Q10 32 13 35Q19 33 24 31.8Q19 29 14 30Z"
        fill={c.ink}
      />
      <Path d="M51 30Q52 21 62 21Q73 22 75 30Q75 37 64 38Q52 38 51 30Z" fill={c.brown} />
      <Circle cx={74.5} cy={30} r={2.2} fill={c.ink} />
      <Eye x={65} y={28} r={2.3} c={c} fine={fine} />
    </>
  );
}
