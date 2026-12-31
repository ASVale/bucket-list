import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { ChromeButton } from '../../shared/ChromeButton';
import { haptic } from '../../shared/haptics';
import type { FormTab, FormTabs } from '../../shared/tabs';
import { Lettering } from '../covers/Lettering';
import type { Metrics } from '../metrics';
import { C } from '../palette';
import { setType } from '../typeset';

/** The name of the list, and the two tabs: ribbons hung over a brass rail. */
export function Heading({ m, title, tabs, onTab, onBack, onAdd, onFlip }: {
  m: Metrics;
  title: string;
  tabs: FormTabs;
  onTab(id: FormTab['id']): void;
  onBack(): void;
  onAdd(): void;
  onFlip(): void;
}) {
  const room = m.width - 164;
  const high = 44 * m.grown;
  const name = useMemo(() => setType(title, 'bodoni', { width: room, height: high, lines: 2, max: (m.wide ? 36 : 28) * m.grown, min: 15, lead: 1.08 }), [title, room, high, m.wide, m.grown]);
  const press = m.top + 2 + (high - 44) / 2;
  const { x, y, width, height } = m.tabs;
  const each = Math.floor((width - 8) / 2);
  return (
    <View pointerEvents="box-none" style={styles.over}>
      <View style={{ position: 'absolute', left: 8, top: press }}><ChromeButton kind="back" onPress={onBack} color={C.cream} /></View>
      <View style={{ position: 'absolute', right: 48, top: press }}><ChromeButton kind="add" onPress={onAdd} color={C.cream} /></View>
      <View style={{ position: 'absolute', right: 8, top: press }}><ChromeButton kind="flip" onPress={onFlip} color={C.cream} /></View>
      <View accessibilityRole="header" accessible accessibilityLabel={title} style={{ position: 'absolute', left: 54, top: m.top + 2, width: room + 8, height: high }}>
        <Lettering set={name} face="bodoni" colour={C.cream} x={4} y={(high - name.height) / 2} width={room} />
      </View>
      <View pointerEvents="none" style={{ position: 'absolute', left: x - 12, top: y - 3 }}>
        <Svg width={width + 26} height={9}>
          <Rect x={3} y={2} width={width + 18} height={4.4} rx={2.2} fill={C.brassDark} />
          <Rect x={3} y={2} width={width + 18} height={2.6} rx={1.3} fill={C.brass} />
          <Rect x={5} y={2.5} width={width + 14} height={0.9} fill={C.brassLight} />
          <Circle cx={4} cy={4.2} r={3.8} fill={C.brass} /><Circle cx={3} cy={3} r={1.2} fill={C.brassLight} />
          <Circle cx={width + 21.5} cy={4.2} r={3.8} fill={C.brass} /><Circle cx={width + 20.5} cy={3} r={1.2} fill={C.brassLight} />
        </Svg>
      </View>
      <View {...tabs.listProps} style={{ position: 'absolute', left: x, top: y - 4, width, flexDirection: 'row', gap: 8 }}>
        {[tabs.todo, tabs.done].map((one) => <Ribbon key={one.id} tab={one} onPress={() => onTab(one.id)} width={each} height={height} grown={m.grown} />)}
      </View>
    </View>
  );
}

function Ribbon({ tab, width: w, height, grown, onPress }: { tab: FormTab; width: number; height: number; grown: number; onPress(): void }) {
  const h = tab.selected ? height : height - 10;
  const [face, dark] = tab.selected ? [C.ribbon, C.ribbonDark] : [C.ribbonOff, C.ribbonOffDark];
  const label = useMemo(() => setType(tab.label, 'jostSemi', { width: w - 18, height: h - 28 * grown, lines: 2, max: 16 * grown, min: 11, track: 0.02, lead: 1.04 }), [tab.label, w, h, grown]);
  return (
    <Pressable
      {...tab.props}
      onPress={() => {
        haptic.tap();
        if (!tab.selected) onPress();
      }}
      style={({ pressed }) => ({ width: w, height, opacity: pressed ? 0.8 : 1 })}>
      <Svg width={w} height={height + 4} style={styles.all}>
        <Path d={`M3 6H${w}V${h - 1}L${w - w * 0.22} ${h - 7}L${w / 2 + 2} ${h + 3}L${w * 0.24} ${h - 7}L3 ${h + 2}Z`} fill="#060C10" opacity={0.35} />
        {/* Over the rail and down: the light runs along the fold. */}
        <Path d={`M0 3C0 1 1 0 3 0H${w - 3}C${w - 1} 0 ${w} 1 ${w} 3V${h}L${w / 2} ${h - 8}L0 ${h}Z`} fill={face} />
        <Path d={`M0 9V3C0 1 1 0 3 0H${w - 3}C${w - 1} 0 ${w} 1 ${w} 3V9Z`} fill={dark} opacity={0.75} />
        <Path d={`M1 3.4H${w - 1}`} stroke="#FFF0CC" strokeOpacity={0.5} strokeWidth={1.4} />
        <Path d={`M4 10V${h - 5}M${w - 4} 10V${h - 5}`} stroke="#FFF0CC" strokeOpacity={0.42} strokeWidth={0.8} strokeDasharray="2.6 1.8" />
        <Path d={`M0 ${h}L${w / 2} ${h - 8}L${w} ${h}`} stroke={dark} strokeWidth={1} fill="none" />
        {Array.from({ length: Math.floor(w / 7) }, (_, at) => <Path key={at} d={`M${at * 7 + 5} 10V${h - 8}`} stroke="#000" strokeOpacity={0.055} strokeWidth={1} />)}
      </Svg>
      <Lettering set={label} face="jostSemi" colour={C.cream} x={9} y={12} width={w - 18} align="center" />
      <Text maxFontSizeMultiplier={PAINTED} style={[styles.count, { top: 11 + label.height, width: w, color: tab.selected ? '#FFDCC4' : '#DCE4DA' }]}>{tab.count}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // First, so that it is read before the books; over them all the same.
  over: { ...StyleSheet.absoluteFill, zIndex: 1 },
  all: { position: 'absolute', left: 0, top: 0 },
  count: { position: 'absolute', textAlign: 'center', fontFamily: font.jost.medium, fontSize: 13, lineHeight: 17, letterSpacing: 0.6 },
});
