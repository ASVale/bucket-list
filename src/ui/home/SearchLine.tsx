import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';
import { useLarger } from '@/ui/shell/larger';

import { colors, minTouch, space } from '../tokens';

/** What the line says it does, fullest first: the first that goes in whole is written on it. */
const SAYS = ['Search your lists and what’s on them', 'Search lists and what’s on them', 'Search inside your lists', 'Search inside'] as const;
/** The average width of a letter of Inter, as a share of its size. */
const LETTER = 0.53;

/** A ruled line to write what you are looking for on. It looks through both tabs. */
export function SearchLine({ text, onText }: { text: string; onText: (text: string) => void }) {
  const input = useRef<TextInputInstance>(null);
  const [writing, setWriting] = useState(false);
  const [room, setRoom] = useState(0);
  const { k } = useLarger();
  const says = room ? (SAYS.find((words) => words.length * LETTER * 16 * k <= room) ?? SAYS[SAYS.length - 1]) : SAYS[0];
  return (
    <View style={[styles.line, writing && styles.writing]}>
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Path d="M10.5 4A6.5 6.5 0 1 0 10.6 4M15.4 15.4L21 21" fill="none" stroke={colors.pencil} strokeWidth={2.2} strokeLinecap="round" />
      </Svg>
      <TextInput
        ref={input}
        value={text}
        onChangeText={onText}
        onFocus={() => setWriting(true)}
        onBlur={() => setWriting(false)}
        placeholder={says}
        onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.width)}
        placeholderTextColor={colors.pencil}
        accessibilityLabel="Search your lists and what’s on them"
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        maxLength={60}
        maxFontSizeMultiplier={PLAIN}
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
          style={({ pressed }) => [styles.clear, { opacity: pressed ? 0.5 : 1 }]}>
          <Svg width={16} height={16} viewBox="0 0 24 24">
            <Path d="M5 5L19 19M19 5L5 19" stroke={colors.ink} strokeWidth={2.6} strokeLinecap="round" />
          </Svg>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { minHeight: minTouch, flexDirection: 'row', alignItems: 'center', gap: space.sm, borderBottomWidth: 1.3, borderBottomColor: '#B9B3A4' },
  writing: { borderBottomColor: colors.ink, boxShadow: `0px 1px 0px ${colors.ink}` },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: minTouch,
    paddingVertical: 0,
    fontFamily: font.inter.medium,
    fontSize: 16,
    color: colors.ink,
    // The line it stands on is inked in instead of a ring round it.
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  clear: { width: minTouch, minHeight: minTouch, marginRight: -12, alignItems: 'center', justifyContent: 'center' },
});
