import { useState } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { C } from '../palette';

/** What is left lying about by somebody who reads in bed. All stand on y = their own height. */

export function Mug({ size = 56 }: { size?: number }) {
  return (
    <Svg width={size} height={size * 1.28} viewBox="0 0 56 72">
      <Defs>
        <LinearGradient id="bed-mug" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#FFF6DF" />
          <Stop offset="0.35" stopColor="#E4E6DC" />
          <Stop offset="1" stopColor="#8E9A98" />
        </LinearGradient>
      </Defs>
      <G fill="none" stroke="#FFF0D2" strokeLinecap="round" strokeOpacity={0.34} strokeWidth={1.6}>
        <Path d="M15 24c-4-5 2-8-1-13s1-6 0-9" />
        <Path d="M25 25c-3-6 3-8 1-13s2-6 1-9" />
      </G>
      <Ellipse cx="22" cy="70.4" rx="21" ry="1.6" fill="#000" opacity={0.45} />
      <Path d="M38 38.5c9-3.5 14.5 1 13.5 8.5-.9 7-7.5 11.5-14.3 11" fill="none" stroke="#A8B2AE" strokeWidth={4.4} />
      <Path d="M38 37.3c9-3.5 14.5 1 13.5 8.5" fill="none" stroke="#E9EBE2" strokeWidth={1.3} />
      <Path d="M3 31.5C3.2 45 4 58 6.6 66.5 7.4 69.3 9.5 70.5 12 70.5H31C33.6 70.5 35.6 69.3 36.5 66.5 39 58 39.8 45 40 31.5Z" fill="url(#bed-mug)" />
      <Path d="M3.3 40.5C15 43.5 28 43.5 39.7 40.5L39.4 46C28 49 15 49 3.6 46Z" fill="#2F6E8E" />
      <Path d="M3.7 48.3C15 51.2 28 51.2 39.2 48.3" stroke="#2F6E8E" strokeWidth={1} fill="none" />
      <Ellipse cx="21.5" cy="31.5" rx="18.5" ry="3.7" fill="#F5F3E8" />
      <Ellipse cx="21.5" cy="32.1" rx="16.6" ry="2.7" fill="#4A2C18" />
      <Path d="M8 31.6c5-1.5 11-1.8 16-1.5" stroke="#9A6A3C" strokeWidth={0.7} fill="none" />
      {/* It has been put down in the same place before. */}
      <Path d="M30.5 35.5c.4 3.5-.3 5.2.3 8.7" stroke="#6B4326" strokeOpacity={0.55} strokeWidth={1} fill="none" />
    </Svg>
  );
}

/** Folded, lying on their lenses' lower rims. */
export function Glasses({ width = 78 }: { width?: number }) {
  return (
    <Svg width={width} height={width * 0.42} viewBox="0 0 78 33">
      <Ellipse cx="39" cy="31.3" rx="35" ry="1.4" fill="#000" opacity={0.4} />
      <Path d="M5 11.5C16 5 44 3.5 71 9.5" fill="none" stroke="#5A2A16" strokeWidth={2.2} strokeLinecap="round" />
      <Path d="M73 12C60 6 32 4.5 8 8.5" fill="none" stroke="#7C3B1E" strokeWidth={2.2} strokeLinecap="round" />
      {[20, 58].map((x) => (
        <G key={x}>
          <Path d={`M${x - 13} 14.5C${x - 13.5} 25 ${x - 7} 30.5 ${x} 30.5C${x + 7.5} 30.5 ${x + 13.5} 25 ${x + 13} 14.5C${x + 8} 11.8 ${x - 8} 11.8 ${x - 13} 14.5Z`} fill="#CFE2DF" fillOpacity={0.2} stroke="#6E3219" strokeWidth={2.6} />
          <Path d={`M${x - 8.5} 17.5l-1.3 6.5M${x - 4.5} 17l-1.8 9`} stroke="#FFF6DF" strokeOpacity={0.6} strokeWidth={1.2} strokeLinecap="round" />
        </G>
      ))}
      <Path d="M33 17C36 13.2 42 13.2 45 17" fill="none" stroke="#6E3219" strokeWidth={2.8} />
      <Path d="M7 14.2C9 13 13 12.3 17 12.2M45.5 14C48 12.9 52 12.3 55 12.2" stroke="#D79A62" strokeWidth={0.9} fill="none" />
    </Svg>
  );
}

