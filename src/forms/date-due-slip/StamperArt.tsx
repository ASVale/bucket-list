import { memo } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop, Text } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { blurred, drawSheet, pathOf } from './draw/sheet';
import { SheetImage } from './SheetImage';

const VIEW = '0 0 66 92';
/** A turned beech handle: a flattened knob on a waisted neck. */
const KNOB = 'M33 1.2C44.5 1.2 52 6.4 52 14.6C52 22 46 26.6 39.6 28.2C38.2 31.6 38.4 36.5 41.2 42.6H24.8C27.6 36.5 27.8 31.6 26.4 28.2C20 26.6 14 22 14 14.6C14 6.4 21.5 1.2 33 1.2Z';
const FRAME = 'M12.5 48H53.5Q56 48 56 50.5V78H10V50.5Q10 48 12.5 48Z';

/** A self-inking dater: beech, steel, and four rubber bands of figures. */
export const StamperArt = memo(function StamperArt({ width, height, date }: { width: number; height: number; date: string }) {
  const [day = '', month = '', year = ''] = date.split(' ');
  const bands = [
    { x: 14.6, w: 5.8, text: day[0] ?? '' },
    { x: 21.2, w: 5.8, text: day[1] ?? '' },
    { x: 28.2, w: 11.6, text: month },
    { x: 41, w: 10.4, text: year },
  ];
  return (
    <Svg width={width} height={height} viewBox={VIEW}>
      <Defs>
        <RadialGradient id="slip-knob" cx="36%" cy="16%" r="80%">
          <Stop offset="0" stopColor="#D79A5C" />
          <Stop offset="0.38" stopColor="#A9682F" />
          <Stop offset="0.78" stopColor="#7A4419" />
          <Stop offset="1" stopColor="#512A0C" />
        </RadialGradient>
        <LinearGradient id="slip-steel" x1="0" x2="1" y1="0" y2="0">
          <Stop offset="0" stopColor="#8D949B" />
          <Stop offset="0.12" stopColor="#E9EDF0" />
          <Stop offset="0.3" stopColor="#BFC5CB" />
          <Stop offset="0.72" stopColor="#A1A8AF" />
          <Stop offset="0.9" stopColor="#D5DADF" />
          <Stop offset="1" stopColor="#6E757C" />
        </LinearGradient>
        <LinearGradient id="slip-collar" x1="0" x2="1" y1="0" y2="0">
          <Stop offset="0" stopColor="#8A6420" />
          <Stop offset="0.3" stopColor="#F3DC94" />
          <Stop offset="0.6" stopColor="#C79A3E" />
          <Stop offset="1" stopColor="#7A5517" />
        </LinearGradient>
        <LinearGradient id="slip-band" x1="0" x2="0" y1="0" y2="1">
          <Stop offset="0" stopColor="#0E0E10" />
          <Stop offset="0.5" stopColor="#3B3B41" />
          <Stop offset="1" stopColor="#0E0E10" />
        </LinearGradient>
        <LinearGradient id="slip-foot" x1="0" x2="0" y1="0" y2="1">
          <Stop offset="0" stopColor="#4A4A50" />
          <Stop offset="0.25" stopColor="#26262A" />
          <Stop offset="1" stopColor="#141416" />
        </LinearGradient>
      </Defs>

      <Path d={KNOB} fill="url(#slip-knob)" />
      {/* End grain and the turner's lines. */}
      <G fill="none" stroke="#5A300F" strokeWidth={0.55} opacity={0.42}>
        <Path d="M15.6 11.6Q33 17.6 50.4 11.6M14.2 15.4Q33 22.4 51.8 15.4M16.2 20.4Q33 27 49.8 20.4" />
        <Path d="M27.4 30.4Q33 32 38.6 30.4M27 34.4Q33 36 39 34.4" />
      </G>
      <Path d="M20 9.4Q24.4 4.6 32 4" fill="none" stroke="#FFE2B4" strokeWidth={2.2} strokeLinecap="round" opacity={0.72} />
      <Path d="M18 13Q18.4 11.8 19 11" fill="none" stroke="#FFE2B4" strokeWidth={1.6} strokeLinecap="round" opacity={0.5} />
      <Path d="M29.2 31V40" fill="none" stroke="#E2AC71" strokeWidth={1.1} strokeLinecap="round" opacity={0.5} />

      <Rect x={20.5} y={41.6} width={25} height={6.8} rx={1.6} fill="url(#slip-collar)" />
      <Line x1={21} x2={45} y1={45} y2={45} stroke="#6E4C12" strokeWidth={0.6} opacity={0.7} />

      <Path d={FRAME} fill="url(#slip-steel)" />
      <Path d="M12 48.8H54" stroke="#FFFFFF" strokeWidth={0.8} opacity={0.8} />
      <Rect x={13.4} y={52} width={39.2} height={22.4} rx={1.6} fill="#1A1A1D" />
      {bands.map((band) => (
        <G key={band.x}>
          <Rect x={band.x} y={52.4} width={band.w} height={21.6} rx={0.8} fill="url(#slip-band)" />
          <Text x={band.x + band.w / 2} y={65.4} fontSize={6} textAnchor="middle" fill="#C9C2D6" fontFamily={font.courier.bold}>
            {band.text}
          </Text>
          <Path d={`M${band.x} 58.2h${band.w}M${band.x} 68.4h${band.w}`} stroke="#08080A" strokeWidth={0.7} />
        </G>
      ))}
      {/* The thumb wheel that turns the bands. */}
      <Rect x={55.4} y={56.5} width={4.4} height={13} rx={1.4} fill="#7C838A" />
      <Path d="M55.6 59h4M55.6 61.4h4M55.6 63.8h4M55.6 66.2h4" stroke="#43484D" strokeWidth={0.8} />
      <Circle cx={11.8} cy={76} r={1} fill="#6E757C" />
      <Circle cx={54.2} cy={76} r={1} fill="#6E757C" />

      <Rect x={5.5} y={77.6} width={55} height={9} rx={2.2} fill="url(#slip-foot)" />
      <Path d="M8 78.7H58" stroke="#8D8D95" strokeWidth={0.6} opacity={0.75} />
      {/* The rubber, inked. */}
      <Path d="M7.6 86.4H58.4L57.6 90.6Q33 91.6 8.4 90.6Z" fill="#4A2C7A" />
      <Path d="M8 87.3H58" stroke="#8463BC" strokeWidth={0.7} opacity={0.8} />
      <Ellipse cx={21} cy={86.8} rx={3.4} ry={0.8} fill="#5B3A8C" />
      <Ellipse cx={47} cy={86.7} rx={2.2} ry={0.7} fill="#5B3A8C" />
    </Svg>
  );
});

export const StamperShadow = memo(function StamperShadow({ width, height }: { width: number; height: number }) {
  const sheet = drawSheet(
    `stamper-shadow-${width}`,
    width,
    height,
    (canvas) => {
      canvas.scale(width / 66, height / 92);
      const paint = blurred('#2A1804', 1, 2.6);
      canvas.drawPath(pathOf(KNOB), paint);
      canvas.drawPath(pathOf(FRAME), paint);
      canvas.drawPath(pathOf('M5.5 77.6H60.5V90.5H5.5Z'), paint);
    },
    { pad: 16, density: 1, rank: 2 },
  );
  return <SheetImage sheet={sheet} />;
});
