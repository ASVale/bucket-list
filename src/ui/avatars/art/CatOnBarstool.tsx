import { Ellipse, Path } from 'react-native-svg';

import { Plate, Shut, Stroke, type ArtProps } from '../parts';

/** Ginger cat on a barstool, with the settled look of having been there since opening. */
export default function CatOnBarstool({ c, fine }: ArtProps) {
  return (
    <>
      {/* The stool. */}
      <Stroke d="M31 72L23 104M69 72L77 104M50 72V104" s={c.sand} w={3.4} />
      <Stroke d="M27 89H73" s={c.sand} w={2.4} />
      <Path d="M22 65H78Q81 65 81 68.5Q81 73 77 73H23Q19 73 19 68.5Q19 65 22 65Z" fill={c.sand} />
      {/* The cat, loafed. */}
      <Stroke d="M29 60Q15 61 17 76Q19 85 25 82" s={c.mustard} w={5.6} />
      <Path d="M25 62Q23 42 37 38H63Q77 42 75 62Q75 66 50 66Q25 66 25 62Z" fill={c.mustard} />
      <Path
        d="M31 36Q29 24 35 19L33 8L45 16H55L67 8L65 19Q71 24 69 36Q67 47 50 47Q33 47 31 36Z"
        fill={c.mustard}
      />
      <Plate>
        <Stroke
          d="M45 17.5V23M50 17V24M55 17.5V23M28 48L34 50M27 55L33 56M72 48L66 50M73 55L67 56"
          s={c.rust}
          w={2.2}
        />
        <Path d="M36 13.5L35.5 18.5L40 16.5ZM64 13.5L64.5 18.5L60 16.5Z" fill={c.pink} />
      </Plate>
      <Stroke d="M23 81.5L26 83" s={c.rust} w={5.6} />
      <Ellipse cx={50} cy={39} rx={7.5} ry={5.5} fill={c.cut} />
      <Path d="M47.5 34.5H52.5L50 38Z" fill={c.pink} />
      <Shut x={41} y={31} w={3.6} c={c} down />
      <Shut x={59} y={31} w={3.6} c={c} down />
      <Ellipse cx={42.5} cy={63.5} rx={6.5} ry={3.6} fill={c.cut} />
      <Ellipse cx={57.5} cy={63.5} rx={6.5} ry={3.6} fill={c.cut} />
      {fine ? (
        <>
          <Stroke d="M50 38V40.5M47 42Q50 43.5 53 42" s={c.ink} w={1} />
          <Stroke d="M42 38L32 36.5M42 40.5L32.5 42M58 38L68 36.5M58 40.5L67.5 42" s={c.cut} w={0.9} />
        </>
      ) : null}
    </>
  );
}