/** Two bells, and the time it is. */
export function Clock({ size = 66 }: { size?: number }) {
  const [now] = useState(() => new Date());
  const minute = now.getMinutes() * 6;
  const hour = (now.getHours() % 12) * 30 + minute / 12;
  return (
    <Svg width={size} height={size * 1.08} viewBox="0 0 66 71">
      <Defs>
        <LinearGradient id="bed-clock" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={C.brassLight} />
          <Stop offset="0.5" stopColor={C.brass} />
          <Stop offset="1" stopColor={C.brassDark} />
        </LinearGradient>
      </Defs>
      <Ellipse cx="33" cy="69.7" rx="25" ry="1.4" fill="#000" opacity={0.5} />
      <Path d="M17 60L11.5 69.5M49 60L54.5 69.5" stroke={C.brassDark} strokeWidth={3.6} strokeLinecap="round" />
      <Path d="M24 9C27 3 39 3 42 9" stroke={C.brassDark} strokeWidth={2} fill="none" />
      {[[17, -28], [49, 28]].map(([x, turn]) => (
        <G key={x} transform={`rotate(${turn} ${x} 16)`}>
          <Path d={`M${x - 11} 18.5C${x - 11} 9 ${x + 11} 9 ${x + 11} 18.5Z`} fill="url(#bed-clock)" />
          <Path d={`M${x - 8} 15.5C${x - 6} 12.5 ${x - 2} 11.8 ${x} 11.8`} stroke="#FFF3CB" strokeWidth={1.1} fill="none" strokeLinecap="round" />
          <Circle cx={x} cy={10.3} r={1.7} fill={C.brassDark} />
        </G>
      ))}
      <Circle cx="33" cy="41" r="25.5" fill="url(#bed-clock)" />
      <Circle cx="33" cy="41" r="21.8" fill="#F7EED8" />
      <Path d="M14 33A21 21 0 0 1 45 23.5" stroke="#5A4020" strokeOpacity={0.3} strokeWidth={1.8} fill="none" />
      {Array.from({ length: 12 }, (_, at) => (
        <Line key={at} x1="33" y1={at % 3 ? 22.8 : 22.3} x2="33" y2={at % 3 ? 25 : 27.2} stroke="#2A2017" strokeWidth={at % 3 ? 0.9 : 1.9} transform={`rotate(${at * 30} 33 41)`} />
      ))}
      <G stroke="#2A2017" strokeLinecap="round">
        <Line x1="33" y1="44" x2="33" y2="30.5" strokeWidth={2.4} transform={`rotate(${hour} 33 41)`} />
        <Line x1="33" y1="45" x2="33" y2="25" strokeWidth={1.5} transform={`rotate(${minute} 33 41)`} />
      </G>
      <Line x1="33" y1="41" x2="33" y2="33" stroke="#B3261E" strokeWidth={0.9} transform="rotate(205 33 41)" />
      <Circle cx="33" cy="41" r="1.9" fill="#B3261E" />
    </Svg>
  );
}

/** A pot of string-of-hearts that has started to come down over the edge. */
export function Plant({ height = 92 }: { height?: number }) {
  const leaf = (x: number, y: number, r: number, turn: number, light: boolean) => (
    <Path key={`${x}-${y}`} transform={`rotate(${turn} ${x} ${y})`} fill={light ? '#7FA37A' : '#4B7355'} d={`M${x} ${y}C${x - r * 1.2} ${y - r * 0.7} ${x - r * 0.7} ${y - r * 1.9} ${x} ${y - r * 2.3}C${x + r * 0.7} ${y - r * 1.9} ${x + r * 1.2} ${y - r * 0.7} ${x} ${y}Z`} />
  );
  return (
    <Svg width={height * 0.72} height={height} viewBox="0 0 66 92">
      <Ellipse cx="32" cy="90.5" rx="19" ry="1.5" fill="#000" opacity={0.45} />
      <G fill="none" stroke="#3E5F46" strokeWidth={1.3}>
        <Path d="M32 54C30 36 24 26 16 18" /><Path d="M33 54C34 34 38 22 45 10" /><Path d="M31 54C24 44 14 42 7 47" /><Path d="M35 54C44 42 53 42 59 50" /><Path d="M32 54C32 40 31 30 31 22" />
      </G>
      {[[16, 20, 5, -40, true], [21, 30, 5, -70, false], [26, 40, 5, -60, true], [45, 13, 5, 25, false], [40, 23, 5, 70, true], [36, 35, 5, 60, false], [8, 47, 5, -115, false], [17, 43, 4.5, -30, true], [58, 49, 5, 120, true], [49, 44, 4.5, 30, false], [31, 25, 5, -5, true], [28, 33, 4, -80, false], [24, 25, 4, 30, false], [43, 17, 4, -50, true], [35, 45, 4.5, 85, true], [29, 46, 4.5, -85, false]].map(([x, y, r, turn, light]) => leaf(x as number, y as number, r as number, turn as number, light as boolean))}
      <Path d="M14 53H51L46.5 88C46.3 90 45 91 43 91H22C20 91 18.7 90 18.5 88Z" fill="#B5603A" />
      <Path d="M14 53H51L50 61C38 63.5 27 63.5 15 61Z" fill="#CB7750" />
      <Path d="M19.5 66L21.5 86" stroke="#E8A27C" strokeWidth={1.8} strokeOpacity={0.6} strokeLinecap="round" />
      <Path d="M40 62L37.5 91H43C45 91 46.3 90 46.5 88L50 61Z" fill="#5E2A16" opacity={0.35} />
    </Svg>
  );
}

