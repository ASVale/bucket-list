import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { font } from '@/theme/fonts';

import { haptic } from '../shared/haptics';
import type { FormTab, FormTabs } from '../shared/tabs';
import { Drawn, Words } from './Drawn';
import { crayonSheet, hingeSheet, LAP, leafSheet } from './draw/rule';
import { fitStencil } from './lettering';
import type { Metrics } from './metrics';
import { C } from './palette';
import { Stencil } from './Stencil';

/** How far the leaf that is folded back drops from the hinge. */
const DROP = 1.3;
/** A thumb's depth. The rule is shallower, so what holds it is deeper, by as much above as below. */
const TOUCH = 44;
const spare = (h: number) => Math.ceil(Math.max(0, TOUCH - h) / 2);

/**
 * The two tabs: the leaves of a carpenter's folding rule. The one you are on is
 * opened flat, clean side up and underlined in crayon; the other hangs back.
 */
export function Rule({ tabs, metrics: m, still }: { tabs: FormTabs; metrics: Metrics; still: boolean }) {
  const { x, y, w, h } = m.rule;
  const leaf = w / 2;
  const hinge = Math.round(h * 0.98);
  const over = spare(h);
  return (
    <View {...tabs.listProps} pointerEvents="box-none" style={{ position: 'absolute', left: x, top: y - over, width: w, height: h + over * 2 }}>
      <Leaf tab={tabs.todo} side="left" w={leaf} h={h} hinge={hinge} text={m.text} still={still} />
      <Leaf tab={tabs.done} side="right" w={leaf} h={h} hinge={hinge} text={m.text} still={still} />
      <View pointerEvents="none" style={{ position: 'absolute', left: leaf - hinge / 2, top: over + (h - hinge) / 2 }}>
        <Drawn sheet={hingeSheet(hinge)} />
      </View>
    </View>
  );
}

interface LeafProps {
  tab: FormTab;
  side: 'left' | 'right';
  w: number;
  h: number;
  hinge: number;
  text: number;
  /** Something is in the hand: not now. */
  still: boolean;
}

function Leaf({ tab, side, w, h, hinge, text, still }: LeafProps) {
  const reduced = useReducedMotion();
  const { selected: up } = tab;
  const back = useSharedValue(up ? 0 : 1);
  useEffect(() => {
    back.set(withTiming(up ? 0 : 1, { duration: reduced ? 0 : 260, easing: Easing.out(Easing.back(1.8)) }));
  }, [back, reduced, up]);
  // The far end of each drops, so the two turn opposite ways.
  const way = side === 'left' ? -DROP : DROP;
  const turned = useAnimatedStyle(() => ({ transform: [{ rotate: `${back.get() * way}deg` }] }));

  const count = String(tab.count);
  const size = Math.min(19 * text, h * 0.52);
  const countW = count.length * size * 0.52 + 2;
  const room = w - h * 0.36 - hinge / 2 - countW - 20;
  const capital = Math.min(13.5 * text, h * 0.36);
  const fit = fitStencil(tab.label, { width: room, max: capital, min: capital * 0.55 });
  const wordW = Math.min(room, fit ? fit.width : tab.label.length * capital * 0.62);
  const over = spare(h);
  const line = Math.round((wordW + countW + 6) / 4) * 4;
  return (
    <Animated.View style={[{ position: 'absolute', left: side === 'left' ? 0 : w, top: 0, width: w, height: h + over * 2, transformOrigin: side === 'left' ? 'right center' : 'left center' }, turned]}>
      <Pressable
        {...tab.props}
        onPress={() => {
          if (still || up) return;
          haptic.tap();
          tab.props.onPress();
        }}
        style={({ pressed }) => [StyleSheet.absoluteFill, { transform: [{ translateY: pressed && !up ? 1 : 0 }] }]}>
        <Drawn sheet={leafSheet(w + LAP, h, side, up)} x={side === 'left' ? 0 : -LAP} y={over} />
        <View
          pointerEvents="none"
          style={[styles.words, { marginVertical: over, paddingTop: h * 0.17 }, side === 'left' ? { paddingLeft: h * 0.36, paddingRight: hinge / 2 } : { paddingLeft: hinge / 2, paddingRight: h * 0.36 }]}>
          <View style={styles.line}>
            <Stencil text={tab.label} color={C.ink} width={room} size={capital} minSize={capital * 0.55} />
            <Words numberOfLines={1} style={[styles.count, { fontSize: size, lineHeight: size * 1.05, color: up ? '#99190F' : C.ink }]}>{count}</Words>
          </View>
          {up ? (
            <View style={{ position: 'absolute', bottom: h * 0.055, width: line, height: 6 }}>
              <Drawn sheet={crayonSheet(line)} />
            </View>
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  words: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  count: { fontFamily: font.barlow.bold },
});
