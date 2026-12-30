import { Path } from 'react-native-svg';

import { Eye, Stroke, type ArtProps } from '../parts';

/** Coral octopus writing eight lists at once, all of them neatly. */
export default function OctopusWithPencils({ c, fine }: ArtProps) {
  return (
    <>
      {/* Eight slips of paper. */}
      <Path
        d="M9.5 60H18.5V71H9.5ZM19.5 68H28.5V79H19.5ZM30.5 74H39.5V85H30.5ZM40.5 77H49.5V88H40.5ZM50.5 77H59.5V88H50.5ZM60.5 74H69.5V85H60.5ZM71.5 68H80.5V79H71.5ZM81.5 60H90.5V71H81.5Z"
        fill={c.cut}
      />
      {fine ? (
        <Stroke
          d="M11.5 66H16.5M11.5 68.5H15.5M21.5 74H26.5M21.5 76.5H25.5M32.5 80H37.5M32.5 82.5H36.5M42.5 83H47.5M42.5 85.5H46.5M52.5 83H57.5M52.5 85.5H56.5M62.5 80H67.5M62.5 82.5H66.5M73.5 74H78.5M73.5 76.5H77.5M83.5 66H88.5M83.5 68.5H87.5"
          s={c.ink}
          w={0.7}
        />
      ) : null}
      {/* Eight pencils. */}
      <Stroke
        d="M14 48V59M24 56V67M35 62V73M45 65V76M55 65V76M65 62V73M76 56V67M86 48V59"
        s={c.yellow}
        w={3.4}
      />
      <Stroke
        d="M14 61V62.5M24 69V70.5M35 75V76.5M45 78V79.5M55 78V79.5M65 75V76.5M76 69V70.5M86 61V62.5"
        s={c.ink}
        w={1.7}
      />
      {/* Eight arms, and one unhurried head. */}
      <Stroke
        d="M30 42Q15 38 14 51M32 49Q22 48 24 59M38 52Q33 56 35 65M46 53Q44 60 45 68M54 53Q56 60 55 68M62 52Q67 56 65 65M68 49Q78 48 76 59M70 42Q85 38 86 51"
        s={c.coral}
        w={6}
      />
      <Path d="M27 43Q23 11 50 10Q77 11 73 43Q73 55 50 55Q27 55 27 43Z" fill={c.coral} />
      <Eye x={40} y={38} c={c} fine={fine} />
      <Eye x={60} y={38} c={c} fine={fine} />
      <Stroke d="M46 45Q50 48 54 45" s={c.ink} w={1.5} />
      {fine ? (
        <Path
          d="M38 19A2 2 0 1 0 38 23A2 2 0 1 0 38 19ZM47 15A1.5 1.5 0 1 0 47 18A1.5 1.5 0 1 0 47 15ZM31 28A1.5 1.5 0 1 0 31 31A1.5 1.5 0 1 0 31 28Z"
          fill={c.pink}
        />
      ) : null}
    </>
  );
}
