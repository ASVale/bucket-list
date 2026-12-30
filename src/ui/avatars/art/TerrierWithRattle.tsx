import { Circle, G, Path, Rect } from 'react-native-svg';

import { Eye, Plate, Stroke, type ArtProps } from '../parts';

/** Wire-haired terrier, wooden rattle, striped scarf in no particular club's colours. */
export default function TerrierWithRattle({ c, fine }: ArtProps) {
  return (
    <>
      <G transform="translate(-7 0)">
        <Path d="M14 100Q16 76 32 69H66Q80 76 82 100Z" fill={c.cut} />
        <Path d="M14 100Q15 84 22 76Q34 82 36 100Z" fill={c.brown} />
        {/* The head. */}
        <Path d="M32 22Q20 21 18 37L31 36Q35 27 40 23ZM68 22Q80 21 82 37L69 36Q65 27 60 23Z" fill={c.brown} />
        <Path
          d="M32 31Q31 17 50 17Q69 17 68 31L67 55L63.5 60L60.5 55.5L57 62L53.5 56.5L50 63L46.5 56.5L43 62L39.5 55.5L36.5 60L33 55Z"
          fill={c.cut}
        />
        <Path d="M33 40Q32 28 41 26Q47 27 46.5 35Q44 42 33 40Z" fill={c.sand} />
        <Eye x={41} y={34} r={2.4} c={c} fine={fine} />
        <Eye x={59} y={34} r={2.4} c={c} fine={fine} />
        <Path d="M44.5 43Q50 40 55.5 43Q55.5 49 50 50Q44.5 49 44.5 43Z" fill={c.ink} />
        {fine ? (
          <>
            <Stroke
              d="M36.5 29L39 26.5L41 29L43.5 26.5L45.5 29.5M54.5 29.5L56.5 26.5L59 29L61 26.5L63.5 29"
              s={c.brown}
              w={1.3}
            />
            <Stroke d="M50 50V53.5M45.5 54.5Q50 57 54.5 54.5" s={c.ink} w={1.2} />
          </>
        ) : null}
        {/* The scarf. */}
        <Path d="M35 76L30 99H43L45 78Z" fill={c.plum} />
        <Path d="M27 64Q50 73 73 64L75 75Q50 84 25 75Z" fill={c.plum} />
        <Plate>
          <Stroke
            d="M33 67L31.5 77M42 70L41.5 80.5M51 71V81.5M60 70L60.5 80.5M68 67L69.5 77M33.5 87L43.5 88.5M32 94.5L42.5 96"
            s={c.yellow}
            w={3}
          />
        </Plate>
      </G>
      {/* The rattle. */}
      <Stroke d="M85 82V36" s={c.brown} w={3.8} />
      <Rect x={63} y={24} width={26} height={12} rx={1.5} fill={c.sand} />
      <Circle cx={85} cy={30} r={3.4} fill={c.umber} />
      <Stroke d="M70 24V36M76.5 24V36" s={c.umber} w={1.2} />
      {fine ? <Stroke d="M61 19L58 15M75 19V14M90 20L93 16" s={c.cut} w={1.6} /> : null}
      <Stroke d="M74 97Q82 88 85 76" s={c.cut} w={8.5} />
    </>
  );
}
