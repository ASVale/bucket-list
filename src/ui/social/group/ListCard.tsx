import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { GroupListSummary } from '@/services/backend/types';
import { useGroupProgress } from '@/state/social';
import { font } from '@/theme/fonts';

import { PLAIN } from '../../a11y/textScale';
import { Avatar } from '../../avatars/Avatar';
import { Lined } from '../../Lined';
import { openOnList } from '../../shell/openOnList';
import { colors, space } from '../../tokens';
import { useFace } from './people';
import { Tile } from './pieces';
import { useLatestComment } from './useLatest';
import { lastHappened, nameOf, onDay } from './words';

export interface CardSize {
  width: number;
  height: number;
  /** The words under the picture and not beside it. */
  under: boolean;
}

/** A list of a group's by its picture, with the last thing that happened on it. */
export function ListCard({ groupId, list, myId, now, size, edge }: { groupId: string; list: GroupListSummary; myId: string; now: Date; size: CardSize; edge: number }) {
  const { lastTick, lastComment } = list;
  // A server sends the last of each with the list. Without one, all of the list is asked for.
  const sent = lastTick !== undefined;
  const { data } = useGroupProgress(sent ? null : groupId, list.listId);
  const shown = useMemo(() => (lastTick
    ? { list: { items: [{ id: lastTick.itemId, title: lastTick.title }] }, ticks: { [lastTick.itemId]: lastTick } } : data), [lastTick, data]);
  const happened = useMemo(() => lastHappened(shown, list.addedBy, myId), [shown, list.addedBy, myId]);
  const latestTick = happened.kind === 'ticked' ? Object.entries(shown?.ticks ?? {}).find(([, tick]) => tick.at === happened.at) : undefined;
  const found = useLatestComment(sent ? null : groupId, list.listId, latestTick?.[0]);
  const said = lastComment ? { itemId: lastComment.itemId, comment: { ...lastComment, mine: lastComment.author.id === myId } } : found;
  const face = useFace(latestTick ? latestTick[1].by : happened.kind === 'added' ? list.addedBy : null);
  const about = said && said.itemId !== latestTick?.[0] ? lastComment?.title ?? data?.list.items.find((item) => item.id === said.itemId)?.title : undefined;
  const line = happened.kind === 'ticked' ? `${happened.who} ticked ${happened.what}` : `${happened.who} added this list`;
  const when = happened.kind === 'ticked' ? onDay(happened.at, now) : '';
  const quote = said ? `${said.comment.mine ? 'You' : nameOf(said.comment.author, myId)} said${about ? ` of ${about}` : ''}: ${said.comment.body}` : '';
  return (
    <Tile
      listId={list.listId} title={list.title} width={size.width} height={size.height}
      label={[list.title, line, when, quote].filter(Boolean).join('. ')} hint="Opens the list"
      onPress={() => openOnList(list.listId)}
      style={size.under ? { width: size.width, gap: space.md } : [styles.row, { paddingHorizontal: edge }]}>
      <View style={size.under ? styles.below : styles.words}>
        {sent || data ? (
          <>
            <View style={styles.when}>
              <Avatar id={face} size={24} />
              {when ? <Text maxFontSizeMultiplier={PLAIN} style={styles.day}>{when}</Text> : null}
            </View>
            <Lined style={styles.line} numberOfLines={3}>
              {happened.kind === 'ticked' ? <>{happened.who} ticked <Text style={styles.what}>{happened.what}</Text></> : line}
            </Lined>
            {said ? (
              <View style={styles.quote}>
                {about ? <Lined style={styles.about} numberOfLines={1}>{about}</Lined> : null}
                <Lined style={styles.said} numberOfLines={2}>{said.comment.body}</Lined>
              </View>
            ) : null}
          </>
        ) : <View style={styles.waiting}><View style={styles.blank} /><View style={[styles.blank, { width: '60%' }]} /></View>}
      </View>
    </Tile>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: colors.rule },
  words: { flex: 1, minWidth: 0, gap: 3 },
  below: { gap: 3 },
  when: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
  day: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 17, color: '#5E594F' },
  line: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 20, color: colors.ink },
  what: { fontFamily: font.inter.semibold },
  quote: { borderLeftWidth: 3, borderLeftColor: colors.highlighter, paddingLeft: 9, marginTop: 4 },
  about: { fontFamily: font.inter.medium, fontSize: 13, lineHeight: 18, color: '#5E594F' },
  said: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 19.5, color: '#3B372F' },
  waiting: { gap: 9 },
  blank: { height: 11, width: '86%', borderRadius: 3, backgroundColor: '#E6E2D8' },
});
