import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { PAINTED } from '@/ui/a11y/textScale';

import { stationery } from '../dress/stationery';
import { PillButton } from './parts';

/**
 * A list with no places has no map, and says so kindly. Also what is shown
 * when the shapes will not load.
 */
export function NoMap(props: { title: string; body: string; action: string; onAction(): void }) {
  const { title, body, action, onAction } = props;
  const { chrome, type, backdrop } = stationery;
  return (
    <View style={[styles.page, { backgroundColor: backdrop }]}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={132} height={104} viewBox="0 0 132 104">
        <Path d="M10 22 44 10l44 14 34-12v70L88 94 44 80 10 92Z" fill={chrome.card} stroke={chrome.ink} strokeWidth={2} strokeLinejoin="round" />
        <Path d="M44 10v70M88 24v70" stroke={chrome.ink} strokeWidth={1.4} strokeDasharray="4 4" />
        <Path d="M22 62c8-10 14 6 22-4s14-18 22-8 12 16 22 6 14-8 22-2" fill="none" stroke={chrome.edge} strokeWidth={2} strokeLinecap="round" />
        <Path d="M58 38l16 16M74 38 58 54" stroke={chrome.soft} strokeWidth={3} strokeLinecap="round" />
      </Svg>
      </View>
      <Text maxFontSizeMultiplier={PAINTED} accessibilityRole="header" style={[styles.title, { fontFamily: type.title, color: chrome.ink }]}>
        {title}
      </Text>
      <Text maxFontSizeMultiplier={PAINTED} style={[styles.body, { fontFamily: type.label, color: chrome.soft }]}>{body}</Text>
      <PillButton dress={stationery} label={action} onPress={onAction} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 },
  title: { fontSize: 22, lineHeight: 27, textAlign: 'center', marginTop: 6 },
  body: { fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 340, marginBottom: 6 },
});
