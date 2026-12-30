import { Circle, Path } from 'react-native-svg';

import { Eye, Plate, Stroke, type ArtProps } from '../parts';

/** Deep-blue whale; through a porthole in its side, a lit reading room. */
export default function WhaleWithLibrary({ c, fine }: ArtProps) {
  return (
    <>
      <Stroke d="M64 31Q62 20 54 17M64 31Q66 19 75 17" s={c.cut} w={2.6} />
      <Path d="M15 45Q4 40 5 26Q13 29 17 38Q20 27 29 27Q28 40 18 46Z" fill={c.navy} />
      <Path
        d="M93 55Q93 34 66 32Q40 31 27 47Q22 53 18 42L12 46Q14 63 27 70Q45 82 71 77Q93 73 93 55Z"
        fill={c.navy}
      />
      <Path d="M93 57Q91 73 71 77Q50 81 34 73Q62 72 93 57Z" fill={c.cut} />
      <Path d="M58 74Q57 88 46 91Q47 81 49 73Z" fill={c.navy} />
      <Eye x={82} y={54} r={1.9} c={c} fine={fine} on={c.cut} />
      {fine ? (
        <>
          <Stroke d="M93 59Q86 63 77 61" s={c.cut} w={1.2} />
          <Stroke d="M47 76.5Q62 76 80 69M56 78.8Q68 78 83 71.5" s={c.navy} w={0.9} />
          <Path d="M49 12Q47 16 49 17.5Q51 16 49 12ZM79 11Q77 15 79 16.5Q81 15 79 11Z" fill={c.cut} />
        </>
      ) : null}
      {/* The porthole. Someone has left the lamp on. */}
      <Circle cx={50} cy={52} r={13} fill={c.cut} />
      <Circle cx={50} cy={52} r={10.3} fill={c.yellow} />
      <Plate>
        <Path d="M42.5 45H45V51H42.5ZM47.5 44H50V51H47.5ZM52.5 46H55V51H52.5Z" fill={c.red} />
        <Path d="M45 46H47.5V51H45ZM55 44.5H57.5V51H55ZM43.5 54.5H46V60H43.5Z" fill={c.teal} />
        <Path d="M50 45.5H52.5V51H50ZM46 53.5H48.5V60H46Z" fill={c.navy} />
      </Plate>
      <Stroke d="M41 51.5H59M42.5 60.3H57.5" s={c.umber} w={1.3} />
      <Path d="M51.5 56L53 53H56L57.5 56Z" fill={c.cut} />
      {fine ? <Stroke d="M54.5 56V60" s={c.umber} w={0.9} /> : null}
    </>
  );
}
