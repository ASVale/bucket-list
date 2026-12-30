import { Circle, Ellipse, Path } from 'react-native-svg';

import { Eye, Stroke, type ArtProps } from '../parts';

/** Stout badger, pencil behind one ear, licking a finger to turn the page. */
export default function BadgerWithPencil({ c, fine }: ArtProps) {
  return (
    <>
      <Path d="M14 100Q14 70 34 61H66Q86 70 86 100Z" fill={c.slate} />
      {/* The pencil goes in first, so the ear can hold it. */}
      <Path d="M56.3 32L78.3 13L81.7 17L59.7 36Z" fill={c.red} />
      <Path d="M78.3 13L86 9.6L81.7 17Z" fill={c.sand} />
      <Path d="M83.6 10.7L86 9.6L84.6 12Z" fill={c.ink} />
      <Circle cx={29} cy={24} r={7.5} fill={c.ink} />
      <Circle cx={71} cy={24} r={7.5} fill={c.ink} />
      {fine ? <Stroke d="M24.5 20.5Q28 16.5 33 19M67 19Q72 16.5 75.5 20.5" s={c.cut} w={1.8} /> : null}
      <Path
        d="M50 67Q40 67 32 57Q22 44 26 32Q34 20 50 20Q66 20 74 32Q78 44 68 57Q60 67 50 67Z"
        fill={c.cut}
      />
      <Path
        d="M28 27Q38 23 43.5 36Q46.5 48 46 60L42 58Q34 49 30 39Q27 32 28 27ZM72 27Q62 23 56.5 36Q53.5 48 54 60L58 58Q66 49 70 39Q73 32 72 27Z"
        fill={c.ink}
      />
      <Eye x={38.5} y={40} r={2.1} c={c} fine={fine} on={c.cut} />
      <Eye x={61.5} y={40} r={2.1} c={c} fine={fine} on={c.cut} />
      <Ellipse cx={50} cy={60.5} rx={5} ry={3.8} fill={c.ink} />
      {/* A page, a paw, and the tip of a tongue. */}
      <Path d="M16 100L21 86Q36 81 50 87Q64 81 79 86L84 100Z" fill={c.cut} />
      <Stroke d="M76 88Q68 74 57.5 68.5" s={c.ink} w={7} />
      <Path d="M49.5 65.5Q52.5 71 56 66.5Z" fill={c.coral} />
      {fine ? (
        <>
          <Stroke d="M50 87V100" s={c.sand} w={1.2} />
          <Stroke d="M26 91Q35 88.5 44 91M27 96Q35 93.5 44 96M57 96Q64 93.5 70 95" s={c.ink} w={1} />
        </>
      ) : null}
    </>
  );
}
