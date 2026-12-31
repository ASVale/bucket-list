import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLarger } from '../shell/larger';
import { PencilField } from '../sketch/PencilField';
import { Sketch } from '../sketch/Sketch';
import { colors, minTouch, space } from '../tokens';
import { FILTERS, type DeskFilter } from './search';

/** A ruled line to write what you are looking for on, and a few quick sorts. */
export function SearchLine({ text, filter, onText, onFilter, wide }: {
  text: string;
  filter: DeskFilter;
  onText: (text: string) => void;
  onFilter: (filter: DeskFilter) => void;
  /** Room for both on one line. */
  wide: boolean;
}) {
  const input = useRef<TextInputInstance>(null);
  const { big } = useLarger();
  return (
    <View style={[styles.all, wide && styles.wide]}>
      <View style={[styles.line, wide && styles.lineWide]}>
        <Svg width={20} height={20} viewBox="0 0 24 24">
          <Path
            d="M10.5 4A6.5 6.5 0 1 0 10.6 4M15.3 15.3L21 21"
            fill="none"
            stroke={colors.pencil}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
        <PencilField
          ref={input}
          value={text}
          onChangeText={onText}
          // The whole of it does not go on the line in large type. It is still what is spoken.
          placeholder={big ? 'Find anything' : 'Find a list, or anything on one'}
          placeholderTextColor={colors.pencil}
          accessibilityLabel="Find a list, or anything on one"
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
            style={styles.clear}>
            <Text style={styles.clearText}>Clear</Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.filters} accessibilityRole="radiogroup">
        {FILTERS.map(({ id, label }) => {
          const on = id === filter;
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityLabel={`Show lists: ${label.toLowerCase()}`}
              aria-checked={on}
              // "All" is a short word at the edge of the paper: its reach goes out over the margin, to 44 across.
              hitSlop={{ left: id === 'all' ? 12 : 3, right: 3 }}
              onPress={() => {
                haptic.tap();
                onFilter(id);
              }}
              style={styles.filter}>
              <View style={styles.word}>
                {on ? <Sketch mark="swipe" color={colors.highlighter} seed={label.length} /> : null}
                <Text style={[styles.filterText, on && styles.filterOn]} maxFontSizeMultiplier={PLAIN}>
                  {label}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { marginBottom: space.md },
  wide: { flexDirection: 'row', alignItems: 'flex-end', gap: space.xl, marginBottom: space.xl },
  line: {
    minHeight: minTouch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.pencil,
  },
  lineWide: { flex: 1, maxWidth: 420 },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: minTouch,
    paddingVertical: 0,
    fontFamily: font.inter.medium,
    fontSize: 16,
    color: colors.ink,
  },
  clear: { minHeight: minTouch, minWidth: minTouch, alignItems: 'flex-end', justifyContent: 'center' },
  clearText: { fontFamily: font.inter.medium, fontSize: 14, color: colors.ink, textDecorationLine: 'underline' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -5 },
  filter: { minHeight: minTouch, justifyContent: 'center' },
  word: { paddingHorizontal: 6, paddingVertical: 3 },
  filterText: { fontFamily: font.inter.medium, fontSize: 13.5, lineHeight: 18, color: '#5E594F' },
  filterOn: { fontFamily: font.inter.semibold, color: colors.ink },
});
