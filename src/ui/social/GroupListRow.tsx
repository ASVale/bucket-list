import { useRouter } from 'expo-router';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import type { GroupSummary } from '@/services/backend/types';
import { useSession } from '@/state/session';
import { useGroupProgress } from '@/state/social';
import { useListMeta } from '@/state/useList';

import { openOnList } from '../shell/openOnList';
import { TextButton } from '../sketch/buttons';
import { colors } from '../tokens';
import { ledgerPath } from './paths';
import { ListRow, RowText, RowTitle } from './Mini';
import { tallyLine } from './words';
import { grown, PLAIN } from '../a11y/textScale';

/** Is your own copy of this list the group's? Then its normal page can be used. */
export function useLinked(groupId: string, listId: string): boolean {
  const meta = useListMeta(listId);
  return meta?.visibility === 'group' && meta.groupId === groupId;
}

/** A list a group keeps together, with who has ticked what in a line. */
export function GroupListRow({ groupId, list, last }: {
  groupId: string; list: GroupSummary['lists'][number]; last?: boolean;
}) {
  const router = useRouter();
  // Larger words make the line above deeper, so the link stops tucking up into it.
  const big = grown(useWindowDimensions().fontScale, PLAIN) > 1;
  const myId = useSession((state) => state.profile?.id) ?? '';
  const linked = useLinked(groupId, list.listId);
  const { data } = useGroupProgress(groupId, list.listId);
  const ledger = ledgerPath(groupId, list.listId);
  const done = data ? Object.keys(data.ticks).length : list.doneCount;
  const total = data?.list.items.length ?? list.itemCount;
  const words = data?.list.wording;
  const tally = data ? tallyLine(data.tally.map(({ person, count }) => ({ id: person.id, name: person.displayName, count })), myId) : ' ';
  return (
    <View style={[styles.row, last && { borderBottomWidth: 0 }]}>
      <ListRow
        listId={list.listId} title={list.title} done={done} total={total}
        formId={data?.list.formId} kind={data?.list.kind} wording={words}
        label={`${list.title}, ${done} of ${total}. ${tally}`}
        hint={linked ? 'Opens the list' : 'Shows who has ticked what'}
        onPress={() => (linked ? openOnList(list.listId) : router.push(ledger))}>
        <RowTitle>{list.title}</RowTitle>
        <RowText>{tally}</RowText>
      </ListRow>
      <TextButton
        label="Who ticked what" accessibilityLabel={`Who ticked what on ${list.title}`}
        onPress={() => router.push(ledger)} style={[styles.link, big && styles.linkBelow]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { borderBottomWidth: 1, borderBottomColor: colors.rule, paddingBottom: 2 },
  link: { marginLeft: 160, marginTop: -26 },
  linkBelow: { marginTop: 0 },
});
