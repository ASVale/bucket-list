/** Mounts that are printed: a poster, a programme, a chart, a bookplate, a napkin, a survey sheet, a log book. */
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { ink as MAT } from '@/forms/table-map/palette';
import { paper as LOG } from '@/forms/fell-skyline/palette';
import { C as CLUB } from '@/forms/scarf-rail/palette';
import { DRY, FLOOR, WET } from '@/forms/water-map/palette';
import { POSTER } from '@/forms/world-map/palette';
import { font } from '@/theme/fonts';

import { clothOf } from '../../launcher/art/Book';
import { Contours, hash, MapBorder } from '../../launcher/art/Ground';
import { scarfOf } from '../../launcher/art/Scarf';
import { Shade } from '../../launcher/art/Shade';
import { Words } from '../../launcher/art/Words';
import { Name, Photo, type MountProps } from './shared';

/** The scratch map: a print pinned to a corner of the poster, over its gold lines. */
export function PinnedPrint({ item, art, width, height, small }: MountProps) {
  const side = width * 0.64;
  const border = side * 0.055;
  const left = (width - side) / 2;
  const top = height * 0.105;
  const pin = width * 0.032;
  const foot = top + side + border;
  return (
    <View style={{ width, height }}>
      <Shade width={width} height={height} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Rect width={width} height={height} fill={POSTER.navy} />
        <G fill="none" stroke={POSTER.gold} strokeOpacity={0.3} strokeWidth={0.8}>
          {[-0.5, -0.28, -0.09, 0.09, 0.28, 0.5].map((at) => (
            <Path key={at} d={`M${width / 2 + at * width * 0.7} 0Q${width / 2 + at * width * 1.5} ${height / 2} ${width / 2 + at * width * 0.7} ${height}`} />
          ))}
          {[0.18, 0.38, 0.58, 0.78].map((at) => <Path key={at} d={`M0 ${height * at}H${width}`} />)}
        </G>
        <Rect x={4} y={4} width={width - 8} height={height - 8} fill="none" stroke={POSTER.gold} strokeWidth={small ? 1.2 : 2} />
        <Rect x={small ? 7 : 9} y={small ? 7 : 9} width={width - (small ? 14 : 18)} height={height - (small ? 14 : 18)} fill="none" stroke={POSTER.gold} strokeWidth={0.6} />
        <Rect x={5.5} y={foot + 3} width={width - 11} height={height - foot - 8.5} fill={POSTER.navy} />
      </Svg>
      <Photo art={art} size={side} left={left} top={top} border={border} turn={-3} />
      <Svg width={pin * 4} height={pin * 4} style={{ position: 'absolute', left: width / 2 - pin * 2, top: top - border - pin * 1.1 }} viewBox="-2 -2 4 4">
        <Ellipse cx={0.5} cy={0.8} rx={1} ry={0.75} fill="#0A0F1E" opacity={0.35} />
        <Circle r={1} fill={POSTER.pink} />
        <Circle cx={-0.32} cy={-0.36} r={0.3} fill="#FFFFFF" opacity={0.85} />
      </Svg>
      <Name text={item.title} face={font.jost.bold} colour={POSTER.goldPale} box={{ left: 11, top: foot + 3, width: width - 22, height: height - foot - 11 }} ratio={0.68} min={9.5} max={small ? 17 : 32} caps />
    </View>
  );
}

