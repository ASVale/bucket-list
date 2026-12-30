import { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import { Shut, Stroke, type ArtProps } from '../parts';

/** Velvety mole, head torch on, squinting at a very small list. */
export default function MoleWithTorch({ c, fine, bare }: ArtProps) {
  return (
    <>
      {bare ? null : <Circle cx={50} cy={42} r={37} fill={c.yellow} />}
      <Path d="M20 100Q18 64 33 42Q41 27 50 27Q59 27 67 42Q82 64 80 100Z" fill={c.slate} />
      <Path d="M42.5 53Q50 44 57.5 53Q56.5 63 50 68Q43.5 63 42.5 53Z" fill={c.pink} />
      <Circle cx={50} cy={64.5} r={3.3} fill={c.coral} />
      <Shut x={38.5} y={49} w={2.8} c={c} down s={c.cut} />
      <Shut x={61.5} y={49} w={2.8} c={c} down s={c.cut} />
      {/* The head torch. */}
      <Path d="M35.5 38Q50 31.5 64.5 38L66.5 43Q50 36.5 33.5 43Z" fill={c.red} />
      <Circle cx={50} cy={35} r={6.6} fill={c.ink} />
      <Circle cx={50} cy={35} r={4.3} fill={c.cut} />
      {/* The list, and the hands for it. */}
      <Rect x={44.5} y={73} width={11} height={15} rx={1} fill={c.cut} />
      <Ellipse cx={38.5} cy={83} rx={8} ry={6.5} fill={c.pink} />
      <Ellipse cx={61.5} cy={83} rx={8} ry={6.5} fill={c.pink} />
      {fine ? (
        <>
          <Stroke d="M47 77H53M47 80H52M47 83H53" s={c.ink} w={0.8} />
          <Stroke
            d="M33 81L31 78M36.5 79L35.5 75.5M40.5 79L41 75.5M67 81L69 78M63.5 79L64.5 75.5M59.5 79L59 75.5"
            s={c.cut}
            w={1.5}
          />
          <Stroke d="M43 58L35 56.5M43 61L35.5 62M57 58L65 56.5M57 61L64.5 62" s={c.cut} w={0.8} />
        </>
      ) : null}
    </>
  );
}
