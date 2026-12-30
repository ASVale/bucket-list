import { Ellipse, Path } from 'react-native-svg';

import { Eye, Plate, Stroke, type ArtProps } from '../parts';

/** Old tortoise whose shell opens as a tidy bookcase with a tiny lamp. */
export default function TortoiseWithBookcase({ c, fine }: ArtProps) {
  return (
    <>
      <Path d="M12 70L4 76L13 77Z" fill={c.olive} />
      <Path
        d="M20 72H34V84Q34 87 31 87H23Q20 87 20 84ZM56 72H70V84Q70 87 67 87H59Q56 87 56 84Z"
        fill={c.olive}
      />
      <Stroke d="M72 68Q85 66 86 50" s={c.olive} w={9} />
      <Ellipse cx={87} cy={45} rx={8.5} ry={7} fill={c.olive} />
      <Eye x={89} y={44} r={2.1} c={c} fine={fine} />
      {fine ? (
        <>
          <Stroke d="M88 49.5Q92 50.5 94.5 48" s={c.ink} w={1.1} />
          <Stroke d="M78 62Q81 64 84 62M80 57Q83 59 86 57" s={c.cut} w={1} />
          <Stroke d="M85 40.5Q88.5 38.5 92 40.5" s={c.ink} w={1.1} />
        </>
      ) : null}
      {/* The shell: a bookcase, with its door swung up out of the way. */}
      <Path d="M11 40Q4 52 9 68L14 66Q11 52 15 43Z" fill={c.brown} />
      <Path d="M12 74Q10 28 45 28Q80 28 78 74Z" fill={c.brown} />
      <Path d="M18 68Q18 35 45 35Q72 35 72 68Z" fill={c.umber} />
      <Plate>
        <Path
          d="M23 55H27.5V68H23ZM33 53.5H37V68H33ZM43.5 54.5H48V68H43.5ZM30 41H34V50H30ZM40 38.5H44.5V50H40Z"
          fill={c.red}
        />
        <Path d="M27.5 57H33V68H27.5ZM48 56H53V68H48ZM34 39.5H40V50H34Z" fill={c.teal} />
        <Path d="M37 56H43.5V68H37ZM60.5 55H65V68H60.5ZM44.5 41.5H48.5V50H44.5Z" fill={c.mustard} />
        <Path d="M53 54L57.5 54.8L55.5 68H51ZM26 43.5H30V50H26Z" fill={c.cut} />
      </Plate>
      <Path d="M19 50H71V52.5H19ZM10 68H80Q82 68 82 71Q82 74 80 74H10Q8 74 8 71Q8 68 10 68Z" fill={c.brown} />
      {/* The lamp. */}
      <Path d="M53 44.5L55.5 38H62.5L65 44.5Z" fill={c.yellow} />
      <Stroke d="M59 44.5V49.5M56 49.8H62" s={c.cut} w={1.3} />
    </>
  );
}