/** A brass owl. He has read them all. */
export function Owl({ height = 78 }: { height?: number }) {
  return (
    <Svg width={height * 0.68} height={height} viewBox="0 0 53 78">
      <Defs>
        <LinearGradient id="bed-owl" x1="0" y1="0" x2="1" y2="0.6">
          <Stop offset="0" stopColor={C.brassLight} />
          <Stop offset="0.45" stopColor={C.brass} />
          <Stop offset="1" stopColor={C.brassDark} />
        </LinearGradient>
      </Defs>
      <Ellipse cx="26" cy="76.6" rx="22" ry="1.4" fill="#000" opacity={0.5} />
      <Path d="M8 70H45V75.5H8Z" fill={C.brassDark} />
      <Path d="M10 6C14 9.5 19 10.5 26.5 10.5S39 9.5 43 6C45.5 13 45 19 44.5 24 49 36 48 58 40 70H13C5 58 4 36 8.5 24 8 19 7.5 13 10 6Z" fill="url(#bed-owl)" />
      <Path d="M8.5 27C5 42 7 58 14.5 68 18 56 17 40 8.5 27ZM44.5 27C48 42 46 58 38.5 68 35 56 36 40 44.5 27Z" fill={C.brassDark} opacity={0.55} />
      {[17.5, 35.5].map((x) => (
        <G key={x}>
          <Circle cx={x} cy="21" r="8" fill={C.brassLight} />
          <Circle cx={x} cy="21" r="8" fill="none" stroke={C.brassDark} strokeWidth={1.1} />
          <Circle cx={x} cy="21" r="3.5" fill="#2A1A08" />
          <Circle cx={x - 1.2} cy="19.7" r="1.1" fill="#FFF6D8" />
        </G>
      ))}
      <Path d="M26.5 23.5L23.8 28 26.5 33 29.2 28Z" fill={C.brassDark} />
      <Path d="M20 40q3 3.5 6 0q3 3.5 6 0M19 47q3.7 3.7 7.4 0q3.7 3.7 7.4 0M20 54q3 3.5 6 0q3 3.5 6 0M21.5 61q2.5 3 5 0q2.5 3 5 0" stroke={C.brassDark} strokeWidth={1.2} fill="none" />
      <Path d="M17 70v-3.5M21 70v-3.5M32 70v-3.5M36 70v-3.5" stroke={C.brassDark} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

/** Three minutes for an egg, or a chapter. */
export function Hourglass({ height = 76 }: { height?: number }) {
  return (
    <Svg width={height * 0.58} height={height} viewBox="0 0 44 76">
      <Ellipse cx="22" cy="74.8" rx="19" ry="1.3" fill="#000" opacity={0.5} />
      <Path d="M10 9C10 27 19 31 20 37.5 19 44 10 49 10 67H34C34 49 25 44 24 37.5 25 31 34 27 34 9Z" fill="#CFE2DF" fillOpacity={0.22} stroke="#DCEBE6" strokeOpacity={0.6} strokeWidth={0.9} />
      <Path d="M14.5 24C18 26 26 25 30 23 27.5 29 24 31.5 23 36.5H21C20 31.5 16.5 29.5 14.5 24Z" fill="#D9A25A" />
      <Path d="M22 36V62" stroke="#D9A25A" strokeWidth={0.9} />
      <Path d="M11 66C13 60 18 57 22 55.5 26 57 31 60 33 66Z" fill="#D9A25A" />
      <Path d="M13.5 13C13.5 21 15.5 25 18 28.5" stroke="#FFFFFF" strokeOpacity={0.7} strokeWidth={1.2} fill="none" strokeLinecap="round" />
      {[6, 38].map((x) => <Path key={x} d={`M${x} 8c1.8 6-1.8 10 0 17s1.8 12 0 18-1.8 14 0 25`} stroke={C.oakDark} strokeWidth={2.6} fill="none" />)}
      {[3, 67].map((y) => (
        <G key={y}>
          <Rect x="2" y={y} width="40" height="6" rx="1.5" fill={C.oakDark} />
          <Rect x="2.5" y={y + 0.5} width="39" height="1.5" rx="0.7" fill={C.oakLight} opacity={0.7} />
        </G>
      ))}
    </Svg>
  );
}

/** A bent brass sheet with a turned knob: what holds the last one up. */
export function BookEnd({ height = 88 }: { height?: number }) {
  return (
    <Svg width={26} height={height} viewBox="0 0 26 88">
      <Path d="M1 88V20C1 6 15 4 16 16L18 84H25V88Z" fill={C.brass} />
      <Path d="M1 88V20C1 12 5 7.5 9 7.5 5.5 10 4 14 4 20V88Z" fill={C.brassLight} />
      <Path d="M8.5 32C10.5 28 12.5 28 12.5 33V70C12.5 74 9.5 74 8.5 70Z" fill="#101B21" opacity={0.75} />
    </Svg>
  );
}

/** The wall lamp: a bracket, an arm with an elbow, and a pleated shade that has faded on one side. */
export function Lamp({ scale }: { scale: number }) {
  return (
    <Svg width={126 * scale} height={96 * scale} viewBox="0 0 126 96">
      <Defs>
        <LinearGradient id="bed-arm" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={C.brassLight} /><Stop offset="0.5" stopColor={C.brass} /><Stop offset="1" stopColor={C.brassDark} />
        </LinearGradient>
        <LinearGradient id="bed-shade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#C98F3D" /><Stop offset="0.55" stopColor="#F3CB74" /><Stop offset="1" stopColor="#FFF0BE" />
        </LinearGradient>
        <RadialGradient id="bed-bulb" cx="0.5" cy="1" r="0.75">
          <Stop offset="0" stopColor="#FFFDEB" stopOpacity={0.95} /><Stop offset="1" stopColor="#FFFDEB" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Path d="M0 3H6.5C8 3 9 4 9 5.5V30.5C9 32 8 33 6.5 33H0Z" fill="url(#bed-arm)" />
      <Circle cx="4.5" cy="8" r="1.3" fill={C.brassDark} /><Circle cx="4.5" cy="28" r="1.3" fill={C.brassDark} />
      <Path d="M9 18H52C62 18 66 22 66 31" fill="none" stroke={C.brassDark} strokeWidth={5.4} />
      <Path d="M9 17.3H52C62 17.3 65.3 22 65.3 31" fill="none" stroke={C.brass} strokeWidth={4} />
      <Path d="M9 16.2H52C61 16.2 64 20 64.5 27" fill="none" stroke={C.brassLight} strokeWidth={1.2} />
      <Circle cx="33" cy="17.5" r="5" fill="url(#bed-arm)" /><Path d="M30.5 17.5h5" stroke={C.brassDark} strokeWidth={1.2} />
      <Rect x="60" y="27" width="11" height="8" rx="1.5" fill="url(#bed-arm)" />
      <Path d="M47 34H84L111.5 87.5C94 92.5 37 92.5 19.5 87.5Z" fill="url(#bed-shade)" />
      <Path d="M47 34H84L111.5 87.5C94 92.5 37 92.5 19.5 87.5Z" fill="url(#bed-bulb)" />
      {Array.from({ length: 17 }, (_, at) => {
        const share = at / 16;
        const [x1, x2] = [47 + 37 * share, 19.5 + 92 * share];
        const drop = 87.5 + Math.sin(share * Math.PI) * 3.7;
        return <Path key={at} d={`M${x1.toFixed(1)} 34.5L${x2.toFixed(1)} ${drop.toFixed(1)}`} stroke="#8A5A1C" strokeOpacity={0.16 + (at % 3) * 0.07} strokeWidth={0.9} />;
      })}
      <Path d="M46.5 32.5H84.5L86 37.5H45Z" fill="#A66F2A" /><Path d="M47 33.3H84" stroke="#F1D28B" strokeWidth={0.9} />
      <Path d="M20.8 84.5C38 90 93 90 110.2 84.5L111.8 88.2C94 93.5 37 93.5 19.2 88.2Z" fill="#B9802F" />
      <Path d="M21 87C38 92 93 92 110 87" stroke="#FFF3CB" strokeOpacity={0.8} strokeWidth={0.8} strokeDasharray="2.4 1.8" fill="none" />
      <Path d="M100 52L104 71" stroke="#8A5A1C" strokeOpacity={0.25} strokeWidth={6} strokeLinecap="round" />
    </Svg>
  );
}
