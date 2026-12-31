import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { useModal } from '@/ui/a11y/useModal';

import { DRY, RING } from './palette';
import { LineButton } from './parts';
import type { ChartWords } from './wording';

/** The kinds of small water a person adds: what it is drawn as, and coloured as. */
export const SMALL_KINDS = [
  ['pond', 'Pond'],
  ['lake', 'Lake or tarn'],
  ['river', 'River pool'],
  ['lido', 'Lido'],
  ['sea', 'Beach or cove'],
] as const;

/** As long a name as the chart can letter. The host cleans it again. */
const LONGEST = 60;

/**
 * Putting a water of your own on the chart: a tarn, a lido, a pool in a
 * river. The chart is slid under the ring in the middle of it; this is the
 * slip you fill in above. Nothing is looked up anywhere: the name is yours.
 */
export function Placing({ words, where, onDrop, onCancel }: { words: ChartWords; where: string; onDrop(title: string, kind: string | null): void; onCancel(): void }) {
  const modal = useModal(onCancel);
  const text = grown(useWindowDimensions().fontScale, PAINTED);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<string>('pond');
  const ready = title.trim().length > 0;
  const drop = () => {
    if (!ready) return;
    haptic.thud();
    onDrop(title.trim().slice(0, LONGEST), words.home ? kind : null);
  };
  return (
    <View {...modal} aria-label={words.add} style={styles.slip}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={PAINTED} style={styles.head}>
        {words.add.toUpperCase()}
      </Text>
      <Text maxFontSizeMultiplier={PAINTED} style={styles.hint}>
        {words.addHint}
      </Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder={words.addName}
        placeholderTextColor={DRY.quiet}
        accessibilityLabel={words.addName}
        maxLength={LONGEST}
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={drop}
        maxFontSizeMultiplier={PAINTED}
        style={[styles.input, { height: Math.round(46 * text) }]}
      />
      {words.home ? (
        <View style={styles.kinds} accessibilityRole="radiogroup">
          {SMALL_KINDS.map(([id, label]) => (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityLabel={label}
              aria-checked={kind === id}
              onPress={() => {
                haptic.step();
                setKind(id);
              }}
              style={[styles.kind, kind === id && styles.kindOn]}>
              <Text maxFontSizeMultiplier={PAINTED} style={[styles.kindText, kind === id && styles.kindTextOn]}>
                {label.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Text maxFontSizeMultiplier={PAINTED} style={styles.where}>
        {where}
      </Text>
      <View style={styles.buttons}>
        <LineButton wet={false} label={words.addDrop} onPress={drop} disabled={!ready} style={styles.grow} />
        <LineButton wet={false} quiet label="Never mind" onPress={onCancel} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  slip: {
    padding: 14,
    gap: 8,
    borderRadius: 7,
    backgroundColor: '#E7DFD3',
    borderWidth: 1,
    borderColor: DRY.coast,
    boxShadow: '2.5px 5px 0px rgba(40,50,62,0.22), 5px 12px 22px rgba(40,50,62,0.3)',
  },
  head: { fontFamily: font.barlow.bold, fontSize: 13, lineHeight: 16, letterSpacing: 2, color: DRY.soft },
  hint: { fontFamily: font.cormorant.semiboldItalic, fontSize: 16, lineHeight: 19, color: DRY.soft },
  input: {
    paddingHorizontal: 12,
    fontFamily: font.cormorant.boldItalic,
    fontSize: 22,
    color: DRY.ink,
    backgroundColor: 'rgba(255,255,255,0.55)',
    borderBottomWidth: 1.5,
    borderBottomColor: DRY.ink,
    paddingVertical: 0,
  },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  kind: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 22, borderWidth: 1.2, borderColor: DRY.faint },
  kindOn: { backgroundColor: DRY.ink, borderColor: DRY.ink },
  kindText: { fontFamily: font.barlow.bold, fontSize: 12.5, lineHeight: 16, letterSpacing: 1.2, color: DRY.soft },
  kindTextOn: { color: '#FBF8F1' },
  where: { fontFamily: font.barlow.semibold, fontSize: 12, lineHeight: 15, letterSpacing: 1.2, color: RING.redDeep },
  buttons: { flexDirection: 'row', gap: 8 },
  grow: { flex: 1 },
});