/** The scarf rail: the front of the programme, in the club's two colours. */
export function Programme({ item, art, width, height, small }: MountProps) {
  const look = scarfOf(item, hash(item.id));
  const pad = width * 0.07;
  const side = width - pad * 2;
  const head = height * 0.2;
  const top = head + pad * 0.7;
  const foot = top + side;
  const ground = item.subtitle ?? item.group;
  return (
    <View style={{ width, height }}>
      <Shade width={width} height={height} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Rect width={width} height={height} fill={CLUB.paper} />
        <Rect width={width} height={head} fill={look.a} />
        <Rect y={head} width={width} height={Math.max(2, height * 0.014)} fill={look.b} />
        <Rect y={height - height * 0.03} width={width} height={height * 0.03} fill={look.a} />
        {/* Folded once, and two staples in the fold. */}
        <Rect width={width * 0.035} height={height} fill="#1E1408" opacity={0.13} />
        <Path d={`M1.4 ${height * 0.24}V${height * 0.3}M1.4 ${height * 0.72}V${height * 0.78}`} stroke="#8C8F92" strokeWidth={1.5} />
        <Rect x={0.4} y={0.4} width={width - 0.8} height={height - 0.8} fill="none" stroke="#1E1408" strokeOpacity={0.3} strokeWidth={0.8} />
      </Svg>
      <Name text={item.title} face={font.anton.regular} colour={look.ink} box={{ left: pad, top: 0, width: side, height: head }} ratio={0.5} min={10} max={small ? 22 : 46} caps />
      <Photo art={art} size={side} left={pad} top={top} />
      <View style={[styles.line, { left: pad, top: foot, width: side, height: height * 0.97 - foot }]}>
        <Words face={font.barlow.bold} size={small ? 10.5 : 17} colour={CLUB.ink} align="center">{ground ?? 'Official programme'}</Words>
        {small || !ground ? null : <Words face={font.barlow.semibold} size={14} colour={CLUB.inkSoft} align="center">Official programme</Words>}
      </View>
    </View>
  );
}

/**
 * The water map: a plan let into the chart, half of it under the waterline.
 * Above the line it stands on the dry floor of a sea, pitted stone with the
 * cut of a limit across it; below, the water has come up round it, with its
 * ragged line of foam. The plan itself is plaster, as the land is, and throws
 * the land's shadow.
 */
export function ChartInset({ item, art, width, height, small }: MountProps) {
  const pad = width * 0.1;
  const side = width - pad * 2;
  const foot = pad + side;
  const step = side / 8;
  const line = height * 0.44;
  const wave = width / 10;
  const seed = hash(item.id);
  const surface = (y: number) => `M0 ${y}${`q${wave / 2} ${-wave * 0.45} ${wave} 0t${wave} 0`.repeat(5)}V${height}H0Z`;
  // The pits of the stone: one to a square, somewhere in it, in most of the squares.
  const square = width / (small ? 9 : 14);
  const pits: [number, number][] = [];
  for (let row = 0; row * square < line; row++) {
    for (let column = 0; column * square < width; column++) {
      const chance = hash(`${seed}:${row}:${column}`);
      if (chance % 10 < 7) pits.push([(column + 0.15 + ((chance >> 4) % 70) / 100) * square, (row + 0.15 + ((chance >> 12) % 70) / 100) * square]);
    }
  }
  const lift = small ? 1 : 1.6;
  const cut = `M0 ${height * 0.17}L${width * 0.38} ${height * 0.2}L${width} ${height * 0.08}`;
  const [x, y, w, h] = [pad - 6, pad - 6, side + 12, height - pad * 1.7 + 12];
  return (
    <View style={{ width, height }}>
      <Shade width={width} height={height} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Rect width={width} height={height} fill={FLOOR[1][0]} />
        <Path d={`M0 0H${width * 0.38}L${width} ${height * 0.08}V0Z`} fill={FLOOR[2][0]} />
        {pits.map(([cx, cy], at) => (
          <Circle key={at} cx={cx} cy={cy} r={small ? 0.45 : 0.75} fill={DRY.pit} opacity={0.62} />
        ))}
        <Path d={cut} fill="none" stroke={DRY.limitLit} strokeWidth={0.8} transform={`translate(0.7 1)`} />
        <Path d={cut} fill="none" stroke={DRY.limit} strokeWidth={0.7} />
        <Path d={surface(line)} fill={WET.surface} />
        <Path d={surface(line)} fill="none" stroke={WET.foam} strokeOpacity={0.3} strokeWidth={small ? 2.6 : 5} />
        <Path d={surface(line)} fill="none" stroke={WET.foam} strokeWidth={small ? 0.9 : 1.6} />
        <Path d={surface(height * 0.66)} fill={WET.deep} opacity={0.75} />
        <Path d={surface(height * 0.86)} fill={WET.deeper} opacity={0.8} />
        {/* The plan: lit along the top and the left, its shadow thrown down and to the right. */}
        <Rect x={x + lift * 2.2} y={y + lift * 3.2} width={w} height={h} fill={DRY.shadeFar} />
        <Rect x={x + lift} y={y + lift * 1.5} width={w} height={h} fill={DRY.shade} />
        <Rect x={x - lift * 0.7} y={y - lift} width={w} height={h} fill={DRY.lit} />
        <Rect x={x} y={y} width={w} height={h} fill={DRY.land} stroke={DRY.shore} strokeWidth={0.7} />
        <Rect x={pad - 2.5} y={pad - 2.5} width={side + 5} height={side + 5} fill="none" stroke={DRY.ink} strokeWidth={3} />
        <Rect x={pad - 2.5} y={pad - 2.5} width={side + 5} height={side + 5} fill="none" stroke={DRY.land} strokeWidth={1.6} strokeDasharray={`${step} ${step}`} />
      </Svg>
      <Photo art={art} size={side} left={pad} top={pad} />
      <Name text={item.title} face={font.cormorant.boldItalic} colour={DRY.ink} box={{ left: pad, top: foot + 3, width: side, height: height - foot - pad * 0.7 - 1 }} ratio={0.46} min={11} max={small ? 19 : 36} />
    </View>
  );
}

