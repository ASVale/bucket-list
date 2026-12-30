import { memo, useMemo } from 'react';
import Svg, { Circle, Defs, G, Line, Path, Pattern, Rect, Text as SvgText } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { ink } from '../palette';
import { AREAS, DISTRICTS, PARKS, type Area } from './london';
import { blob, fitLabels, overlap, pointAlong, riverShape, scallopedEdge, SHEET, toSheet, UNITS_PER_METRE, Z0, type Lettered } from './sheet';

/**
 * The paper placemat, printed with London: the piece of it inside a window,
 * drawn for one zoom. Shapes are kept in sheet units and enlarged by `r`; what
 * is lettered or ruled as on a map (area names, the river's banks) is given in
 * screen points, so it stays the same size however close you lean, and more
 * names appear as there is room for them. What is printed as decoration (the
 * title, the compass, the border, the ring a glass left) is part of the paper
 * and grows with it.
 */
export interface Window {
  /** In sheet units. */
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Props {
  window: Window;
  /** The zoom it is drawn for. */
  zoom: number;
  title: string;
  /** Where the plates are, in sheet units: no name is lettered under one. */
  avoid?: readonly { x: number; y: number }[];
  /** What stands over the paper without moving with it (the keys), in the paper's own points at this zoom: no name is lettered under one. */
  clear?: readonly Lettered[];
  /** The title is printed whole or not at all: left out when part of it would be off the edge or under something. */
  showTitle?: boolean;
  /** The same for the compass. */
  showRose?: boolean;
}

const CORNER = { x: 78, y: 92 };
const ROSE = { x: SHEET.width - 150, y: 150 };

/** The room the compass takes on the sheet, in sheet units. */
export const ROSE_BOX = { left: ROSE.x - 62, top: ROSE.y - 92, right: ROSE.x + 62, bottom: ROSE.y + 64 };

/** The room the title takes on the sheet, in sheet units. */
export function titleBox(title: string): { left: number; top: number; right: number; bottom: number } {
  const letters = Math.min(22, title.length);
  return { left: CORNER.x - 8, top: CORNER.y - 20, right: CORNER.x + Math.max(372, letters * 27 + 8), bottom: CORNER.y + 106 };
}

const RIVER = riverShape();
const EDGE = scallopedEdge(SHEET.width, SHEET.height, 8);

const PARK_SHAPES = PARKS.map((park) => {
  const at = toSheet(park);
  return { ...park, ...at, d: blob(at.x, at.y, park.across * UNITS_PER_METRE, park.down * UNITS_PER_METRE, park.turn, park.name) };
});

/** Where most of the houses are: a pale tint of dots, as a printer shades a built-up area. */
const BUILT_UP = (() => {
  const at = toSheet({ lat: 51.507, lng: -0.11 });
  return blob(at.x, at.y, 14_500 * UNITS_PER_METRE, 10_500 * UNITS_PER_METRE, -6, 'the smoke', 14);
})();

const TIER_FROM = { 1: 0, 2: 11.1, 3: 12.2 } as const;

const within = (window: Window, x: number, y: number, margin: number) =>
  x > window.x - margin && x < window.x + window.width + margin && y > window.y - margin && y < window.y + window.height + margin;

function PlacematArt({ window, zoom, title, avoid, clear, showTitle = true, showRose = true }: Props) {
  /** Screen points to a sheet unit at this zoom. */
  const r = 2 ** (zoom - Z0);
  const px = (points: number) => points / r;

  const names = useMemo(() => {
    const size = Math.min(13.5, 10.5 + Math.max(0, zoom - 10) * 0.7);
    const wanted = [...AREAS]
      .filter((area) => zoom >= TIER_FROM[area.tier])
      .sort((a, b) => a.tier - b.tier)
      .map((area: Area) => {
        const at = toSheet(area);
        const text = area.name.toUpperCase();
        return { text, x: at.x * r, y: at.y * r, half: (text.length * size * 0.56 + 4) / 2, height: size + 3, size, tier: area.tier };
      });
    const plates = (avoid ?? []).map((plate) => ({ x: plate.x * r, y: plate.y * r, half: 19, height: 34 }));
    return fitLabels(wanted, 3, plates, clear);
  }, [zoom, r, avoid, clear]);

  const parkNames = useMemo(() => {
    const size = Math.min(14, 11 + Math.max(0, zoom - 10.5) * 0.7);
    return PARK_SHAPES.filter((park) => zoom >= TIER_FROM[park.tier] + 0.3 && park.across * UNITS_PER_METRE * r > 26)
      .map((park) => ({ name: park.name, x: park.x * r, y: park.y * r, size }))
      .filter((park) => !(clear ?? []).some((other) => overlap(other, { x: park.x, y: park.y, half: park.name.length * size * 0.24, height: size + 3 }, 3)));
  }, [zoom, r, clear]);

  // The river's name, a letter at a time along the water, twice: once in town and once out west.
  const riverLetters = useMemo(() => {
    if (zoom < 10.6) return [];
    const text = 'River Thames';
    const step = 15 / r;
    const out: { letter: string; x: number; y: number; angle: number; key: string }[] = [];
    for (const start of [0.2, 0.62]) {
      const from = RIVER.length * start;
      const first = pointAlong(RIVER.line, from);
      const last = pointAlong(RIVER.line, from + step * text.length);
      // Lettering that would read right to left is left out: a name upside down is worse than none.
      if (last.x < first.x) continue;
      [...text].forEach((letter, index) => {
        const at = pointAlong(RIVER.line, from + step * index);
        if (letter !== ' ') out.push({ letter, x: at.x * r, y: at.y * r, angle: at.angle, key: `${start}-${index}` });
      });
    }
    return out;
  }, [zoom, r]);

  const view = `${window.x * r} ${window.y * r} ${window.width * r} ${window.height * r}`;
  const corner = CORNER;
  const rose = ROSE;
  const foot = { x: 70, y: SHEET.height - 78 };
  const mile = 1609.344 * UNITS_PER_METRE;
  const stain = { x: SHEET.width - 215, y: SHEET.height - 205 };

  return (
    <Svg width={window.width * r} height={window.height * r} viewBox={view}>
      <Defs>
        <Pattern id="tm-dots" patternUnits="userSpaceOnUse" width={7} height={7}>
          <Circle cx={1.6} cy={1.6} r={0.72} fill={ink.sepiaFaint} />
          <Circle cx={5.1} cy={5.1} r={0.72} fill={ink.sepiaFaint} />
        </Pattern>
        <Pattern id="tm-trees" patternUnits="userSpaceOnUse" width={9} height={8}>
          <Path d="M1.6 5.6l1.3-2.6 1.3 2.6z" fill={ink.parkInk} fillOpacity={0.42} />
          <Path d="M6.2 2.9l1.1-2.2 1.1 2.2z" fill={ink.parkInk} fillOpacity={0.3} />
        </Pattern>
      </Defs>

      <G transform={`scale(${r})`}>
        {/* The table: a few long lines of grain, and the gap between two boards. */}
        {[-520, -260, 180, 470, 820, 1120, 1490, 1730].map((y, index) => (
          <Path
            key={y}
            d={`M-2400 ${y}c700 ${index % 2 ? 26 : -18} 1500 ${index % 2 ? -30 : 22} 2600 ${index % 3 ? 8 : -12}s1700 ${index % 2 ? 22 : -26} 3200 0`}
            stroke={index % 3 === 0 ? ink.tableSeam : ink.tableDark}
            strokeWidth={index % 3 === 0 ? 3.2 : 1.6}
            strokeOpacity={index % 3 === 0 ? 0.75 : 0.55}
            fill="none"
          />
        ))}

        {/* What is laid either side of the mat. */}
        <G transform={`translate(${-250} ${SHEET.height * 0.2}) rotate(-2)`}>
          <Path d="M8 0v250M36 0v250M64 0v250M92 0v250" stroke="#00000030" strokeWidth={20} strokeLinecap="round" transform="translate(9 12)" />
          <Path
            d="M0 0v250c0 120 34 150 36 210l-10 520c0 60 48 60 48 0l-10-520c2-60 36-90 36-210v-250h-16v240h-12v-240h-16v240h-12v-240h-16v240h-12v-240z"
            fill={ink.steel}
            stroke={ink.steelDark}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <Path d="M50 470l-6 500" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={5} strokeLinecap="round" />
        </G>
        <G transform={`translate(${SHEET.width + 150} ${SHEET.height * 0.17}) rotate(1.5)`}>
          <Path d="M62 0c-78 90-76 420-66 560h72l14 430c0 62-58 62-58 0l10-430" fill="#00000030" transform="translate(10 14)" />
          <Path
            d="M62 0c-78 90-76 420-66 560h66zM-2 560h64l8 440c0 60-64 60-64 0z"
            fill={ink.steel}
            stroke={ink.steelDark}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <Path d="M48 60c-30 120-34 330-30 480" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={5} strokeLinecap="round" fill="none" />
        </G>

        {/* The paper, and the shadow it lies on. */}
        <Path d={EDGE} fill="#000000" fillOpacity={0.16} transform="translate(5 9)" />
        <Path d={EDGE} fill="#000000" fillOpacity={0.14} transform="translate(2 4)" />
        <Path d={EDGE} fill={ink.mat} />
        <Rect x={0} y={0} width={SHEET.width} height={SHEET.height} fill={ink.matShade} fillOpacity={0.28} />
        <Rect x={22} y={22} width={SHEET.width - 44} height={SHEET.height - 44} fill={ink.mat} />

        <Path d={BUILT_UP} fill="url(#tm-dots)" fillOpacity={0.55} />

        {PARK_SHAPES.map((park) =>
          within(window, park.x, park.y, 160) ? (
            <G key={park.name}>
              <Path d={park.d} fill={ink.park} />
              <Path d={park.d} fill="url(#tm-trees)" />
              <Path d={park.d} fill="none" stroke={ink.parkInk} strokeWidth={px(1.1)} strokeOpacity={0.8} />
            </G>
          ) : null,
        )}

        <Path d={RIVER.outline} fill={ink.water} stroke={ink.waterInk} strokeWidth={px(1.3)} strokeLinejoin="round" />
        {zoom >= 11.4 ? (
          <Path
            d={RIVER.middle}
            fill="none"
            stroke={ink.waterDeep}
            strokeOpacity={0.5}
            strokeWidth={px(0.9)}
            strokeDasharray={`${px(9)} ${px(7)} ${px(2)} ${px(7)}`}
            strokeLinecap="round"
          />
        ) : null}

        {/* The printed border: a thick rule and a thin one, as on a menu. */}
        <Rect x={26} y={26} width={SHEET.width - 52} height={SHEET.height - 52} fill="none" stroke={ink.tomato} strokeWidth={3.2} />
        <Rect x={33} y={33} width={SHEET.width - 66} height={SHEET.height - 66} fill="none" stroke={ink.tomato} strokeWidth={0.9} />
        {[
          [33, 33], [SHEET.width - 33, 33], [33, SHEET.height - 33], [SHEET.width - 33, SHEET.height - 33],
        ].map(([x, y]) => (
          <Path key={`${x}-${y}`} d={`M${x} ${y - 9}l9 9-9 9-9-9z`} fill={ink.mat} stroke={ink.tomato} strokeWidth={1.4} />
        ))}

        {/* The districts of the post, large and pale behind everything. */}
        {zoom < 12.4
          ? DISTRICTS.map((district) => {
              const at = toSheet(district);
              return (
                <SvgText
                  key={district.code}
                  x={at.x}
                  y={at.y}
                  fontFamily={font.dmSerif.regular}
                  fontSize={92}
                  textAnchor="middle"
                  fill={ink.tomato}
                  fillOpacity={0.11}>
                  {district.code}
                </SvgText>
              );
            })
          : null}

        {/* The title, top left where the suburbs leave room for it. */}
        <G transform={`translate(${corner.x} ${corner.y})`} opacity={showTitle ? 1 : 0}>
          <SvgText x={0} y={0} fontFamily={font.sofia.bold} fontSize={15} letterSpacing={5.2} fill={ink.tomato}>
            LONDON, MORE OR LESS
          </SvgText>
          <SvgText x={-2} y={52} fontFamily={font.dmSerif.regular} fontSize={50} fill={ink.sepia}>
            {title.length > 22 ? `${title.slice(0, 21)}…` : title}
          </SvgText>
          <Path d="M0 70h64m8 0l6-5 6 5-6 5zm20 0h220" stroke={ink.tomato} strokeWidth={1.6} fill={ink.tomato} />
          <SvgText x={0} y={96} fontFamily={font.cormorant.semiboldItalic} fontSize={21} fill={ink.sepiaSoft}>
            drawn by hand, and best read with a drink
          </SvgText>
        </G>

        {/* North. */}
        <G transform={`translate(${rose.x} ${rose.y})`} opacity={showRose ? 1 : 0}>
          <Circle r={46} fill="none" stroke={ink.sepiaSoft} strokeWidth={1.1} />
          <Circle r={40} fill="none" stroke={ink.sepiaSoft} strokeWidth={0.6} strokeDasharray="1.6 6.25" />
          <Path d="M0-58l11 58h-22z" fill={ink.tomato} />
          <Path d="M0 58l11-58h-22z" fill={ink.mat} stroke={ink.sepia} strokeWidth={1.2} strokeLinejoin="round" />
          <Path d="M-52 0l52-8v16zM52 0l-52-8v16z" fill={ink.mat} stroke={ink.sepiaSoft} strokeWidth={1} strokeLinejoin="round" />
          <Circle r={4.2} fill={ink.sepia} />
          <SvgText x={0} y={-66} fontFamily={font.dmSerif.regular} fontSize={24} textAnchor="middle" fill={ink.sepia}>
            N
          </SvgText>
        </G>

        {/* A mile, and the small print. */}
        <G transform={`translate(${foot.x} ${foot.y})`}>
          <Path d={`M0 0h${mile}M0-7v14M${mile / 2}-4v8M${mile}-7v14`} stroke={ink.sepia} strokeWidth={1.6} />
          <Rect x={0} y={-3.2} width={mile / 2} height={3.2} fill={ink.sepia} />
          <SvgText x={mile + 10} y={5} fontFamily={font.sofia.semibold} fontSize={14} letterSpacing={1.6} fill={ink.sepia}>
            ONE MILE, AS THE PIGEON WALKS
          </SvgText>
          <SvgText x={0} y={30} fontFamily={font.cormorant.semiboldItalic} fontSize={16.5} fill={ink.sepiaSoft}>
            The river is where it should be. The rest is a good guess. Not for finding your way home.
          </SvgText>
        </G>

        {/* Where a glass stood, and a game nobody won. */}
        <G transform={`translate(${stain.x} ${stain.y}) rotate(-12)`}>
          <Circle r={62} fill="none" stroke={ink.wine} strokeOpacity={0.16} strokeWidth={7} />
          <Path d="M-58-22a62 62 0 0 1 96-34" fill="none" stroke={ink.wine} strokeOpacity={0.2} strokeWidth={3.4} strokeLinecap="round" />
          <Path d="M40 48a62 62 0 0 1-70 12" fill="none" stroke={ink.wine} strokeOpacity={0.13} strokeWidth={10} strokeLinecap="round" />
          <Circle cx={78} cy={-30} r={5} fill={ink.wine} fillOpacity={0.14} />
        </G>
        <G transform={`translate(${stain.x - 235} ${stain.y + 68}) rotate(4)`} stroke={ink.biro} strokeWidth={1.7} strokeLinecap="round" fill="none" strokeOpacity={0.82}>
          <Path d="M22-2c1 22-1 46 1 68M46-4c-1 24 2 46 0 70M-2 21c24 1 48-2 72 1M-3 45c26-2 48 1 74 0" />
          <Path d="M4 4l12 12m0-12l-12 12M52 28l11 12m1-12l-12 13M28 52l12 11m0-12l-12 12" />
          <Circle cx={34} cy={10} r={6.5} />
          <Circle cx={10} cy={33} r={6.5} />
          <Circle cx={57} cy={57} r={6.5} />
          <Circle cx={34} cy={33} r={6.5} />
        </G>
      </G>

      {/* Lettering, in screen points. */}
      {parkNames.map((park) => (
        <G key={park.name}>
          <SvgText
            x={park.x} y={park.y + park.size * 0.3} fontFamily={font.cormorant.semiboldItalic} fontSize={park.size} textAnchor="middle"
            stroke={ink.park} strokeWidth={3} strokeLinejoin="round" fill={ink.park}>
            {park.name}
          </SvgText>
          <SvgText x={park.x} y={park.y + park.size * 0.3} fontFamily={font.cormorant.semiboldItalic} fontSize={park.size} textAnchor="middle" fill={ink.bottle}>
            {park.name}
          </SvgText>
        </G>
      ))}
      {riverLetters.map(({ letter, x, y, angle, key }) => (
        <SvgText
          key={key} x={x} y={y + 4} fontFamily={font.cormorant.boldItalic} fontSize={13} textAnchor="middle" fill={ink.waterDeep}
          transform={`rotate(${angle} ${x} ${y})`}>
          {letter}
        </SvgText>
      ))}
      {names.map((name) => (
        <G key={name.text}>
          <SvgText
            x={name.x} y={name.y + name.size * 0.36} fontFamily={name.tier === 1 ? font.sofia.bold : font.sofia.semibold} fontSize={name.size}
            letterSpacing={name.size * 0.12} textAnchor="middle" stroke={ink.mat} strokeWidth={3.2} strokeLinejoin="round" strokeOpacity={0.9} fill={ink.mat}>
            {name.text}
          </SvgText>
          <SvgText
            x={name.x} y={name.y + name.size * 0.36} fontFamily={name.tier === 1 ? font.sofia.bold : font.sofia.semibold} fontSize={name.size}
            letterSpacing={name.size * 0.12} textAnchor="middle" fill={name.tier === 3 ? ink.sepiaSoft : ink.sepia}>
            {name.text}
          </SvgText>
        </G>
      ))}
      <Line x1={0} y1={0} x2={0} y2={0} stroke="none" />
    </Svg>
  );
}

export const Placemat = memo(PlacematArt);
