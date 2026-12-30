import Svg, { Path } from 'react-native-svg';

import { GOLD } from './tints';

const STAR = 'M30 3L38 21.5L58 23.4L43 36.8L47.4 56.4L30 46.2L12.6 56.4L17 36.8L2 23.4L22 21.5Z';

/** The foil star off a school reward chart. `spent` leaves only its outline on the sheet. */
export function GoldStar({ size, spent = false }: { size: number; spent?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 60 60" style={{ overflow: 'visible' }}>
      {spent ? (
        <Path d={STAR} fill="rgba(60,48,24,0.05)" stroke="#6F6A60" strokeWidth={1.6} strokeDasharray="4 4" strokeLinejoin="round" />
      ) : (
        <>
          <Path d={STAR} fill="#3C2814" opacity={0.25} strokeLinejoin="round" transform="translate(1.5 3)" />
          <Path d={STAR} fill={GOLD} stroke="#C98A00" strokeWidth={1.2} strokeLinejoin="round" />
          <Path d="M30 3L30 32L38 21.5ZM58 23.4L30 32L43 36.8ZM47.4 56.4L30 32L30 46.2ZM12.6 56.4L30 32L17 36.8ZM2 23.4L30 32L22 21.5Z" fill="#FFE68A" opacity={0.85} />
          <Path d="M30 3L30 32L22 21.5ZM58 23.4L30 32L38 21.5ZM47.4 56.4L30 32L43 36.8ZM12.6 56.4L30 32L30 46.2ZM2 23.4L30 32L17 36.8Z" fill="#D99A00" opacity={0.35} />
        </>
      )}
    </Svg>
  );
}
