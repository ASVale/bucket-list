import { Circle, Path } from 'react-native-svg';

import { Eye, Plate, Stroke, type ArtProps } from '../parts';

/** Heraldic lion, first-prize rosette pinned to its mane, trying not to smile. */
export default function LionWithRosette({ c, fine }: ArtProps) {
  return (
    <>
      <Path
        d="M40.1 17.6Q50 4 59.9 17.6Q73.5 11 75.9 29.2Q92 35.6 82 48Q92 60.4 75.9 66.8Q73.5 85 59.9 78.4Q50 92 40.1 78.4Q26.5 85 24.1 66.8Q8 60.4 18 48Q8 35.6 24.1 29.2Q26.5 11 40.1 17.6Z"
        fill={c.yellow}
      />
      {fine ? (
        <Stroke
          d="M50 12V19M30 20L34 26M70 20L66 26M16 40L23 42M84 40L77 42M17 58L24 55M32 77L36 71"
          s={c.mustard}
          w={1.6}
        />
      ) : null}
      <Circle cx={33} cy={29} r={6} fill={c.mustard} />
      <Circle cx={67} cy={29} r={6} fill={c.mustard} />
      <Path
        d="M31 45Q31 26 50 26Q69 26 69 45Q69 57 61 63Q55 69 50 69Q45 69 39 63Q31 57 31 45Z"
        fill={c.mustard}
      />
      <Path d="M40.5 55Q40.5 48 50 48Q59.5 48 59.5 55Q59.5 65 50 66Q40.5 65 40.5 55Z" fill={c.cut} />
      <Path d="M45 48.5H55L50 55Z" fill={c.ink} />
      {/* Not smiling. Definitely not. */}
      <Stroke d="M44 60Q47 62.5 50 60Q53 57.5 56 60" s={c.ink} w={1.6} />
      <Eye x={41.5} y={41} c={c} fine={fine} />
      <Eye x={58.5} y={41} c={c} fine={fine} />
      <Plate>
        <Circle cx={35.5} cy={51} r={2.8} fill={c.coral} />
        <Circle cx={64.5} cy={51} r={2.8} fill={c.coral} />
      </Plate>
      {fine ? <Stroke d="M37.5 35.5Q41 33 45 35.5M55 34Q59 31 62.5 34.5" s={c.umber} w={1.5} /> : null}
      {/* First prize. */}
      <Path d="M67 76L64 91L68.5 88L71.5 92L73 77ZM74 77L78 90L80 85.5L84.5 86.5L79 74Z" fill={c.blue} />
      <Circle cx={72} cy={70} r={8} fill={c.blue} />
      <Circle cx={72} cy={70} r={8.6} fill="none" stroke={c.blue} strokeWidth={3} strokeDasharray="2.3 2.2" />
      <Circle cx={72} cy={70} r={5} fill={c.cut} />
      {fine ? <Stroke d="M70.8 68.5L72.5 67V73.5" s={c.ink} w={1.2} /> : null}
    </>
  );
}
