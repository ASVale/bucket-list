import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { font } from '@/theme/fonts';

import { haptic } from '../shared/haptics';
import { SheetImage } from '../shared/SheetImage';
import type { FormTab, FormTabs } from '../shared/tabs';
import { printedWidth, widthOf } from './hand';
import type { PadLayout } from './layout';
import { magnetScale, magnetSheet, PLATE } from './moulds';
import { colour } from './palette';

/** How far the magnet that is not holding the page is pushed up the door. */
const BACK = 7;

/** The two tabs: a basket and a carrier bag. The one in full colour is what holds the page up. */
export function Magnets({ tabs, layout }: { tabs: FormTabs; layout: PadLayout }) {
  const { x, y, w, h, gap } = layout.magnets;
  return (
    <View {...tabs.listProps} pointerEvents="box-none" style={[styles.pair, { left: x, top: y, height: h, gap }]}>
      <One tab={tabs.todo} w={w} h={h} grow={layout.grow} tilt={-2.2} />
      <One tab={tabs.done} w={w} h={h} grow={layout.grow} tilt={2.4} />
    </View>
  );
}

function One({ tab, w, h, grow, tilt }: { tab: FormTab; w: number; h: number; grow: number; tilt: number }) {
  const still = useReducedMotion();
  const { selected, id } = tab;
  const on = useSharedValue(selected ? 1 : 0);
  useEffect(() => {
    const to = selected ? 1 : 0;
    on.set(still ? withTiming(to, { duration: 0 }) : withSpring(to, { damping: 13, stiffness: 300, mass: 0.7 }));
  }, [on, selected, still]);
  const slid = useAnimatedStyle(() => ({
    transform: [{ translateY: (on.get() - 1) * BACK }, { rotate: `${tilt * (1.6 - on.get())}deg` }],
  }));

  const { x: across, y: down } = magnetScale(w, h);
  const plate = PLATE[id];
  // Large, the words run past the moulded plate, to the edges of the magnet.
  const box = { left: grow > 1 ? 2 : plate.x * across, top: plate.y * down, width: grow > 1 ? w - 4 : plate.w * across, height: plate.h * down };
  const count = String(tab.count);
  // Large, both fill the plate that is moulded into the magnet, and can go no further.
  const gap = grow > 1 ? 4 : 6;
  const figure = box.height * 0.98 * grow;
  const room = box.width - widthOf(count, figure) - (grow > 1 ? 12 : 16);
  const size = Math.min(box.height * 0.64 * grow, room / printedWidth(tab.label, 1.02));
  return (
    <Animated.View style={[{ width: w, height: h }, slid]}>
      <Pressable
        {...tab.props}
        onPress={() => {
          if (selected) return;
          haptic.thud();
          tab.props.onPress();
        }}
        style={StyleSheet.absoluteFill}>
        <SheetImage sheet={magnetSheet(id, w, h, selected)} />
        <View pointerEvents="none" style={[styles.plate, box, { gap }]}>
          <Text allowFontScaling={false} numberOfLines={1} style={[styles.label, { fontSize: size, lineHeight: size * 1.2 }]}>
            {tab.label}
          </Text>
          <Text allowFontScaling={false} style={[styles.count, { fontSize: figure, lineHeight: box.height * grow }]}>
            {count}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pair: { position: 'absolute', flexDirection: 'row' },
  plate: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: font.yeseva.regular, color: colour.ink, includeFontPadding: false },
  count: { fontFamily: font.caveat.bold, color: colour.blue, includeFontPadding: false, paddingRight: 1 },
});
