import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';

import { useArtId } from '../launcher/art/Words';
import { colors } from '../tokens';
import type { ErrandLook } from './errandLook';

/** What a list of errands is written on. It is as tall as what is on it. */
export function ErrandPaper({ look, children }: { look: ErrandLook; children: ReactNode }) {
  switch (look.cut) {
    case 'pad':
      return (
        <View style={[styles.pad, { backgroundColor: look.stock }]}>
          <View style={[styles.gum, { backgroundColor: look.band }]}><View style={styles.gumShade} /></View>
          <View style={styles.margin} />
          {children}
        </View>
      );
    case 'board':
      return (
        <View style={[styles.board, { backgroundColor: look.stock }]}>
          <Pegs />
          {children}
        </View>
      );
    case 'parcel':
      return (
        <View style={styles.parcel}>
          <Kraft />
          <Label stock={look.stock} line={look.band}>{children}</Label>
        </View>
      );
    case 'tag':
      return <Tag stock={look.stock}>{children}</Tag>;
    case 'sheet':
      return <View style={[styles.sheet, { backgroundColor: look.stock }]}>{children}</View>;
    case 'strip':
      return (
        <View style={[styles.strip, { backgroundColor: look.stock }]}>
          <View style={[styles.band, { backgroundColor: look.band }]} />
          {children}
        </View>
      );
  }
}

function Pegs() {
  const id = useArtId('pegs');
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={id} patternUnits="userSpaceOnUse" width={17} height={17}>
            <Circle cx={8.5} cy={8.6} r={2.4} fill="#E6C48F" />
            <Circle cx={8.5} cy={8} r={1.8} fill="#4B321A" />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** Brown paper, with string round it. */
function Kraft() {
  const paper = useArtId('kraft');
  const lines = useArtId('laid');
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={paper} x1="0" y1="0" x2="0.35" y2="1">
            <Stop offset="0" stopColor="#CFA36B" />
            <Stop offset="0.55" stopColor="#C1925A" />
            <Stop offset="1" stopColor="#B98951" />
          </LinearGradient>
          <Pattern id={lines} patternUnits="userSpaceOnUse" width={7} height={7}>
            <Path d="M0 3.5H7" stroke="#8A6234" strokeWidth={0.6} opacity={0.2} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${paper})`} />
        <Rect width="100%" height="100%" fill={`url(#${lines})`} />
      </Svg>
      <View style={styles.string} />
    </View>
  );
}

/** The size of what is laid on it, so that its edge can be drawn round. */
function useSize() {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const onLayout = ({ nativeEvent: { layout } }: { nativeEvent: { layout: { width: number; height: number } } }) =>
    setSize((was) =>
      was && Math.abs(was.width - layout.width) < 0.5 && Math.abs(was.height - layout.height) < 0.5
        ? was
        : { width: layout.width, height: layout.height },
    );
  return [size, onLayout] as const;
}

/** A luggage label tied on: two corners off, a line round it and a hole for the string. */
function Label({ stock, line, children }: { stock: string; line?: string; children: ReactNode }) {
  const [size, onLayout] = useSize();
  const { width: w, height: h } = size ?? { width: 0, height: 0 };
  return (
    <View onLayout={onLayout} style={[styles.label, !size && { backgroundColor: stock }]}>
      {size ? (
        <Svg pointerEvents="none" width={w + 8} height={h + 10} style={styles.edge}>
          <Path d={`M16 0H${w}V${h}H16L0 ${h - 16}V16Z`} fill="#3C2407" opacity={0.2} transform="translate(1.5 3.5)" />
          <Path d={`M16 0H${w}V${h}H16L0 ${h - 16}V16Z`} fill={stock} />
          <Path d={`M18 4H${w - 4}V${h - 4}H18L4 ${h - 18}V18Z`} fill="none" stroke={line} strokeWidth={1.3} />
          <Circle cx={15} cy={h / 2} r={5.4} fill="#C98F4E" />
          <Circle cx={15} cy={h / 2} r={2.6} fill="#7A5227" />
        </Svg>
      ) : null}
      {children}
    </View>
  );
}

/** A manila tag: the top corners off and a hole to hang it by. */
function Tag({ stock, children }: { stock: string; children: ReactNode }) {
  const [size, onLayout] = useSize();
  const { width: w, height: h } = size ?? { width: 0, height: 0 };
  const edge = `M24 0H${w - 24}L${w} 24V${h - 4}Q${w} ${h} ${w - 4} ${h}H4Q0 ${h} 0 ${h - 4}V24Z`;
  return (
    <View onLayout={onLayout} style={[styles.tag, !size && { backgroundColor: stock }]}>
      {size ? (
        <Svg pointerEvents="none" width={w + 8} height={h + 14} style={styles.edge}>
          <Path d={edge} fill="#3C2D0F" opacity={0.08} transform="translate(3 9)" />
          <Path d={edge} fill="#3C2D0F" opacity={0.14} transform="translate(1.5 4)" />
          <Path d={edge} fill={stock} />
          <Circle cx={w / 2} cy={14} r={7} fill="#B97C3C" />
          <Circle cx={w / 2} cy={14} r={3.4} fill={colors.paper} />
        </Svg>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { borderRadius: 5, overflow: 'hidden' },
  pad: {
    paddingTop: 9,
    paddingBottom: 4,
    borderRadius: 3,
    boxShadow: '0px 0px 0px 0.5px rgba(80,60,20,0.12), 2px 3px 0px -1px #F1ECDD, 2px 4px 0px -1px #D9D1BC, 3px 9px 15px rgba(60,45,15,0.2)',
  },
  gum: { position: 'absolute', left: 0, right: 0, top: 0, height: 9, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  gumShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(60,10,0,0.12)' },
  margin: { position: 'absolute', left: 50, top: 9, bottom: 0, width: 1, backgroundColor: '#E7A59A' },
  board: { padding: 10, borderRadius: 5, boxShadow: 'inset 0px 0px 0px 1px rgba(90,60,20,0.35), 3px 9px 15px rgba(60,45,15,0.24)' },
  parcel: { paddingVertical: 13, paddingLeft: 13, paddingRight: 13, borderRadius: 5, boxShadow: '3px 9px 15px rgba(60,45,15,0.24)' },
  string: { position: 'absolute', top: 0, bottom: 0, right: 34, width: 5, backgroundColor: '#EFE3C4', boxShadow: '1px 0px 2px rgba(60,35,5,0.5)' },
  label: { paddingLeft: 26, paddingRight: 14, paddingTop: 6, paddingBottom: 8 },
  edge: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  tag: { paddingTop: 22, paddingHorizontal: 16, paddingBottom: 6 },
  sheet: { paddingTop: 6, paddingHorizontal: 16, paddingBottom: 6, borderRadius: 4, boxShadow: '0px 0px 0px 0.5px rgba(80,60,20,0.12), 3px 7px 13px rgba(50,40,20,0.2)' },
  strip: { paddingTop: 14, paddingHorizontal: 16, paddingBottom: 6, borderRadius: 5, overflow: 'hidden', boxShadow: '3px 8px 14px rgba(50,40,20,0.24)' },
  band: { position: 'absolute', left: 0, right: 0, top: 0, height: 8 },
});
