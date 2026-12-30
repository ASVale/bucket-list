import { Circle, Ellipse, G, Path } from 'react-native-svg';

import { Eye, Plate, Stroke, type ArtProps } from '../parts';

function Penguin({ c, fine, tall }: ArtProps & { tall?: boolean }) {
  const top = tall ? 0 : 5;
  return (
    <>
      <Ellipse cx={30} cy={86} rx={17.5} ry={29} fill={c.ink} />
      <Circle cx={30} cy={45 + top} r={13.5} fill={c.ink} />
      <Ellipse cx={30} cy={88} rx={11} ry={23} fill={c.cut} />
      <Path
        d={`M19 ${46 + top}Q19 ${39 + top} 24.5 ${39 + top}Q28.5 ${39 + top} 30 ${42.5 + top}Q31.5 ${39 + top} 35.5 ${39 + top}Q41 ${39 + top} 41 ${46 + top}Q41 ${53 + top} 30 ${55 + top}Q19 ${53 + top} 19 ${46 + top}Z`}
        fill={c.cut}
      />
      <Eye x={25} y={45 + top} r={2.2} c={c} fine={fine} />
      <Eye x={35} y={45 + top} r={2.2} c={c} fine={fine} />
      <Path d={`M26 ${48.5 + top}H34L30 ${54.5 + top}Z`} fill={c.mustard} />
      <Path d="M15 60Q30 66.5 45 60V67Q30 73.5 15 67Z" fill={c.red} />
    </>
  );
}

/** Two penguins, one very long scarf, each pulling it gently their own way. */
export default function PenguinsSharingScarf({ c, fine }: ArtProps) {
  return (
    <>
      <Path d="M39.5 58.5H60.5L59.6 65.5H40.4Z" fill={c.red} />
      <G transform="rotate(-7 30 100)">
        <Path d="M16 63L11 84L18 85L21 67Z" fill={c.red} />
        <Penguin c={c} fine={fine} tall />
      </G>
      <G transform="matrix(-1 0 0 1 100 0)">
        <G transform="rotate(-7 30 100)">
          <Path d="M16 63L12 79L19 80L21 67Z" fill={c.red} />
          <Penguin c={c} fine={fine} />
        </G>
      </G>
      <Plate>
        <Stroke
          d="M20 60.5V67.5M27 62V69.5M34 61.5V68.5M43 58.5V65.5M50 58.5V65.5M57 58.5V65.5M66 61.5V68.5M73 62V69.5M80 60.5V67.5"
          s={c.cut}
          w={2}
        />
        {fine ? <Stroke d="M9.5 78.5L16 80M84 74.5L90 73.5" s={c.cut} w={2} /> : null}
      </Plate>
      {fine ? (
        <Stroke d="M10 86V89M13 87V90M16 87.5V90.5M85 81V84M88 80.5V83.5M91 80V83" s={c.red} w={1.2} />
      ) : null}
    </>
  );
}
