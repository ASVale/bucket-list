import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import type { GroupSummary } from '@/services/backend/types';
import { useGroupMembers } from '@/state/social';
import { useCollection } from '@/state/useList';
import { font } from '@/theme/fonts';

import { cardLook } from '../launcher/cardLook';
import { colors, space } from '../tokens';
import { MiniChain } from './Chain';
import { page } from './look';
import { count, firstName, sentenceList } from './words';
import { useSession } from '@/state/session';
import { Lined } from '../Lined';

/** The top edge of a list, sticking up out of the folder. */
function Sheet({ list, index }: { list: GroupSummary['lists'][number]; index: number }) {
  const own = useCollection(list.listId);
  const look = cardLook({ id: list.listId, title: list.title, kind: own?.kind ?? 'queue', wording: own?.wording ?? { noun: '', done: '', todo: '' } });
  return (
    <View style={[styles.sheet, { backgroundColor: look.stock, marginLeft: 10 + ((index * 37) % 30), marginRight: 12 + ((index * 23) % 40), transform: [{ rotate: `${(index % 2 ? 1 : -1) * 0.5}deg` }] }]}>
      <Lined style={styles.sheetTitle} numberOfLines={1}>{list.title}</Lined>
      <Text style={styles.sheetCount}>{list.doneCount} of {list.itemCount}</Text>
    </View>
  );
}

/** A group as a manila folder with its lists poking out and its people on the front. */
export function GroupFolder({ group, selected, onPress }: { group: GroupSummary; selected?: boolean; onPress: () => void }) {
  const members = useGroupMembers(group.id);
  const myId = useSession((state) => state.profile?.id);
  const [width, setWidth] = useState(0);
  const people = members.data ?? [];
  const others = people.filter((one) => one.person.id !== myId && one.role !== 'invited').map((one) => firstName(one.person.displayName));
  const who = others.length === 0 ? 'Just you so far' : sentenceList(['You', ...(others.length > 3 ? [...others.slice(0, 2), `${others.length - 2} more`] : others)]);
  const hidden = group.lists.length - 4;
  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={Boolean(selected)}
      accessibilityLabel={`${group.name}. ${who}. ${count(group.lists.length, 'list')}`}
      accessibilityHint="Opens the group"
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={({ pressed }) => [styles.folder, { transform: [{ translateY: pressed ? 2 : 0 }] }]}>
      <View style={styles.back} />
      {group.lists.slice(0, 4).map((list, index) => <Sheet key={list.listId} list={list} index={index} />)}
      <View style={styles.front}>
        {width > 0 ? (
          <Svg width={width} height={18} style={styles.lip}>
            <Path d={`M0 18V8Q0 4 4 4H${width * 0.36}Q${width * 0.4} 4 ${width * 0.42} 9T${width * 0.48} 14H${width - 4}Q${width} 14 ${width} 18Z`} fill={selected ? '#FFE98A' : page.manila} />
          </Svg>
        ) : null}
        <View style={[styles.face, selected && { backgroundColor: '#FFE98A' }]}>
          <View style={{ flex: 1 }}>
            <Lined style={styles.name} numberOfLines={2}>{group.name}</Lined>
            <Lined style={styles.who} numberOfLines={2}>{who}</Lined>
            <Text style={styles.who}>
              {group.lists.length === 0 ? 'No lists in it yet' : count(group.lists.length, 'list')}{hidden > 0 ? `, ${hidden} tucked behind` : ''}
            </Text>
          </View>
          <MiniChain width={44} most={3} people={people.map((one) => ({ person: one.person, asked: one.role === 'invited' }))} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  folder: { marginBottom: space.xl },
  back: { position: 'absolute', left: 0, right: 0, top: 14, bottom: 10, backgroundColor: page.manilaDark, borderRadius: 5, boxShadow: `2px 6px 13px ${page.shadow}` },
  sheet: { minHeight: 38, marginBottom: -10, paddingHorizontal: 11, paddingTop: 5, flexDirection: 'row', justifyContent: 'space-between', gap: space.sm, borderTopLeftRadius: 2, borderTopRightRadius: 2, boxShadow: '0px -1px 3px rgba(70,44,28,0.18)' },
  sheetTitle: { flex: 1, fontFamily: font.inter.semibold, fontSize: 13, lineHeight: 18, color: colors.ink },
  sheetCount: { fontFamily: font.mono.medium, fontSize: 11.5, lineHeight: 18, color: '#5E594F' },
  front: { marginTop: -2, paddingTop: 16 },
  lip: { position: 'absolute', top: -1, left: 0 },
  face: { backgroundColor: page.manila, borderBottomLeftRadius: 5, borderBottomRightRadius: 5, padding: space.lg, paddingTop: 10, flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  name: { fontFamily: font.inter.bold, fontSize: 19, lineHeight: 25, letterSpacing: -0.4, color: colors.ink },
  who: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 19, color: page.manilaInk },
});
