import { useMemo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { CollectionId } from '@/core';
import { useSession } from '@/state/session';
import { useGroupMembers } from '@/state/social';
import { useListMeta } from '@/state/useList';

import { Avatar } from '../avatars';

const MOST = 3;

export interface Company {
  /** You first, then the others. */
  faces: { id: string; avatarId: string | null | undefined }[];
  /** The others by name. */
  names: string[];
  /** "with Rachel", "with Rachel and Tom", "with Rachel and 3 others". */
  words: string;
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

export function withWords(names: readonly string[]): string {
  if (names.length === 0) return 'with a group';
  if (names.length === 1) return `with ${names[0]}`;
  if (names.length === 2) return `with ${names[0]} and ${names[1]}`;
  return `with ${names[0]} and ${names.length - 1} others`;
}

/** Who keeps this list with you, when it is a group's. Null when it is yours alone, or not known yet. */
export function useCompany(listId: CollectionId): Company | null {
  const meta = useListMeta(listId);
  const groupId = meta?.visibility === 'group' ? meta.groupId : undefined;
  const { data } = useGroupMembers(groupId);
  const me = useSession((state) => state.session?.userId);
  return useMemo(() => {
    if (!groupId || !data) return null;
    const people = data.filter(({ role }) => role !== 'invited').map(({ person }) => person);
    const others = people.filter(({ id }) => id !== me);
    const names = others.map(({ displayName }) => firstName(displayName));
    const faces = [...people.filter(({ id }) => id === me), ...others];
    return { faces: faces.slice(0, MOST), names, words: withWords(names) };
  }, [groupId, data, me]);
}

/** The faces of the people a list is kept with, one over the edge of the next. */
export function Faces({ company, size = 25, style }: { company: Company; size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={[styles.faces, style]}>
      {company.faces.map(({ id, avatarId }, at) => (
        <View key={id} style={[styles.face, { borderRadius: size, marginLeft: at ? -size * 0.34 : 0 }]}>
          <Avatar id={avatarId} size={size} ring />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  faces: { flexDirection: 'row' },
  face: { boxShadow: '0px 1px 3px rgba(40,25,5,0.4)' },
});
