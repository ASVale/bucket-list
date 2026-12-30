import { Circle, G, Path } from 'react-native-svg';

import { Plate, Stroke, type ArtProps } from '../parts';

/** Dignified olive toad beneath a striped umbrella. No rain in sight. */
export default function ToadWithUmbrella({ c, fine }: ArtProps) {
  return (
    <>
      <Circle cx={87} cy={57} r={6} fill={c.yellow} />
      {fine ? <Stroke d="M87 47V44M79 50L77 48M77 58H74M80 65L78 67" s={c.yellow} w={1.5} /> : null}
      <G transform="rotate(-14 50 40)">
        <Stroke d="M50 8V3M50 38V84" s={c.ink} w={2.2} />
        <Path
          d="M12 40Q16 10 50 8Q84 10 88 40Q80.4 34.5 72.8 40Q65.2 34.5 57.6 40Q50 34.5 42.4 40Q34.8 34.5 27.2 40Q19.6 34.5 12 40Z"
          fill={c.red}
        />
        <Plate>
          <Path
            d="M50 8Q31 14 27.2 40Q34.8 34.5 42.4 40Q42 18 50 8ZM50 8Q58 18 57.6 40Q65.2 34.5 72.8 40Q69 14 50 8Z"
            fill={c.cut}
          />
        </Plate>
      </G>
      {/* The toad. */}
      <Path d="M14 100Q8 72 28 63Q50 56 72 63Q92 72 86 100Z" fill={c.olive} />
      <Circle cx={35} cy={59} r={10} fill={c.olive} />
      <Circle cx={65} cy={59} r={10} fill={c.olive} />
      <Circle cx={35} cy={60} r={6.5} fill={c.mustard} />
      <Circle cx={65} cy={60} r={6.5} fill={c.mustard} />
      <Path d="M32 62.5H38V65.5H32ZM62 62.5H68V65.5H62Z" fill={c.ink} />
      <Path d="M27.5 61Q35 50 42.5 61ZM57.5 61Q65 50 72.5 61Z" fill={c.olive} />
      <Path d="M32 100Q32 85 50 85Q68 85 68 100Z" fill={c.sand} />
      <Stroke d="M27 78Q50 74.5 73 78" s={c.ink} w={2} />
      <Circle cx={64.5} cy={81} r={5.5} fill={c.olive} />
      {fine ? (
        <>
          <Stroke d="M61 79.5Q64.5 77.5 68 79.5M61.5 82.5Q64.5 80.8 67.5 82.5" s={c.ink} w={0.9} />
          <Path
            d="M20 80A1.6 1.6 0 1 0 20 83.2A1.6 1.6 0 1 0 20 80ZM25 88A1.3 1.3 0 1 0 25 90.6A1.3 1.3 0 1 0 25 88ZM80 84A1.6 1.6 0 1 0 80 87.2A1.6 1.6 0 1 0 80 84ZM76 92A1.2 1.2 0 1 0 76 94.4A1.2 1.2 0 1 0 76 92ZM48 67A1.2 1.2 0 1 0 48 69.4A1.2 1.2 0 1 0 48 67Z"
            fill={c.green}
          />
        </>
      ) : null}
    </>
  );
}