/** The bedside books: a bookplate on the endpaper, which is the colour of the book. */
export function Bookplate({ item, art, width, height, small }: MountProps) {
  const look = clothOf(item);
  const out = width * 0.06;
  const [w, h] = [width - out * 2, height - out * 2];
  const side = w * 0.74;
  const head = h * 0.15;
  const left = (width - side) / 2;
  const top = out + head;
  const curl = w * 0.075;
  const corner = `M0 ${curl}Q0 0 ${curl} 0M${curl * 0.36} ${curl * 1.5}Q${curl * 0.2} ${curl * 0.2} ${curl * 1.5} ${curl * 0.36}M${curl * 0.45} ${curl * 0.45}l${curl * 0.42} ${curl * 0.42}`;
  return (
    <View style={{ width, height }}>
      <Shade width={width} height={height} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Rect width={width} height={height} fill={look.cloth} />
        <G stroke={look.ink} strokeOpacity={0.2} strokeWidth={1}>
          {Array.from({ length: 14 }, (_, i) => <Path key={i} d={`M${(i * width) / 7 - width} ${height}L${(i * width) / 7} 0`} />)}
        </G>
        <Rect x={out + 1} y={out + 2} width={w} height={h} fill="#000000" opacity={0.3} />
        <Rect x={out} y={out} width={w} height={h} fill="#F6EEDA" />
        <Rect x={out + 3.5} y={out + 3.5} width={w - 7} height={h - 7} fill="none" stroke="#3A2A1C" strokeWidth={small ? 1 : 1.8} />
        <Rect x={out + (small ? 6 : 8)} y={out + (small ? 6 : 8)} width={w - (small ? 12 : 16)} height={h - (small ? 12 : 16)} fill="none" stroke="#3A2A1C" strokeWidth={0.6} />
        <Rect x={left - 3} y={top - 3} width={side + 6} height={side + 6} fill="none" stroke="#3A2A1C" strokeWidth={0.9} />
        {small ? null : (
          <G fill="none" stroke="#3A2A1C" strokeWidth={1.1} strokeLinecap="round">
            {[1, -1].map((x) => (
              <Path key={x} d={corner} transform={`translate(${x > 0 ? out + 12 : width - out - 12} ${out + 12}) scale(${x} 1)`} />
            ))}
          </G>
        )}
      </Svg>
      <View style={[styles.line, { left: out, top: out + (small ? 5 : 8), width: w, height: head - (small ? 7 : 11) }]}>
        <Words face={font.baskerville.italic} size={Math.max(6.5, head * 0.42)} colour="#3A2A1C" align="center">Ex libris</Words>
      </View>
      <Photo art={art} size={side} left={left} top={top} />
      <Name text={item.title} face={font.fell.smallCaps} colour="#2A2017" box={{ left: out + 9, top: top + side + 4, width: w - 18, height: out + h - top - side - (small ? 11 : 16) }} ratio={0.54} min={7} max={small ? 16 : 28} />
    </View>
  );
}

