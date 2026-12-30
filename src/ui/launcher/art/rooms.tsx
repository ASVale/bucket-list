import type { ReactNode } from 'react';
import { Circle, G, Path, Rect } from 'react-native-svg';

import type { FormId } from '@/core';

export interface Room {
  /** Its colour, for before the pattern and behind it. */
  colour: string;
  /** The size of one repeat, and what is in it. */
  w: number;
  h: number;
  draw: ReactNode;
}

/** The hills of the Lake District's sheet, near enough, as a pattern that meets itself. */
const LOOPS = 'M40 60Q58 34 96 40T140 76T96 118T44 104T40 60ZM54 66Q68 48 94 52T124 78T94 104T58 96T54 66ZM68 72Q78 62 92 65T108 80T91 92T70 86T68 72ZM168 128Q190 108 216 118T228 156T192 176T162 158T168 128ZM180 134Q194 124 210 130T214 152T192 162T176 150T180 134Z';

/**
 * Where each of the drawn styles lives, one repeat of it: behind the style in the
 * picker, and carried on past the form's own edges on a tablet.
 */
export const ROOMS: Partial<Record<FormId, Room>> = {
  // The picture house's plasterwork, with the lights down.
  'end-credits': {
    colour: '#14110D', w: 72, h: 36,
    draw: (
      <G fill="none" stroke="#D9BF7A">
        {[[36, 36], [0, 18], [72, 18], [0, 54], [72, 54]].map(([x, y]) => (
          <G key={`${x}${y}`}>
            <Path d={`M${x - 36} ${y}A36 36 0 0 1 ${x + 36} ${y}`} strokeOpacity={0.24} strokeWidth={1.1} />
            <Path d={`M${x - 24} ${y}A24 24 0 0 1 ${x + 24} ${y}M${x - 12} ${y}A12 12 0 0 1 ${x + 12} ${y}`} strokeOpacity={0.12} strokeWidth={0.9} />
          </G>
        ))}
      </G>
    ),
  },
  'the-hob': {
    colour: '#DDE6D8', w: 116, h: 58,
    draw: (
      <>
        <Rect width={116} height={58} fill="#C4D0C0" />
        <Rect x={1} y={1} width={56} height={56} rx={2} fill="#DEE8DA" />
        <Rect x={59} y={1} width={56} height={56} rx={2} fill="#D8E2D3" />
        <Path d="M3 54V3H54M61 54V3H112" fill="none" stroke="#F6FAF2" strokeWidth={1.8} />
        <Path d="M12 30L30 12M72 40L98 14" stroke="#FFFFFF" strokeOpacity={0.42} strokeWidth={5} strokeLinecap="round" />
      </>
    ),
  },
  // The sea of the poster: its grid, and the odd star to steer by.
  'world-map': {
    colour: '#14213D', w: 96, h: 96,
    draw: (
      <>
        <Path d="M0 0.5H96M0.5 0V96" stroke="#E8CF86" strokeOpacity={0.2} strokeWidth={0.9} />
        <Path d="M48 0V96M0 48H96" stroke="#E8CF86" strokeOpacity={0.09} strokeWidth={0.8} />
        <Path d="M0-5L1.4-1.4L5 0L1.4 1.4L0 5L-1.4 1.4L-5 0L-1.4-1.4Z" transform="translate(48 48)" fill="#E8CF86" fillOpacity={0.3} />
      </>
    ),
  },
  // The clubhouse's boards.
  'scarf-rail': {
    colour: '#6A1426', w: 132, h: 520,
    draw: (
      <>
        <Path d="M0 0H44V520H0Z" fill="#74172A" />
        <Path d="M44 0H88V520H44Z" fill="#6A1325" />
        <Path d="M88 0H132V520H88Z" fill="#711628" />
        <Path d="M0.8 0V520M44.8 0V520M88.8 0V520" stroke="#36060F" strokeWidth={1.8} />
        <Path d="M2.6 0V520M46.6 0V520M90.6 0V520" stroke="#A5394E" strokeOpacity={0.6} strokeWidth={1} />
        <Path d="M20 0C24 120 14 240 21 360S18 470 20 520M66 0C60 140 72 260 65 390S69 480 66 520M112 0C117 110 106 250 113 370S108 470 112 520" fill="none" stroke="#36060F" strokeOpacity={0.25} strokeWidth={1.2} />
      </>
    ),
  },
  'water-map': {
    colour: '#DAD6CB', w: 120, h: 104,
    draw: (
      <>
        {[[8, 12], [31, 6], [52, 20], [79, 9], [104, 18], [18, 38], [44, 47], [68, 36], [95, 44], [114, 58], [6, 66], [33, 73], [58, 64], [84, 76], [20, 94], [49, 97], [74, 92], [108, 90]].map(([x, y]) => (
          <Circle key={`${x}-${y}`} cx={x} cy={y} r={0.9} fill="#857E70" fillOpacity={0.5} />
        ))}
        <Path d="M0 30L46 26L120 30M46 26L58 104M58 0L46 26" fill="none" stroke="#3C4654" strokeOpacity={0.2} strokeWidth={0.8} />
        <Path d="M0 31.2L46 27.2L120 31.2M47.2 27L59.2 104M59.2 0L47.2 26" fill="none" stroke="#FFFCF4" strokeOpacity={0.6} strokeWidth={0.8} />
      </>
    ),
  },
  // Bedroom wallpaper after dark: moons and sprigs.
  'bedside-books': {
    colour: '#1B2C34', w: 88, h: 104,
    draw: (
      <G stroke="#8FB0AE" strokeOpacity={0.24} strokeWidth={1.3} fill="none" strokeLinecap="round">
        {[[22, 30], [66, 82]].map(([x, y]) => (
          <G key={x} transform={`translate(${x} ${y})`}>
            <Path d="M0 20Q-2 4 0-16M0 10Q-10 6-12-4Q-2-2 0 10ZM0 4Q10 0 12-10Q2-8 0 4ZM0-6Q-7-9-8-16Q-1-14 0-6Z" />
          </G>
        ))}
        <Path d="M70 24A9 9 0 1 0 77 37A11 11 0 0 1 70 24ZM26 76A9 9 0 1 0 33 89A11 11 0 0 1 26 76Z" stroke="#E9C46A" strokeOpacity={0.34} />
      </G>
    ),
  },
  'table-map': {
    colour: '#523A2C', w: 460, h: 176,
    draw: (
      <>
        <Path d="M0 0H460V88H0Z" fill="#57402F" />
        <Path d="M0 88H460V176H0Z" fill="#4C3527" />
        <Path d="M0 88H460M0 175H460" stroke="#24150C" strokeOpacity={0.8} strokeWidth={2.2} />
        <Path d="M0 90H460M0 1H460" stroke="#A67E5C" strokeOpacity={0.3} strokeWidth={1.1} />
        <Path d="M0 20C90 12 170 28 260 20S400 14 460 20M0 42C100 50 190 34 280 43S410 48 460 42M0 66C80 60 200 72 290 64S400 62 460 66M0 112C110 104 200 120 290 111S420 106 460 112M0 134C70 142 180 126 270 135S410 140 460 134M0 156C100 150 210 162 300 154S420 152 460 156" fill="none" stroke="#24150C" strokeOpacity={0.3} strokeWidth={1.3} />
      </>
    ),
  },
  // The back of the shelf by the television: dark veneer.
  'tape-shelf': {
    colour: '#3A2415', w: 150, h: 460,
    draw: (
      <>
        <Path d="M0 0H75V460H0Z" fill="#3D2617" />
        <Path d="M75 0H150V460H75Z" fill="#362012" />
        <Path d="M75 0V460M149.5 0V460" stroke="#180B04" strokeOpacity={0.85} strokeWidth={1.8} />
        <Path d="M12 0C18 110 6 220 13 330S9 420 12 460M30 0C24 130 38 230 29 340S33 420 30 460M52 0C58 90 46 210 53 320S50 420 52 460M92 0C86 120 98 240 91 350S94 430 92 460M112 0C118 100 106 230 113 330S109 420 112 460M134 0C128 140 140 250 133 350S136 420 134 460" fill="none" stroke="#7A5232" strokeOpacity={0.32} strokeWidth={1.3} />
      </>
    ),
  },
  'contour-map': {
    colour: '#F1E7CF', w: 250, h: 200,
    draw: (
      <>
        <Path d="M0 0.5H250M0.5 0V200M125 0V200M0 100H250" stroke="#8DB9C4" strokeOpacity={0.4} strokeWidth={0.9} />
        <Path d={LOOPS} fill="none" stroke="#B57A45" strokeOpacity={0.42} strokeWidth={1.2} />
        <Path d="M0 28Q14 22 20 10T48 0M250 28Q226 40 214 66T234 100Q246 96 250 84M0 84Q12 76 10 60T0 46M250 46Q240 50 238 62T250 84" fill="none" stroke="#B57A45" strokeOpacity={0.26} strokeWidth={1.1} />
      </>
    ),
  },
  // Ridge behind ridge, for ever.
  'fell-skyline': {
    colour: '#A6C1C6', w: 320, h: 96,
    draw: (
      <>
        <Path d="M0 40L34 22L58 34L92 10L124 30L150 24L188 42L226 16L262 34L290 26L320 40V96H0Z" fill="#8FB0B8" fillOpacity={0.55} />
        <Path d="M0 40L34 22L58 34L92 10L124 30L150 24L188 42L226 16L262 34L290 26L320 40" fill="none" stroke="#F4EFDD" strokeOpacity={0.55} strokeWidth={1.2} />
        <Path d="M0 82L42 66L70 76L112 56L146 74L186 62L214 78L254 58L284 72L320 82V96H0Z" fill="#7496A0" fillOpacity={0.36} />
        <Path d="M0 82L42 66L70 76L112 56L146 74L186 62L214 78L254 58L284 72L320 82" fill="none" stroke="#F4EFDD" strokeOpacity={0.4} strokeWidth={1.1} />
      </>
    ),
  },
  // The cupboard under the stairs, painted.
  'parcel-pile': {
    colour: '#4A6B60', w: 54, h: 200,
    draw: (
      <>
        <Path d="M0 0H54V200H0Z" fill="#4A6B60" />
        <Path d="M0.8 0V200" stroke="#25392F" strokeWidth={2} />
        <Path d="M3 0V200" stroke="#7E9F91" strokeOpacity={0.65} strokeWidth={1.2} />
        <Path d="M52 0V200" stroke="#25392F" strokeOpacity={0.35} strokeWidth={1.6} />
        <Circle cx={27} cy={14} r={1.6} fill="#25392F" fillOpacity={0.35} />
      </>
    ),
  },
};
