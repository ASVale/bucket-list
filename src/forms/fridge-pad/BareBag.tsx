import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '../shared/haptics';
import { fitted } from './hand';
import { Hand } from './Ink';
import type { PadLayout } from './layout';
import { colour } from './palette';

/** Nothing struck off yet: an empty bag doodled in biro where the list would be. */
export function BareBag({ layout, empty, onBack }: { layout: PadLayout; /** There is nothing on the list at all. */ empty: boolean; onBack: () => void }) {
  const { pen, text } = layout;
  const size = pen.line * 2.7;
  return (
    <View style={{ height: pen.line * 7, paddingLeft: text }}>
      <Svg width={size} height={size} viewBox="0 0 120 120" style={{ marginTop: pen.line * 0.4, marginLeft: 6, transform: [{ rotate: '-4deg' }] }}>
        <Path
          d="M22 41C40 38 78 39 99 41C97 62 95 88 92 109C70 112 46 111 29 109C26 90 24 64 22 41M23 43C42 46 80 45 98 42M42 58C39 26 47 12 60 12C74 11 82 27 79 57M40 57A2.6 2.6 0 1 0 45 58A2.6 2.6 0 1 0 40 57M77 56A2.6 2.6 0 1 0 82 57A2.6 2.6 0 1 0 77 56"
          fill="none" stroke={colour.blue} strokeWidth={2.7} strokeLinecap="round" strokeLinejoin="round"
        />
        <Path d="M50 92C54 85 66 84 71 91M52 74V78M68 73V77" fill="none" stroke={colour.blue} strokeWidth={2.7} strokeLinecap="round" />
      </Svg>
      <Hand size={pen.large ? fitted('nothing in here yet', pen.title, pen.width) : pen.title} tone={colour.blue} numberOfLines={1} style={{ lineHeight: pen.line }}>nothing in here yet</Hand>
      <Hand size={pen.small} weight="semibold" tone={colour.note} numberOfLines={pen.large ? 2 : 1} style={{ lineHeight: pen.line * (pen.large ? 0.6 : 0.8) }}>
        {empty ? 'the list is empty too' : 'strike one off and it lands here'}
      </Hand>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to the list"
        onPress={() => {
          haptic.tap();
          onBack();
        }}
        style={({ pressed }) => [styles.back, { height: Math.max(44, pen.line), opacity: pressed ? 0.55 : 1 }]}>
        <Hand size={pen.struck} tone={colour.print}>back to the list</Hand>
        <Svg width={pen.struck * 5.4} height={7} viewBox="0 0 130 7" preserveAspectRatio="none">
          <Path d="M2 4Q60 1.4 128 3.4" fill="none" stroke={colour.print} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  back: { alignSelf: 'flex-start', justifyContent: 'center', paddingRight: 16 },
});
