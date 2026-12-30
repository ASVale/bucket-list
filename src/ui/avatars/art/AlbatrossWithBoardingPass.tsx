import { Circle, Path } from 'react-native-svg';

import { Eye, Plate, Stroke, type ArtProps } from '../parts';

/** Albatross queueing politely at the gate, wings folded, boarding pass in its beak. */
export default function AlbatrossWithBoardingPass({ c, fine }: ArtProps) {
  return (
    <>
      {/* The barrier. */}
      <Stroke d="M84 96V68" s={c.mustard} w={3.4} />
      <Circle cx={84} cy={66} r={3.2} fill={c.mustard} />
      <Stroke d="M84 71Q93 82 104 72" s={c.red} w={2.4} />
      <Stroke d="M36 84V93M46 84V93" s={c.pink} w={2.4} />
      <Path d="M29 97L36 91L43 97ZM40 97L46 91L53 97Z" fill={c.pink} />
      {/* The bird. */}
      <Path d="M16 80Q10 54 34 45Q52 40 59 53Q63 70 51 82Q34 91 16 80Z" fill={c.cut} />
      <Path d="M44 48Q47 34 49 28L64 34Q62 46 59 56Z" fill={c.cut} />
      <Circle cx={56} cy={28} r={11} fill={c.cut} />
      <Path d="M24 51Q44 47 53 60Q42 74 16 85L2 90Q8 68 24 51Z" fill={c.slate} />
      <Path d="M16 85L2 90Q5 80 9 73Q11 80 16 85Z" fill={c.ink} />
      <Path d="M64 23L84 28Q89 29.5 87.5 36L83 33.5L64 33Z" fill={c.pink} />
      <Path d="M80 27L84 28Q89 29.5 87.5 36L83 33.5L80 33.5Z" fill={c.coral} />
      <Eye x={58} y={26.5} r={2.2} c={c} fine={fine} />
      <Stroke d="M53.5 22.5Q58 20.5 62.5 23.5" s={c.slate} w={1.8} />
      {fine ? <Stroke d="M27 60Q38 58 46 63M22 68Q32 67 39 70" s={c.cut} w={1.1} /> : null}
      {/* The boarding pass. */}
      <Path d="M72 33L92 38L88 57L68 52Z" fill={c.cut} />
      <Plate>
        <Path d="M72 33L92 38L91 43L71 38Z" fill={c.red} />
      </Plate>
      {fine ? (
        <>
          <Stroke d="M72.5 43.5L82 46M71.5 47.5L78 49.2" s={c.ink} w={1} />
          <Stroke d="M84.5 46.5L83 53.5M86.5 47L85 54M88.5 47.5L87.2 54.5" s={c.ink} w={0.9} />
        </>
      ) : null}
    </>
  );
}
