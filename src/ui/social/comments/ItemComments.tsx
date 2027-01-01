import { StyleSheet, Text, View } from 'react-native';

import { isOpenToOthers } from '@/core';
import { itemCommentTarget } from '@/services/backend';
import { useGroups, useSharing } from '@/state/social';
import { useListMeta } from '@/state/useList';
import { font } from '@/theme/fonts';

import { EDGE, INDENT } from '../../sheets/Sheet';
import { colors, space } from '../../tokens';
import { Comments } from './Comments';
import { readers } from './words';

/**
 * Comments under one thing on a list, on its card. Nothing at all, and nothing
 * asked of the backend, while nobody else can open the list.
 */
export function ItemComments({ listId, itemId }: { listId: string; itemId: string }) {
  const shared = isOpenToOthers(useListMeta(listId)?.visibility);
  return shared ? <Shared listId={listId} itemId={itemId} /> : null;
}

function Shared({ listId, itemId }: { listId: string; itemId: string }) {
  const { data } = useSharing(listId);
  const groups = useGroups();
  const target = data ? itemCommentTarget(data, itemId) : null;
  if (!data || !target) return null;
  const group = groups.data?.find((one) => one.id === data.groupId)?.name;
  return (
    <View style={styles.slot}>
      <Text style={styles.title} accessibilityRole="header">Comments</Text>
      <Text style={styles.who}>{readers(data.visibility, group)}</Text>
      <Comments target={target} first="Nobody has said anything about this one yet." label="Say something about it" />
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { marginTop: space.xl },
  title: { marginLeft: INDENT, marginRight: EDGE, fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 24, color: colors.ink },
  who: { marginLeft: INDENT, marginRight: EDGE, marginBottom: space.sm, fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 19, color: colors.pencil },
});
