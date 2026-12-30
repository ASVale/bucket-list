import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { frameSheets, HOB_CORNER, IRON, ironSheet, ringSheet, type RingAt } from './draw/room';
import { Laid } from './Laid';
import { C } from './palette';

/** The black enamel of the hob, `h` deep. One piece is painted and every line of the hob shows a part of it. */
const Plate = memo(function Plate({ w, h, from }: { w: number; h: number; from: number }) {
  const sheet = ironSheet(w);
  const tops: number[] = [];
  for (let y = -(from % IRON); y < h; y += IRON) tops.push(y);
  return <View style={[StyleSheet.absoluteFill, styles.shut]}>{tops.map((y) => <Laid key={y} sheet={sheet} y={y} />)}</View>;
});

/** One more line of the hob, with the join above it. `top` is where it starts, on a page that has the big ring somewhere else. */
export const IronRow = memo(function IronRow({ w, h, rings, from = 0, top }: { w: number; h: number; rings?: RingAt[]; from?: number; top?: boolean }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }}>
      <Plate w={w} h={h} from={from} />
      {top ? <Frame w={w} h={h} fades={false} /> : (
        <>
          <View style={styles.join} />
          <View style={styles.light} />
        </>
      )}
      {rings?.map((ring) => <Ring key={ring.x} {...ring} big={false} />)}
    </View>
  );
});

/** The top of the hob, with the big ring. What follows below it carries on its sides. */
export const HobTop = memo(function HobTop({ w, h, x, y, r }: { w: number; h: number } & RingAt) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }}>
      <View style={[StyleSheet.absoluteFill, styles.corners, styles.shadow]} />
      <View style={[StyleSheet.absoluteFill, styles.corners, styles.shut]}>
        <Plate w={w} h={h} from={0} />
        <View style={styles.gloss}>
          <Svg width={w} height={h} style={{ marginLeft: -5 }}>
            <Defs>
              <LinearGradient id="the-hob-gloss" gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={w * 0.4} y2={h}>
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.14} />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.03} />
              </LinearGradient>
            </Defs>
            <Path d={`M${w * 0.1} 0H${w * 0.4}L${w * 0.12} ${h}H${-w * 0.1}Z`} fill="url(#the-hob-gloss)" />
            <Path d={`M${w * 0.45} 0H${w * 0.5}L${w * 0.22} ${h}H${w * 0.17}Z`} fill="#FFFFFF" fillOpacity={0.045} />
          </Svg>
        </View>
        <Ring x={x} y={y} r={r} big />
      </View>
      <Frame w={w} h={h} fades />
    </View>
  );
});

function Ring({ x, y, r, big }: RingAt & { big: boolean }) {
  const sheet = ringSheet(r, big);
  return <Laid sheet={sheet} x={x - sheet.w / 2} y={y - sheet.h / 2} />;
}

/** The steel it is set in. */
function Frame({ w, h, fades }: { w: number; h: number; fades: boolean }) {
  return frameSheets(w, h, fades).map(({ sheet, x, y }) => <Laid key={sheet.key} sheet={sheet} x={x} y={y} />);
}

const styles = StyleSheet.create({
  shut: { overflow: 'hidden' },
  // A little inside the steel that goes round it.
  corners: { backgroundColor: C.iron, borderTopLeftRadius: HOB_CORNER, borderTopRightRadius: HOB_CORNER },
  shadow: { boxShadow: '1px 3px 8px rgba(26, 13, 2, 0.55)' },
  // Between the trim down one side and the trim down the other.
  gloss: { position: 'absolute', left: 5, right: 5, top: 0, bottom: 0, overflow: 'hidden' },
  join: { position: 'absolute', left: 9.4, right: 9.4, top: 0, height: 1.2, borderRadius: 0.6, backgroundColor: 'rgba(0, 0, 0, 0.9)' },
  light: { position: 'absolute', left: 9.6, right: 9.6, top: 1.33, height: 0.67, backgroundColor: 'rgba(139, 147, 154, 0.25)' },
});