/** The map of tables: framed in biro on a paper napkin, with where a glass stood. */
export function Napkin({ item, art, width, height, small }: MountProps) {
  const side = width * 0.66;
  const left = (width - side) / 2;
  const top = height * 0.075;
  const foot = top + side;
  const [a, b] = [left - 4, top - 4];
  const [c, d] = [left + side + 4, foot + 4];
  const over = width * 0.028;
  const pen = small ? 1.3 : 2.2;
  return (
    <View style={{ width, height }}>
      <Shade width={width} height={height} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Rect width={width} height={height} rx={2} fill="#FBF8F0" />
        {/* Pressed edges, and folded in four. */}
        <Rect x={4} y={4} width={width - 8} height={height - 8} fill="none" stroke="#D8D0BE" strokeWidth={2.4} strokeDasharray="0.1 4.4" strokeLinecap="round" />
        <Rect x={8} y={8} width={width - 16} height={height - 16} fill="none" stroke="#D8D0BE" strokeWidth={1.6} strokeDasharray="0.1 4.4" strokeLinecap="round" />
        <Path d={`M${width / 2} 0V${height}M0 ${height / 2}H${width}`} stroke="#C9BFA9" strokeOpacity={0.6} strokeWidth={1} />
        <Path d={`M${width / 2 + 1.2} 0V${height}M0 ${height / 2 + 1.2}H${width}`} stroke="#FFFFFF" strokeWidth={1} />
        <Circle cx={width * 0.89} cy={height * 0.84} r={width * 0.15} fill="none" stroke={MAT.wine} strokeOpacity={0.24} strokeWidth={width * 0.013} />
        <Circle cx={width * 0.888} cy={height * 0.842} r={width * 0.144} fill="none" stroke={MAT.wine} strokeOpacity={0.3} strokeWidth={0.8} strokeDasharray={`${width * 0.3} ${width * 0.12}`} />
        <G fill="none" stroke={MAT.biro} strokeWidth={pen} strokeLinecap="round">
          <Path d={`M${a - over} ${b + 1}Q${width * 0.4} ${b - over * 0.7} ${c + over * 0.7} ${b + 0.5}M${c - 0.5} ${b - over}Q${c + over * 0.5} ${height * 0.4} ${c} ${d + over * 0.8}M${c + over} ${d - 1}Q${width * 0.55} ${d + over * 0.55} ${a - over * 0.6} ${d}M${a + 1} ${d + over}Q${a - over * 0.55} ${height * 0.42} ${a} ${b - over * 0.7}`} />
          <Path d={`M${a + 3} ${b - over * 0.6}Q${width * 0.55} ${b - over * 0.2} ${c - 2} ${b - over * 0.8}M${a - over * 0.7} ${b + 5}Q${a - over * 0.3} ${height * 0.35} ${a - over * 0.8} ${d - 6}`} strokeWidth={pen * 0.7} strokeOpacity={0.75} />
        </G>
      </Svg>
      <Photo art={art} size={side} left={left} top={top} />
      <Name text={item.title} face={font.reenie.regular} colour={MAT.biro} box={{ left: width * 0.09, top: d + 2, width: width * 0.82, height: height - d - 9 }} ratio={0.38} min={13} max={small ? 22 : 46} />
    </View>
  );
}

