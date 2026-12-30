import { Circle, Path } from 'react-native-svg';

import { Eye, Plate, Stroke, type ArtProps } from '../parts';

/** Sleek wet otter. Mustard bobble hat, completely dry. */
export default function OtterInBobbleHat({ c, fine }: ArtProps) {
  return (
    <>
      <Path d="M30 100Q32 74 36 62H64Q68 74 70 100Z" fill={c.brown} />
      <Path d="M40 100Q40 76 50 71Q60 76 60 100Z" fill={c.sand} />
      <Circle cx={25} cy={47} r={4.2} fill={c.brown} />
      <Circle cx={75} cy={47} r={4.2} fill={c.brown} />
      <Path d="M26 52Q24 34 38 30H62Q76 34 74 52Q74 68 50 71Q26 68 26 52Z" fill={c.brown} />
      <Path d="M35 57Q35 46 50 46Q65 46 65 57Q65 66.5 50 68Q35 66.5 35 57Z" fill={c.sand} />
      <Path d="M43.5 49Q50 45.5 56.5 49Q55.5 55.5 50 56.5Q44.5 55.5 43.5 49Z" fill={c.ink} />
      <Stroke d="M50 56.5V60M45 61.5Q50 65 55 61.5" s={c.ink} w={1.5} />
      <Eye x={36.5} y={45} c={c} fine={fine} />
      <Eye x={63.5} y={45} c={c} fine={fine} />
      {/* The hat. */}
      <Circle cx={50} cy={10.5} r={7} fill={c.cut} />
      <Path d="M28 34Q27 13 50 13Q73 13 72 34Z" fill={c.mustard} />
      <Path d="M24.5 31Q50 25 75.5 31Q77.5 36 75.5 40.5Q50 34.5 24.5 40.5Q22.5 36 24.5 31Z" fill={c.cut} />
      <Plate>
        <Stroke
          d="M32 31V38M38 29.5V36.5M44 29V35.5M50 28.5V35M56 29V35.5M62 29.5V36.5M68 31V38"
          s={c.mustard}
          w={1.6}
        />
        {fine ? <Stroke d="M32 23L37 18L42 23L47 18L52 23L57 18L62 23L67 18" s={c.cut} w={1.4} /> : null}
      </Plate>
      {/* The river, and what is still running off him. */}
      <Path d="M0 85Q12 80 25 85T50 85T75 85T100 85V100H0Z" fill={c.teal} />
      {fine ? (
        <>
          <Stroke d="M36 57L26.5 55M36 61L27 63M64 57L73.5 55M64 61L73 63" s={c.ink} w={0.9} />
          <Stroke d="M24 91Q31 88 38 91M62 91Q69 88 76 91" s={c.cut} w={1.3} />
          <Path
            d="M23 55Q21 59 23 60.5Q25 59 23 55ZM78 58Q76 62 78 63.5Q80 62 78 58ZM30 71Q28 75 30 76.5Q32 75 30 71Z"
            fill={c.teal}
          />
        </>
      ) : null}
    </>
  );
}
