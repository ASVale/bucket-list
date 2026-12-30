import { Path } from 'react-native-svg';

import { Eye, Stroke, type ArtProps } from '../parts';

/** Elderly elephant writing in a thick diary with its trunk. It did not need to. */
export default function ElephantWithDiary({ c, fine }: ArtProps) {
  return (
    <>
      {/* The diary. */}
      <Path d="M12 100L17 82Q34 77 50 83Q66 77 83 82L88 100Z" fill={c.plum} />
      <Path d="M17 100L21 84Q36 80 50 86Q64 80 79 84L83 100Z" fill={c.cut} />
      {fine ? (
        <>
          <Stroke d="M50 86V100" s={c.sand} w={1.2} />
          <Stroke d="M26 89Q34 86.5 43 89M25 94Q34 91.5 43 94M57 89Q62 87.5 66 88" s={c.blue} w={1} />
        </>
      ) : null}
      {/* The elephant. */}
      <Path d="M31 28Q9 16 5 42Q5 64 31 62ZM69 28Q91 16 95 42Q95 64 69 62Z" fill={c.grey} />
      <Path d="M28 33Q14 27 11 43Q12 56 28 56ZM72 33Q86 27 89 43Q88 56 72 56Z" fill={c.pink} />
      <Path d="M38 58Q37 70 29 75Q35 67 34 57ZM62 58Q63 70 71 75Q65 67 66 57Z" fill={c.cut} />
      <Path d="M27 40Q27 14 50 14Q73 14 73 40Q73 54 62 60H38Q27 54 27 40Z" fill={c.grey} />
      <Stroke d="M50 46Q47 64 54 73Q61 81 70 78" s={c.grey} w={12} />
      <Stroke d="M27 40Q27 54 38 60M73 40Q73 54 62 60" s={c.paper} w={1.2} />
      <Eye x={39.5} y={38} r={2.2} c={c} fine={fine} />
      <Eye x={60.5} y={38} r={2.2} c={c} fine={fine} />
      {fine ? (
        <>
          <Stroke
            d="M35.5 33Q39.5 30.5 43.5 33M56.5 33Q60.5 30.5 64.5 33M36.5 42.5Q39.5 44 42.5 42.5M57.5 42.5Q60.5 44 63.5 42.5"
            s={c.slate}
            w={1.1}
          />
          <Stroke d="M45 56Q50 58 55 56.5M45.5 63Q50 65.5 54.5 64M49 70.5Q53 71 56 68.5" s={c.slate} w={1} />
          <Stroke d="M46 14Q45 9 47 6M50 13.5V7M54 14Q55 9 53 6" s={c.slate} w={1} />
        </>
      ) : null}
      {/* The pen. */}
      <Stroke d="M75 68L67 88" s={c.red} w={2.8} />
      <Stroke d="M67 88L66 90.5" s={c.ink} w={1.6} />
      <Stroke d="M64 79.5Q70 82 75 77" s={c.grey} w={5} />
    </>
  );
}
