import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import type { ListViewLink } from '../../contract';
import { useGrown } from '../../engines/useGrown';
import { haptic } from '../../shared/haptics';
import { Lettering } from '../covers/Lettering';
import { C } from '../palette';
import { setType } from '../typeset';
import { Clock, Glasses, Mug } from './Things';
import { Wood } from './Wood';

/** A small brass plate with something engraved on it. */
export function Plate({ text, x, y, width = 128, centred = true }: { text: string; x: number; y: number; width?: number; centred?: boolean }) {
  const grown = useGrown();
  const h = Math.round(22 * grown);
  const set = setType(text.toUpperCase(), 'jostSemi', { width: width * grown - 26, height: 14 * grown, lines: 1, max: 11 * grown, min: 7, track: 0.13 });
  const w = Math.max(60, set.width + 30);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: centred ? x - w / 2 : x, top: y, width: w, height: h }}>
      <Svg width={w} height={h + 1} style={styles.all}>
        <Path d={`M3 1.5H${w - 3}L${w} 4.5V${h - 3}L${w - 3} ${h}H3L0 ${h - 3}V4.5Z`} fill="#0D0703" opacity={0.5} />
        <Path d={`M3 0H${w - 3}L${w} 3V${h - 4}L${w - 3} ${h - 1}H3L0 ${h - 4}V3Z`} fill={C.brass} />
        <Path d={`M3 0H${w - 3}L${w} 3V6L0 9V3Z`} fill={C.brassLight} opacity={0.75} />
        <Path d={`M4 2H${w - 4}L${w - 2} 4V${h - 5}L${w - 4} ${h - 3}H4L2 ${h - 5}V4Z`} fill="none" stroke={C.brassDark} strokeWidth={0.6} />
        {[7, w - 7].map((cx) => <Path key={cx} d={`M${cx - 2.2} ${h / 2 - 0.5}a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0M${cx - 1.5} ${h / 2 + 0.3}l3 -1.6`} fill={C.brassLight} stroke={C.brassDark} strokeWidth={0.8} />)}
      </Svg>
      <Lettering set={set} face="jostSemi" colour="#33200A" x={13} y={(h - 1 - set.height) / 2} width={w - 26} align="center" />
    </View>
  );
}

const WORDS: Partial<Record<ListViewLink['id'], string>> = { map: 'Map', timeline: 'Timeline', stats: 'Stats', settings: 'Settings' };

/** A row of small drawers. Where the list has other views, there is one in each. */
export const Drawers = memo(function Drawers({ width, height, views, seed }: { width: number; height: number; views: readonly ListViewLink[]; seed: number }) {
  const shown = views.filter(({ id }) => id !== 'list');
  const many = Math.max(1, shown.length);
  const each = (width - 5 * (many - 1)) / many;
  return (
    <View style={{ width, height, flexDirection: 'row', gap: 5, backgroundColor: C.oakDeep }}>
      {Array.from({ length: many }, (_, at) => {
        const view = shown[at];
        const front = (
          <>
            <Wood width={each} height={height} seed={seed + at * 13} knot={at === 1} dark={0.18} />
            <Svg width={each} height={height} style={styles.all}>
              <Path d={`M5 5H${each - 5}V${height - 5}H5Z`} fill="none" stroke="#1A0C04" strokeOpacity={0.5} strokeWidth={1.2} />
              <Path d={`M5.5 ${height - 4}H${each - 4}V6`} fill="none" stroke="#FFE3B0" strokeOpacity={0.32} strokeWidth={0.9} />
              {view ? null : (
                <>
                  <Ellipse cx={each / 2 + 2} cy={height / 2 + 4} rx={9} ry={8} fill="#0D0703" opacity={0.5} />
                  <Circle cx={each / 2} cy={height / 2} r={8} fill={C.brass} /><Circle cx={each / 2} cy={height / 2} r={5} fill={C.brassLight} /><Circle cx={each / 2 + 0.7} cy={height / 2 + 0.7} r={4.2} fill={C.brass} />
                </>
              )}
            </Svg>
            {view ? <CardHolder text={WORDS[view.id] ?? view.label} width={each} height={height} /> : null}
          </>
        );
        if (!view) return <View key={at} style={{ width: each, height }}>{front}</View>;
        return (
          <Pressable
            key={view.id}
            accessibilityRole="button"
            accessibilityLabel={view.label}
            onPress={() => {
              haptic.tap();
              view.onPress();
            }}
            style={({ pressed }) => ({ width: each, height, transform: [{ translateY: pressed ? 2 : 0 }], opacity: pressed ? 0.85 : 1 })}>
            {front}
          </Pressable>
        );
      })}
    </View>
  );
});

