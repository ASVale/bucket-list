import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Grain } from '@/forms/shared/Grain';
import { haptic } from '@/forms/shared/haptics';
import type { GroupSummary } from '@/services/backend/types';
import { font } from '@/theme/fonts';

import { PLAIN } from '../../a11y/textScale';
import { Faces } from '../../home/Faces';
import { Lined } from '../../Lined';
import { colors, space } from '../../tokens';
import { usePeople } from './people';
import { Artwork } from './pieces';

const GAP = 11;
/** The shape of a list's picture, wherever it is shown small. */
const RATIO = 0.755;

/** A group on the Friends page: its faces, its name, and its newest lists by their pictures. */
export function GroupCard({ group, selected = false, onPress }: { group: GroupSummary; selected?: boolean; onPress: () => void }) {
  const people = usePeople(group.id);
  const [width, setWidth] = useState(0);
  const lists = [...group.lists].reverse().slice(0, 3);
  const tile = Math.min(140, Math.floor((width - 32 - GAP * 2) / 3));
  return (
    <Pressable
      accessibilityRole="button" aria-selected={selected}
      accessibilityLabel={[group.name, people.line, ...lists.map((list) => list.title)].join('. ')} accessibilityHint="Opens the group"
      onPress={() => { haptic.tap(); onPress(); }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={({ pressed }) => [styles.card, selected && styles.selected, pressed && { transform: [{ translateY: 1.5 }] }]}>
      <View pointerEvents="none" style={styles.grain}><Grain opacity={0.22} frequency={0.6} blendMode="srcOver" style={StyleSheet.absoluteFill} /></View>
      <View style={styles.top}>
        {people.company ? <Faces company={people.company} size={44} /> : <View style={{ height: 46 }} />}
        <View style={styles.words}>
          <Lined style={styles.name} numberOfLines={2}>{group.name}</Lined>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.who}>{people.line}</Text>
        </View>
      </View>
      {width > 0 ? (
        <View style={styles.tiles}>
          {lists.map((list) => <Artwork key={list.listId} listId={list.listId} title={list.title} width={tile} height={Math.round(tile * RATIO)} />)}
          {lists.length === 0 ? <Text maxFontSizeMultiplier={PLAIN} style={styles.none}>No lists yet. Open it to add the first.</Text> : null}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FBE7B4', padding: 16, marginBottom: 18, borderTopLeftRadius: 9, borderTopRightRadius: 6, borderBottomRightRadius: 9, borderBottomLeftRadius: 5, boxShadow: '3px 8px 14px rgba(60,45,15,0.2)' },
  selected: { boxShadow: `0px 0px 0px 2.5px ${colors.ink}, 3px 8px 14px rgba(60,45,15,0.2)` },
  grain: { ...StyleSheet.absoluteFill, overflow: 'hidden', borderRadius: 6 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  words: { flex: 1, minWidth: 0 },
  name: { fontFamily: font.inter.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.6, color: colors.ink },
  who: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 19, color: '#5D512F' },
  tiles: { flexDirection: 'row', gap: GAP, marginTop: space.lg, minHeight: 20 },
  none: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: '#5D512F' },
});
