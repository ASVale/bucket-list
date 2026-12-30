import { Circle, Ellipse, Path } from 'react-native-svg';

import { Eye, Stroke, type ArtProps } from '../parts';

/** Green worm coming up out of a thick book, half-moon spectacles, mid-sentence. */
export default function BookwormInSpectacles({ c, fine }: ArtProps) {
  return (
    <>
      {/* The book. */}
      <Path d="M12 64L34 80V98L12 82Z" fill={c.plum} />
      <Path d="M34 80L92 68V86L34 98Z" fill={c.cut} />
      <Path d="M12 64L68 54L92 68L34 80Z" fill={c.red} />
      <Path d="M70 72.5V92L74 88L78 90.5V71Z" fill={c.mustard} />
      {fine ? (
        <>
          <Stroke d="M36 85L92 73M36 90L92 78M36 94.5L92 82.5" s={c.sand} w={0.9} />
          <Stroke d="M24 66L44 62.5M27 69.5L39 67.5" s={c.cut} w={1.3} />
        </>
      ) : null}
      <Ellipse cx={58} cy={67} rx={8.5} ry={4} fill={c.ink} />
      {/* The worm. */}
      <Stroke d="M58 66Q59 50 50 43Q43 36 47 27" s={c.green} w={12} />
      <Circle cx={47.5} cy={23} r={10} fill={c.green} />
      {fine ? (
        <Stroke d="M52.5 59Q58 61.5 63.5 59.5M50 51Q55 51.5 59 48M45 43Q49 42 51.5 38" s={c.paper} w={1.2} />
      ) : null}
      <Eye x={43.5} y={19.5} r={1.9} c={c} fine={fine} />
      <Eye x={52} y={19.5} r={1.9} c={c} fine={fine} />
      <Path d="M39 23.5H47.2A4.1 4.1 0 0 1 39 23.5ZM48.8 23.5H57A4.1 4.1 0 0 1 48.8 23.5Z" fill={c.cut} />
      <Stroke
        d="M39 23.5H57M39 23.5A4.1 4.1 0 0 0 47.2 23.5M48.8 23.5A4.1 4.1 0 0 0 57 23.5"
        s={c.ink}
        w={1.1}
      />
      <Ellipse cx={48.5} cy={30} rx={2.4} ry={1.7} fill={c.ink} />
      {/* What it was in the middle of saying. */}
      <Path
        d="M65 14Q61 16 62 21Q65 21.5 65.5 18.5Q64 18 64 16.5ZM72 14Q68 16 69 21Q72 21.5 72.5 18.5Q71 18 71 16.5Z"
        fill={c.ink}
      />
      {fine ? <Stroke d="M64 27H66M70 27H72M76 27H78" s={c.ink} w={1.6} /> : null}
    </>
  );
}