/** The brass frame on a drawer that a card slides into, with a lip under it to pull by. */
function CardHolder({ text, width, height }: { text: string; width: number; height: number }) {
  const grown = useGrown();
  // For bigger words it takes up more of the drawer, and the card less of a margin.
  const [w, margin] = grown > 1 ? [Math.min(92 * grown, width - 8), 8] : [Math.min(92, width - 16), 12];
  const a = Math.round(21 * grown);
  const [x, y] = [(width - w) / 2, height / 2 - 14 * grown];
  const set = setType(text, 'fellCaps', { width: w - margin, height: 18 * grown, lines: 1, max: 15 * grown, min: 9, track: 0.02 });
  return (
    <>
      <Svg width={width} height={height} style={styles.all}>
        <Path d={`M${x} ${y + 1}H${x + w}V${y + a + 2}H${x}Z`} fill="#0D0703" opacity={0.5} transform="translate(1.5 2)" />
        <Path d={`M${x} ${y}H${x + w}V${y + a}H${x + w * 0.64}Q${x + w / 2} ${y + a + 13} ${x + w * 0.36} ${y + a}H${x}Z`} fill={C.brass} />
        <Path d={`M${x} ${y}H${x + w}V${y + 1.2}H${x}Z`} fill={C.brassLight} />
        <Path d={`M${x + w * 0.4} ${y + a + 2}Q${x + w / 2} ${y + a + 10} ${x + w * 0.6} ${y + a + 2}`} fill="none" stroke={C.brassLight} strokeWidth={1.1} />
        <Rect x={x + 3} y={y + 2.5} width={w - 6} height={a - 5} fill="#F1E6CC" />
        <Path d={`M${x + 3} ${y + 2.5}H${x + w - 3}V${y + 4.5}H${x + 3}Z`} fill="#3A2814" opacity={0.3} />
      </Svg>
      <Lettering set={set} face="fellCaps" colour={C.print} x={x + margin / 2} y={y + (a + 1) / 2 - set.height / 2} width={w - margin} align="center" />
    </>
  );
}

/** The bedside table: a top, an open hole with a night's things in it, and drawers. */
export const Table = memo(function Table({ width, height, plate, views, bottom }: {
  width: number;
  height: number;
  plate: string;
  views: readonly ListViewLink[];
  bottom: number;
}) {
  const hole = 88;
  const inner = width - 40;
  const grown = useGrown();
  /** Between the hole and the drawers, where the plate goes. */
  const strip = Math.round(28 * grown);
  const drawers = Math.max(Math.round(46 * grown), Math.min(Math.round(58 * grown), height - 14 - hole - strip - bottom));
  return (
    <View style={{ width, height }}>
      <View style={{ position: 'absolute', left: 8, top: 10, width: width - 16, height: height - 10, backgroundColor: C.oakDark, overflow: 'hidden' }}>
        <Wood width={width - 16} height={height - 10} seed={91} dark={0.36} edge={false} />
        <View style={{ position: 'absolute', left: 12, top: 8, width: inner, height: hole, backgroundColor: '#150D07', overflow: 'hidden' }}>
          <Svg width={inner} height={hole} style={styles.all}>
            <Path d={`M0 0H${inner}L${inner - 12} 9H12Z`} fill="#070402" />
            <Path d={`M0 0L12 9V${hole - 9}L0 ${hole}Z`} fill="#2B1A0D" /><Path d={`M${inner} 0L${inner - 12} 9V${hole - 9}L${inner} ${hole}Z`} fill="#3A2412" />
            <Path d={`M0 ${hole}L12 ${hole - 9}H${inner - 12}L${inner} ${hole}Z`} fill="#5F3D20" />
            <Path d={`M12 ${hole - 9}H${inner - 12}`} stroke="#8B5E34" strokeOpacity={0.6} strokeWidth={0.8} />
          </Svg>
          <View style={{ position: 'absolute', left: 20, bottom: 3 }}><Mug size={48} /></View>
          <View style={{ position: 'absolute', left: inner / 2 - 40, bottom: 2 }}><Glasses /></View>
          <View style={{ position: 'absolute', right: 20, bottom: 3 }}><Clock size={62} /></View>
          {/* The table top is over it, and keeps the lamp off. */}
          <Svg width={inner} height={26} style={styles.all}><Path d={`M0 0H${inner}V9Q${inner / 2} 25 0 14Z`} fill="#050302" opacity={0.6} /></Svg>
        </View>
        <View style={{ position: 'absolute', left: 12, top: hole + 4 + strip }}><Drawers width={inner} height={drawers} views={views} seed={37} /></View>
        <Plate text={plate} x={(width - 16) / 2} y={hole + 9} width={170} />
      </View>
      <Svg width={width} height={26} style={styles.all}><Path d={`M8 14H${width - 8}V20Q${width / 2} 24 8 22Z`} fill="#0D0703" opacity={0.55} /></Svg>
      <View style={{ position: 'absolute', left: 0, top: 0, borderRadius: 3, overflow: 'hidden' }}><Wood width={width} height={15} seed={5} /></View>
    </View>
  );
});

const styles = StyleSheet.create({ all: { position: 'absolute', left: 0, top: 0 } });
