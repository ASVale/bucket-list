import { Circle, G, Path, Rect } from 'react-native-svg';

import { Shut, Stroke, type ArtProps } from '../parts';

/** Small brown mouse pushing a die as big as itself, eyes shut, hoping. */
export default function MouseWithDice({ c, fine }: ArtProps) {
  return (
    <>
      <G transform="rotate(13 68 58)">
        <Rect x={49} y={39} width={38} height={38} rx={6} fill={c.cut} />
        <Path
          d="M58 45A3.2 3.2 0 1 0 58 51.4A3.2 3.2 0 1 0 58 45ZM78 45A3.2 3.2 0 1 0 78 51.4A3.2 3.2 0 1 0 78 45ZM68 54.8A3.2 3.2 0 1 0 68 61.2A3.2 3.2 0 1 0 68 54.8ZM58 64.6A3.2 3.2 0 1 0 58 71A3.2 3.2 0 1 0 58 64.6ZM78 64.6A3.2 3.2 0 1 0 78 71A3.2 3.2 0 1 0 78 64.6Z"
          fill={c.ink}
        />
      </G>
      {/* The mouse, putting its back into it. */}
      <Stroke d="M15 84Q2 82 5 69Q8 61 14 66" s={c.pink} w={2.4} />
      <Stroke d="M24 80L20 90H28M36 80L37 90H44" s={c.brown} w={3.4} />
      <Path d="M12 82Q8 62 25 57Q40 55 44 68Q46 82 38 85H18Q13 85 12 82Z" fill={c.brown} />
      <Circle cx={39} cy={39} r={6.5} fill={c.brown} />
      <Circle cx={28} cy={41} r={9} fill={c.brown} />
      <Circle cx={28} cy={41} r={5.4} fill={c.pink} />
      <Path d="M26 53Q28 42 39 43Q47 45 53 55Q47 63 38 64Q26 64 26 53Z" fill={c.brown} />
      <Circle cx={52.5} cy={55} r={2.3} fill={c.pink} />
      <Shut x={41.5} y={52} w={2.8} c={c} down />
      <Stroke d="M34 66L50 61M37 71L51 68" s={c.brown} w={4} />
      {fine ? (
        <>
          <Stroke d="M47 57L43 60.5M48 58.5L45 62.5" s={c.ink} w={0.8} />
          <Path d="M20 34Q18 38 20 39.5Q22 38 20 34ZM14 44Q12 48 14 49.5Q16 48 14 44Z" fill={c.cut} />
        </>
      ) : null}
    </>
  );
}
