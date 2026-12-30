import { Circle, G, Path, Rect } from 'react-native-svg';

import { Eye, Plate, Stroke, type ArtProps } from '../parts';

/** A snail whose shell is a strapped leather suitcase covered in travel labels. */
export default function SnailWithSuitcase({ c, fine }: ArtProps) {
  return (
    <>
      <Stroke d="M77 48L72 29M83 48L88 31" s={c.olive} w={2.8} />
      <Path
        d="M8 84Q8 77 18 77H60Q70 77 71 66L72 52Q73 43 80 43Q88 43 88 52V68Q88 88 68 88H16Q8 88 8 84Z"
        fill={c.olive}
      />
      <Eye x={72} y={28} r={2.4} c={c} fine={fine} on={c.olive} />
      <Eye x={88} y={30} r={2.4} c={c} fine={fine} on={c.olive} />
      <Stroke d="M78 60Q82 63.5 86 60" s={c.ink} w={1.5} />
      {fine ? <Stroke d="M20 83H30M38 83H50M58 83H64" s={c.cut} w={1.2} /> : null}
      <G transform="rotate(-5 40 58)">
        <Stroke d="M33 39Q40 27 47 39" s={c.umber} w={3.2} />
        <Rect x={13} y={38} width={54} height={40} rx={6} fill={c.brown} />
        <Path
          d="M13 44Q13 38 19 38H23V46H13ZM57 38H61Q67 38 67 44V46H57ZM13 70H23V78H19Q13 78 13 72ZM57 70H67V72Q67 78 61 78H57Z"
          fill={c.umber}
        />
        <Path d="M27 38H32V78H27ZM48 38H53V78H48Z" fill={c.umber} />
        <Plate>
          <Circle cx={40} cy={55} r={6.5} fill={c.red} />
          <Path d="M15 58L25 55L26.5 63L16.5 66Z" fill={c.cut} />
          <Path d="M54 49H65V57H54Z" fill={c.teal} />
          <Path d="M35 67H46L43 74H35Z" fill={c.mustard} />
          <Path d="M55 62L65 66L55 71Z" fill={c.cut} />
        </Plate>
        {fine ? (
          <>
            <Circle cx={40.8} cy={54.4} r={3.6} fill="none" stroke={c.cut} strokeWidth={1} />
            <Stroke d="M56.5 52.5H63.5M56.5 55H61M18.5 61L23.5 59.5" s={c.ink} w={0.9} />
            <Path d="M28 56H31V60H28ZM49 56H52V60H49Z" fill={c.mustard} />
          </>
        ) : null}
      </G>
    </>
  );
}
