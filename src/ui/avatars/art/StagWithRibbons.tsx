import { Circle, G, Path } from 'react-native-svg';

import { Plate, Shut, Stroke, type ArtProps } from '../parts';

const ANTLER = 'M44 47Q41 31 27 28Q20 26 21 12M33 29.5Q37 20 34 9M27 28Q17 30 12 24M42 39Q35 37 31 41';

/** Calm stag, antlers hung with rosettes and ribbon markers. */
export default function StagWithRibbons({ c, fine }: ArtProps) {
  return (
    <>
      <Stroke d={ANTLER} s={c.cut} w={4.2} />
      <G transform="matrix(-1 0 0 1 100 0)">
        <Stroke d={ANTLER} s={c.cut} w={4.2} />
      </G>
      <Plate>
        <Path d="M24 26H30V46L27 42.5L24 46Z" fill={c.red} />
        <Path d="M13 23H18.5V38L15.7 35L13 38Z" fill={c.sky} />
        <Path d="M63.5 27H69.5V43L66.5 39.5L63.5 43Z" fill={c.mustard} />
        <Path d="M77 33L74 50L78.5 47L82 51L83 33Z" fill={c.red} />
        <Circle cx={80} cy={29} r={7} fill={c.red} />
        <Circle cx={80} cy={29} r={3.4} fill={c.cut} />
      </Plate>
      {/* The stag. */}
      <Path d="M32 100Q38 84 42 72H58Q62 84 68 100Z" fill={c.rust} />
      <Path d="M42 100Q45 90 50 86Q55 90 58 100Z" fill={c.cut} />
      <Path d="M41 51Q28 42 19 48Q27 60 41 57ZM59 51Q72 42 81 48Q73 60 59 57Z" fill={c.rust} />
      <Path d="M37 53Q30 49 25 50Q30 55 37 55.5ZM63 53Q70 49 75 50Q70 55 63 55.5Z" fill={c.sand} />
      <Path d="M39.5 55Q37 47 42 44H58Q63 47 60.5 55L57.5 78Q56.5 86 50 86Q43.5 86 42.5 78Z" fill={c.rust} />
      <Path d="M44 73H56L57.5 78Q56.5 86 50 86Q43.5 86 42.5 78Z" fill={c.sand} />
      <Path d="M45 77Q50 74 55 77Q54.5 82.5 50 83Q45.5 82.5 45 77Z" fill={c.ink} />
      <Shut x={44.5} y={58} w={2.8} c={c} down />
      <Shut x={55.5} y={58} w={2.8} c={c} down />
      {fine ? <Stroke d="M47 49Q50 47 53 49" s={c.sand} w={1.4} /> : null}
    </>
  );
}
