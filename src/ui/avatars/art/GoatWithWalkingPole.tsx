import { Path } from 'react-native-svg';

import { Eye, Stroke, type ArtProps } from '../parts';

/** Mountain goat on an absurdly small ledge, with one unnecessary walking pole. */
export default function GoatWithWalkingPole({ c, fine }: ArtProps) {
  return (
    <>
      {/* The ledge, such as it is. */}
      <Path d="M36 100L43 73H61L70 100Z" fill={c.slate} />
      <Path d="M41 73H63L65 78L59 76L54 80L48 76L42 79Z" fill={c.cut} />
      {fine ? <Stroke d="M48 86L46 96M58 84L61 95" s={c.grey} w={1.2} /> : null}
      {/* The pole. */}
      <Stroke d="M80 38L63 73" s={c.red} w={2.2} />
      <Stroke d="M61.5 67L67.5 70" s={c.red} w={1.8} />
      <Stroke d="M81 36L78.5 41" s={c.ink} w={3.4} />
      {/* The goat. */}
      <Stroke d="M36 55L47 71M42 57L51 71M62 57L54 71" s={c.cut} w={4.2} />
      <Stroke d="M65 52L77 46" s={c.cut} w={4.2} />
      <Path d="M46 69.5H49.5V73H46ZM50 69.5H55.5V73H50Z" fill={c.ink} />
      <Path d="M29 44Q24 42 25 37Q30 39 32 43Z" fill={c.cut} />
      <Path
        d="M28 50Q28 38 41 38H58Q64 38 68 30L76 34Q74 48 69 54Q66 59 60 59L55 62L51 59L47 62.5L43 59L39 62L36 58Q28 58 28 50Z"
        fill={c.cut}
      />
      <Stroke d="M71 23Q67 10 56 10M75 23Q74 12 65 7" s={c.umber} w={3} />
      <Path d="M66 27Q68 19 76 21L88 30Q89 35 85 36L72 36Q66 33 66 27Z" fill={c.cut} />
      <Path d="M67 25Q62 22 58 25Q62 28 67 28Z" fill={c.sand} />
      <Path d="M80 36L78.5 46L84 37Z" fill={c.cut} />
      <Eye x={77} y={28} r={2.1} c={c} fine={fine} />
      <Path d="M86 30.5L88 30Q89 35 85 36Z" fill={c.ink} />
      {fine ? (
        <>
          <Stroke d="M8 62Q14 58 20 62M12 26Q17 23 22 26M84 60Q89 57 93 60" s={c.cut} w={1.5} />
          <Stroke d="M35 46Q40 48 44 45M48 50Q53 52 58 49" s={c.sand} w={1.1} />
        </>
      ) : null}
    </>
  );
}