/** The contour map: a plan let into the survey sheet, the hills going by behind it. */
export function SheetInset({ item, art, width, height, small }: MountProps) {
  const seed = hash(item.id);
  const inset = small ? 3 : 6;
  const side = width * 0.7;
  const left = (width - side) / 2;
  const top = height * 0.095;
  const foot = top + side;
  const across = Math.max(width, height) * 1.6;
  return (
    <View style={{ width, height }}>
      <Shade width={width} height={height} />
      <View style={[styles.sheet, { width, height }]}>
        <View style={{ position: 'absolute', left: (width - across) / 2, top: (height - across) / 2 }}>
          <Contours size={across} washed turn={seed % 360} line={small ? 0.7 : 1.1} />
        </View>
      </View>
      <MapBorder width={width} height={height} inset={inset} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Rect x={left - 5} y={top - 5} width={side + 10} height={height - top - inset - (small ? 4 : 9)} fill="#F7F0DE" stroke="#3A2E1D" strokeWidth={small ? 1 : 1.6} />
        <Rect x={left - 1.5} y={top - 1.5} width={side + 3} height={side + 3} fill="none" stroke="#3A2E1D" strokeWidth={0.8} />
      </Svg>
      <Photo art={art} size={side} left={left} top={top} />
      <Name text={item.title} face={font.fell.smallCaps} colour="#3A2E1D" box={{ left: left - 2, top: foot + 2, width: side + 4, height: height - foot - inset - (small ? 12 : 18) }} ratio={0.52} min={9.5} max={small ? 16 : 30} />
    </View>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'June', 'July', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
const penned = (day: string) => {
  const [year, month, date] = day.slice(0, 10).split('-').map(Number);
  return `${date} ${MONTHS[month - 1]} ${year}`;
};

/** The fell skyline: a page of the summit book, the photo taped in over the lines. */
export function LogPage({ item, art, width, height, small }: MountProps) {
  const margin = width * 0.14;
  const side = width * 0.7;
  const left = margin + (width - margin - side) / 2;
  const top = height * 0.07;
  const foot = top + side;
  const gap = height * 0.062;
  const metres = item.facts?.heightM;
  const said = [typeof metres === 'number' ? `${metres} m` : null, item.doneAt ? penned(item.doneAt) : null].filter(Boolean).join(', ');
  const under = said ? (small ? 13 : 28) : 0;
  const strip = side * 0.26;
  return (
    <View style={{ width, height }}>
      <Shade width={width} height={height} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Rect width={width} height={height} rx={2} fill={LOG.clothDeep} />
        <Rect x={2} y={2} width={width - 4} height={height - 4} rx={1.5} fill={LOG.sheetDeep} />
        <Rect x={2} y={2} width={width - 6} height={height - 6} rx={1.5} fill={LOG.sheet} />
        <Path d={Array.from({ length: 14 }, (_, i) => `M2 ${(i + 1.4) * gap}H${width - 4}`).join('')} stroke="#9DB3B8" strokeOpacity={0.6} strokeWidth={0.7} />
        <Path d={`M${margin} 2V${height - 4}`} stroke={LOG.red} strokeOpacity={0.55} strokeWidth={0.9} />
        {[0.16, 0.5, 0.84].map((at) => <Circle key={at} cx={margin * 0.48} cy={height * at} r={Math.max(1.8, width * 0.016)} fill={LOG.clothDeep} />)}
      </Svg>
      <Photo art={art} size={side} left={left} top={top} turn={1.2} border={side * 0.035} />
      {[[left - strip * 0.42, top - strip * 0.16, -38], [left + side - strip * 0.58, top - strip * 0.14, 41]].map(([x, y, turn]) => (
        <View key={turn} style={[styles.tape, { left: x, top: y, width: strip, height: strip * 0.34, transform: [{ rotate: `${turn}deg` }] }]} />
      ))}
      <Name text={item.title} face={font.dmSerif.regular} colour={LOG.ink} box={{ left: margin + 3, top: foot + side * 0.045, width: width - margin - 10, height: height - foot - side * 0.045 - under - 6 }} ratio={0.5} min={10} max={small ? 18 : 32} />
      {said ? (
        <View style={[styles.line, { left: margin, bottom: small ? 4 : 7, width: width - margin - 4, height: under }]}>
          <Words face={font.caveat.semibold} size={small ? 11.5 : 21} colour="#1F3C78" align="center">{said}</Words>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { position: 'absolute', justifyContent: 'center' },
  sheet: { position: 'absolute', overflow: 'hidden', backgroundColor: '#EFE6CC' },
  tape: { position: 'absolute', backgroundColor: 'rgba(238,226,178,0.78)', boxShadow: '0px 1px 1.5px rgba(20,14,6,0.25)' },
});
