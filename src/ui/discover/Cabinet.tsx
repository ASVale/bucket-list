import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import type { Interest } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { InterestSticker } from '../onboarding/InterestSticker';
import { TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { shop } from './look';
import { inRows, topicsFor } from './words';
import { Lined } from '../Lined';

/** The haberdasher's cabinet: a drawer for every topic, yours at the top. */
export function Cabinet({ width, mine, onOpen }: { width: number; mine: readonly string[]; onOpen: (topic: string) => void }) {
  const columns = width >= 860 ? 6 : width >= 560 ? 4 : 3;
  const rows = inRows(topicsFor(mine), columns);
  const few = Math.max(columns === 3 ? 3 : 2, Math.ceil(mine.length / columns));
  const [all, setAll] = useState(false);
  const shown = all || columns === 6 ? rows : rows.slice(0, few);
  const left = rows.slice(shown.length).flat().length;
  return (
    <View>
      <View style={styles.cabinet}>
        {shown.map((row, index) => (
          <View key={index} style={styles.row}>
            {row.map((topic) => <Drawer key={topic.id} topic={topic} onOpen={onOpen} />)}
          </View>
        ))}
      </View>
      <View style={styles.feet} aria-hidden><View style={styles.foot} /><View style={styles.foot} /></View>
      {left > 0 ? <TextButton label={`Show the other ${left} drawers`} onPress={() => setAll(true)} /> : null}
      {all && columns !== 6 ? <TextButton label="Fewer drawers" onPress={() => setAll(false)} /> : null}
    </View>
  );
}

function Drawer({ topic, onOpen }: { topic: Interest; onOpen: (topic: string) => void }) {
  const reduced = useReducedMotion();
  const pulled = useSharedValue(0);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: pulled.get() * 5 }, { scale: 1 + pulled.get() * 0.035 }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={topic.name}
      accessibilityHint="Opens this drawer of lists"
      onPressIn={() => {
        haptic.tap();
        if (!reduced) pulled.set(withTiming(1, { duration: 140 }));
      }}
      onPressOut={() => pulled.set(withSpring(0, { damping: 15, stiffness: 190 }))}
      onPress={() => onOpen(topic.id)}
      style={styles.hole}>
      <Animated.View style={[styles.drawer, face]}>
        <InterestSticker id={topic.id} size={42} />
        <View style={styles.holder}>
          <View style={styles.card}>
            <Lined style={styles.name} numberOfLines={2} maxFontSizeMultiplier={PLAIN}>{topic.name}</Lined>
          </View>
        </View>
        <View style={styles.knob}><View style={styles.shine} /></View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cabinet: { backgroundColor: shop.cabinet, borderRadius: 5, padding: 7, gap: 5, borderTopWidth: 6, borderTopColor: '#96683F', boxShadow: '2px 10px 18px rgba(40,62,72,0.36)' },
  row: { flexDirection: 'row', gap: 5 },
  hole: { flex: 1, flexBasis: 0, backgroundColor: '#3E2714', borderRadius: 2 },
  drawer: { flexGrow: 1, minHeight: 122, alignItems: 'center', paddingTop: 8, paddingBottom: 8, paddingHorizontal: 4, gap: 5, backgroundColor: shop.drawer, borderRadius: 2, borderTopWidth: 1.5, borderLeftWidth: 1.5, borderColor: shop.drawerLight, boxShadow: '0px 3px 5px rgba(30,16,4,0.42)' },
  holder: { alignSelf: 'stretch', flexGrow: 1, backgroundColor: shop.brass, borderRadius: 2, padding: 2.5, borderBottomWidth: 1.5, borderBottomColor: shop.brassDark },
  card: { flexGrow: 1, minHeight: 34, backgroundColor: shop.tag, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  name: { fontFamily: font.inter.semibold, fontSize: 12.5, lineHeight: 15.5, letterSpacing: -0.2, textAlign: 'center', color: colors.ink },
  knob: { width: 13, height: 13, borderRadius: 7, backgroundColor: shop.brass, borderWidth: 1, borderColor: shop.brassDark, boxShadow: '0px 2px 3px rgba(30,16,4,0.5)' },
  shine: { width: 4, height: 4, borderRadius: 2, marginLeft: 2, marginTop: 1.5, backgroundColor: '#FFF1C4' },
  feet: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, marginBottom: space.xs },
  foot: { width: 26, height: 9, backgroundColor: '#5E3D21', borderBottomLeftRadius: 5, borderBottomRightRadius: 5 },
});
