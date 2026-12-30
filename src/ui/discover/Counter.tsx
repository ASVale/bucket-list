import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { PencilField } from '../sketch/PencilField';
import { colors, minTouch, space } from '../tokens';
import { shop } from './look';

/** A slip on the counter to write what you are after on. */
export function EnquirySlip({ text, onText }: { text: string; onText: (text: string) => void }) {
  const input = useRef<TextInputInstance>(null);
  return (
    <View style={styles.slip}>
      <View style={styles.perforation} />
      <Svg width={20} height={20} viewBox="0 0 24 24">
        <Path d="M10.5 4A6.5 6.5 0 1 0 10.6 4M15.3 15.3L21 21" fill="none" stroke={colors.ink} strokeWidth={2} strokeLinecap="round" />
      </Svg>
      <PencilField
        ref={input}
        value={text}
        onChangeText={onText}
        placeholder="What are you after?"
        placeholderTextColor={colors.pencil}
        accessibilityLabel="Search the lists by name or topic"
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        maxLength={60}
        style={styles.input}
      />
      {text ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear the search"
          onPress={() => {
            haptic.tap();
            onText('');
            input.current?.focus();
          }}
          style={styles.clear}>
          <Text style={styles.clearText}>Clear</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  slip: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: shop.tag, borderRadius: 2, paddingLeft: 26, paddingRight: space.sm, minHeight: 52, boxShadow: '2px 4px 9px rgba(40,62,72,0.28)' },
  perforation: { position: 'absolute', left: 13, top: 4, bottom: 4, borderLeftWidth: 2, borderStyle: 'dotted', borderColor: '#BDB08F' },
  input: { flex: 1, minWidth: 0, paddingHorizontal: 6, minHeight: minTouch, fontFamily: font.inter.medium, fontSize: 17, color: colors.ink, borderBottomWidth: 1, borderBottomColor: '#CFC6AC' },
  clear: { minWidth: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
  clearText: { fontFamily: font.inter.medium, fontSize: 14, color: colors.ink, textDecorationLine: 'underline' },
});
