import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { ItemView } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { opens } from '@/ui/a11y/useModal';

import { markOf, RIM_WORDS, type Mark } from './cuisine';
import { clearFacet, countChosen, FACETS, NO_FILTERS, optionsFor, toggle, type Facet, type Filters } from './filter';
import { ink } from './palette';
import { Circled, Plate } from './parts';
import type { Words } from './wording';

/**
 * The four ways of narrowing the map and the menu, as the index tabs along the
 * top of a menu folder. Pressing one opens what can be chosen under it; what is
 * chosen is ringed in biro, and written on the tab so that it can be seen with
 * the panel shut. The cuisines double as the key to the plates on the map.
 */
/** How tall the tabs stand, with their two lines of words `text` times the usual size. */
export const stripHeight = (text: number) => 46 + Math.round(34 * (text - 1));

interface StripProps {
  filters: Filters;
  open: Facet | null;
  onOpen(facet: Facet | null): void;
  onChange(filters: Filters): void;
  words: Words;
}

export const FilterStrip = memo(function FilterStrip({ filters, open, onOpen, onChange, words }: StripProps) {
  const text = grown(useWindowDimensions().fontScale, PAINTED);
  const chosen = countChosen(filters);
  return (
    <View accessibilityRole="toolbar" accessibilityLabel="Filters" style={styles.bar}>
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={styles.grow}
      contentContainerStyle={styles.strip}>
      {FACETS.map((facet) => {
        const picked = filters[facet];
        const isOpen = open === facet;
        const said = picked.length === 0 ? words.anyFacet[facet] : picked.length === 1 ? picked[0] : `${picked[0]} +${picked.length - 1}`;
        return (
          <Pressable
            key={facet}
            accessibilityRole="button"
            accessibilityLabel={`${words.facet[facet]}: ${picked.length ? picked.join(', ') : words.anyFacet[facet]}`}
            aria-expanded={isOpen}
            onPress={(event) => {
              opens(event);
              haptic.tap();
              onOpen(isOpen ? null : facet);
            }}
            style={({ pressed }) => [styles.tab, { height: stripHeight(text), minWidth: 78 * text, maxWidth: 150 * text }, isOpen && styles.tabOpen, pressed && styles.pressed]}>
            <Text maxFontSizeMultiplier={PAINTED} style={[styles.tabName, isOpen && styles.tabNameOpen]}>{words.facet[facet].toUpperCase()}</Text>
            <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.tabSaid, picked.length > 0 && styles.tabSaidChosen, isOpen && picked.length === 0 && styles.tabNameOpen]}>
              {said}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
      {/* Not in the row that slides: with a filter on, the way out of it is always in reach. */}
      {chosen > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Clear all ${chosen} filters`}
          onPress={() => {
            haptic.tap();
            onChange(NO_FILTERS);
            onOpen(null);
          }}
          style={({ pressed }) => [styles.clear, pressed && styles.pressed]}>
          <Svg width={16} height={16} viewBox="0 0 16 16">
            <Path d="M2.5 3c3.4 3 7 6.6 10.8 10.4M13.6 2.6c-3.6 3.4-7.4 7-11 10.8" stroke={ink.card} strokeWidth={1.8} strokeLinecap="round" fill="none" />
          </Svg>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.clearText}>CLEAR {chosen}</Text>
        </Pressable>
      ) : null}
    </View>
  );
});

interface PanelProps {
  facet: Facet;
  /** Every place on the list, not only what is showing: the counts are worked out from all of them. */
  items: readonly ItemView[];
  filters: Filters;
  marks: ReadonlyMap<string, Mark>;
  onChange(filters: Filters): void;
  onClose(): void;
  words: Words;
  maxHeight: number;
}

export function FilterPanel({ facet, items, filters, marks, onChange, onClose, words, maxHeight }: PanelProps) {
  const options = optionsFor(items, filters, facet);
  const larger = useWindowDimensions().fontScale > 1;
  const picked = filters[facet].length;
  return (
    <View style={[styles.panel, { maxHeight }]}>
      <View style={[styles.panelHead, larger && styles.panelHeadWraps]}>
        <Text maxFontSizeMultiplier={PAINTED} accessibilityRole="header" style={styles.panelTitle}>
          {words.facet[facet]}
        </Text>
        <Text maxFontSizeMultiplier={PAINTED} style={styles.panelHint}>{facet === 'tags' ? 'your own, ring any that apply' : 'ring one or more'}</Text>
        <View style={styles.grow} />
        {picked > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${words.anyFacet[facet]}: let go of what is ringed`}
            onPress={() => onChange(clearFacet(filters, facet))}
            style={({ pressed }) => [styles.panelKey, pressed && styles.pressed]}>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.panelKeyText}>{words.anyFacet[facet].toUpperCase()}</Text>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" accessibilityLabel="Shut the filters" onPress={onClose} style={({ pressed }) => [styles.panelKey, pressed && styles.pressed]}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.panelKeyText}>DONE</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.options} keyboardShouldPersistTaps="handled">
        {options.length === 0 ? (
          <Text maxFontSizeMultiplier={PAINTED} style={styles.none}>
            {facet === 'tags' ? 'No tags yet. Open a place and add one: “date night”, “takes a crowd”, whatever you would look for.' : 'Nothing to choose between yet.'}
          </Text>
        ) : null}
        {options.map((option) => {
          const mark = facet === 'cuisines' ? markOf(marks, option.value) : undefined;
          return (
            <View key={option.value} style={styles.option}>
              {mark ? <Plate mark={mark} size={30} /> : null}
              <Circled
                text={option.value}
                ringed={option.chosen}
                chosen={option.chosen}
                size={facet === 'prices' ? 24 : 22}
                label={`${option.value}, ${option.count}${mark ? `, a plate with ${RIM_WORDS[mark.rim]} and the letters ${mark.letters}` : ''}`}
                onPress={() => onChange(toggle(filters, facet, option.value))}
              />
              <Text maxFontSizeMultiplier={PAINTED} style={styles.count}>{option.count}</Text>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { paddingHorizontal: 10, gap: 6, alignItems: 'flex-end' },
  tab: {
    paddingHorizontal: 10,
    paddingTop: 5,
    backgroundColor: ink.card,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: ink.cardEdge,
  },
  tabOpen: { backgroundColor: ink.tomato, borderColor: ink.tomatoDeep },
  tabName: { fontFamily: font.sofia.bold, fontSize: 11.5, lineHeight: 14, letterSpacing: 2, color: ink.tomato },
  tabNameOpen: { color: ink.card },
  tabSaid: { fontFamily: font.cormorant.semiboldItalic, fontVariant: ['lining-nums'], fontSize: 16, lineHeight: 20, color: ink.sepiaSoft },
  tabSaidChosen: { fontFamily: font.reenie.regular, fontSize: 21, lineHeight: 22, color: ink.biro, paddingRight: 5 },
  bar: { flex: 1, flexDirection: 'row', alignItems: 'flex-end' },
  clear: {
    height: 44,
    paddingLeft: 10,
    paddingRight: 12,
    // The tabs slide away under its edge.
    boxShadow: '-6px 0 6px -4px rgba(0,0,0,0.45)',
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    alignSelf: 'center',
  },
  clearText: { fontFamily: font.sofia.bold, fontSize: 12.5, letterSpacing: 1.8, color: ink.card },
  pressed: { opacity: 0.6 },

  panel: {
    backgroundColor: ink.card,
    borderBottomWidth: 2.5,
    borderColor: ink.tomato,
    boxShadow: '0px 8px 14px rgba(0,0,0,0.35)',
  },
  panelHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6, paddingTop: 4, gap: 8 },
  panelHeadWraps: { flexWrap: 'wrap', rowGap: 0 },
  panelTitle: { fontFamily: font.dmSerif.regular, fontSize: 21, lineHeight: 26, color: ink.sepia },
  panelHint: { fontFamily: font.cormorant.semiboldItalic, fontVariant: ['lining-nums'], fontSize: 15.5, lineHeight: 20, color: ink.sepiaSoft, flexShrink: 1 },
  grow: { flex: 1 },
  panelKey: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' },
  panelKeyText: { fontFamily: font.sofia.bold, fontSize: 13, letterSpacing: 1.8, color: ink.tomato },
  options: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingBottom: 12, columnGap: 10, rowGap: 0, alignItems: 'center' },
  option: { flexDirection: 'row', alignItems: 'center' },
  // Lining figures: Cormorant's old-style 1 and 0 read as a capital I and a small o beside handwriting.
  count: { fontFamily: font.cormorant.bold, fontSize: 15, lineHeight: 16, color: ink.sepiaFaint, marginLeft: -2, marginTop: -12, fontVariant: ['lining-nums'] },
  none: { fontFamily: font.cormorant.semiboldItalic, fontVariant: ['lining-nums'], fontSize: 17, lineHeight: 22, color: ink.sepiaSoft, padding: 8 },
});
