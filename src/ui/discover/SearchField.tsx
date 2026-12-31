import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { PencilField } from '../sketch/PencilField';
import { colors, minTouch, radius, space } from '../tokens';

export function SearchField({ text, onText }: { text: string; onText: (text: string) => void }) {
  const input = useRef<TextInputInstance>(null);
  return (
    <View style={styles.field}>
      <Svg width={20} height={20} viewBox="0 0 24 24">
        <Path d="M10.5 4A6.5 6.5 0 1 0 10.6 4M15.3 15.3L21 21" fill="none" stroke={colors.ink} strokeWidth={2} strokeLinecap="round" />
      </Svg>
      <PencilField
        ref={input}
        value={text}
        onChangeText={onText}
        placeholder="Search for a list"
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
  field: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: colors.card, borderRadius: radius.button, paddingLeft: 14, paddingRight: space.sm, minHeight: 52, maxWidth: 560 },
  input: { flex: 1, minWidth: 0, paddingHorizontal: 6, minHeight: minTouch, fontFamily: font.inter.medium, fontSize: 17, color: colors.ink },
  clear: { minWidth: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
  clearText: { fontFamily: font.inter.medium, fontSize: 14, color: colors.ink, textDecorationLine: 'underline' },
});
