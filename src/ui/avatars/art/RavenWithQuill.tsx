import { Circle, Path } from 'react-native-svg';

import { Eye, Stroke, type ArtProps } from '../parts';

/** Ink-black raven writing with what is plainly one of its own feathers. */
export default function RavenWithQuill({ c, fine }: ArtProps) {
  return (
    <>
      <Path d="M48 82L92 77L96 100H46Z" fill={c.cut} />
      {fine ? (
        <Stroke d="M54 87Q58 84.5 62 86.5T70 85.5M54 93Q59 90.5 64 92.5T74 91.5T84 90" s={c.blue} w={1} />
      ) : null}
      {/* A tail one feather short, with a plaster where it came out. */}
      <Stroke d="M22 70L7 88M26 75L14 95M35 80L33 97" s={c.ink} w={5.5} />
      <Stroke d="M36 82V90M31 91H40M45 81V89M41 90H50" s={c.ink} w={2} />
      <Path d="M26 36Q12 50 16 68Q20 84 38 84Q54 82 55 62Q55 46 46 36Z" fill={c.ink} />
      <Path d="M27.5 77.5L34.5 81.5L32.5 85L25.5 81Z" fill={c.pink} />
      <Circle cx={38} cy={28} r={13} fill={c.ink} />
      <Path d="M46 18Q62 20 72 33L48 37Z" fill={c.ink} />
      <Path d="M30 37L33 46L36 39L40 48L43 40L47 47L48 37Z" fill={c.ink} />
      <Eye x={42} y={25} r={2.1} c={c} fine={fine} on={c.cut} />
      {fine ? <Stroke d="M52 29.5L66 31.8" s={c.paper} w={0.9} /> : null}
      {/* The quill: its own, plainly. */}
      <Path d="M73 81Q57 68 59 43Q72 54 74 80Z" fill={c.ink} />
      <Stroke d="M74.5 85L72.5 78" s={c.ink} w={1.4} />
      <Path d="M22 52Q40 46 54 58L64 62Q66 66 61 68Q44 76 26 72Q17 62 22 52Z" fill={c.ink} />
      <Stroke d="M22 52Q40 46 54 58L64 62Q66 66 61 68" s={c.paper} w={1.3} />
      {fine ? (
        <>
          <Stroke d="M27 58Q38 56 47 62M26 64Q36 63 44 67M72 78Q63 66 61 48" s={c.paper} w={1} />
          <Circle cx={76} cy={87} r={1.6} fill={c.blue} />
        </>
      ) : null}
    </>
  );
}
