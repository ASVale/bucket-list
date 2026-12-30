import { Circle, Path } from 'react-native-svg';

import { Eye, Plate, Stroke, type ArtProps } from '../parts';

/** Glossy magpie, tweezers in its beak, one shiny stamp caught in the light. */
export default function MagpieWithAlbum({ c, fine }: ArtProps) {
  return (
    <>
      {/* The album it is standing on. */}
      <Path d="M24 86H88V100H24Z" fill={c.plum} />
      <Path d="M27 90H88V96H27Z" fill={c.cut} />
      <Path d="M22 70L3 90L11 95L31 77Z" fill={c.teal} />
      <Stroke d="M38 80V86M33 87H41M47 80V86M43 87H51" s={c.ink} w={2} />
      <Path d="M28 36Q16 50 20 68Q24 82 40 82Q56 80 56 62Q56 46 48 36Z" fill={c.ink} />
      <Path d="M33 60Q33 80 43 81Q56 79 56 62Q48 55 33 60Z" fill={c.cut} />
      <Path d="M22 50Q35 45 40 57Q38 72 25 76Q18 64 22 50Z" fill={c.blue} />
      <Path d="M25 47Q34 42 41 48Q36 52 27 52Z" fill={c.cut} />
      <Circle cx={39} cy={29} r={12} fill={c.ink} />
      <Path d="M48 23L63 30L49 34Z" fill={c.ink} />
      <Eye x={42} y={27} r={2} c={c} fine={fine} on={c.cut} />
      {/* Tweezers, and the stamp. */}
      <Stroke d="M58 29L73 36M58 31.5L72 38.5" s={c.grey} w={1.5} />
      <Path d="M70 33H88V55H70Z" fill={c.cut} />
      <Plate>
        <Path d="M73 36H85V52H73Z" fill={c.red} />
      </Plate>
      <Path d="M83 13L84.8 19.2L91 21L84.8 22.8L83 29L81.2 22.8L75 21L81.2 19.2Z" fill={c.yellow} />
      {fine ? (
        <>
          <Path
            d="M70 33H88V55H70Z"
            fill="none"
            stroke={c.paper}
            strokeWidth={1.7}
            strokeLinecap="round"
            strokeDasharray="0.1 2.95"
          />
          <Circle cx={79.5} cy={42.5} r={3.2} fill={c.cut} />
          <Stroke d="M76 48.5H83" s={c.cut} w={1.1} />
          <Stroke d="M27 58Q32 60 36 57M26 65Q30 67 35 64" s={c.navy} w={1.1} />
          <Stroke d="M30 93H52" s={c.sand} w={0.9} />
        </>
      ) : null}
    </>
  );
}
