import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptic } from '@/forms/shared/haptics';
import type { GroupSummary } from '@/services/backend/types';
import { useLive } from '@/state/live';
import { groupListActions, useGroupMembers, useGroups } from '@/state/social';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Faces } from '../home/Faces';
import { listPath } from '../shell/openOnList';
import { useWordSize } from '../sketch/useWordSize';
import { TextButton } from '../sketch/buttons';
import { colors, minTouch, space } from '../tokens';
import { Pencilled, ProblemSlip, SugarPaper } from './bits';
import { AddList, type Added } from './group/AddList';
import { ListCard, type CardSize } from './group/ListCard';
import { usePeople } from './group/people';
import { PeoplePanel } from './group/PeoplePanel';
import { MarkButton, Toast, toastKey, WideButton, type ToastWords } from './group/pieces';
import { canSee, waitingFor } from './group/words';
import { GroupYear } from './GroupYear';
import type { PageProps } from './PersonPage';
import { Invitation } from './Requests';
import { firstName } from './words';

/** Two pictures side by side from this much room. */
const TWO = 520;
const GAP = 28;

/** A group: its lists, each with the last thing that happened on it. Who is in it is a press away. */
export function GroupPage({ id, onBack, onPerson, onGone, adding = false }: PageProps & { id: string; onGone: () => void; /** It was only just started: straight on to its first list. */ adding?: boolean }) {
  const insets = useSafeAreaInsets();
  const groups = useGroups();
  const group = groups.data?.find((one) => one.id === id);
  if (group && group.myRole !== 'invited') {
    return <Inside key={id} group={group} onBack={onBack} onPerson={onPerson} onGone={onGone} adding={adding} refreshing={groups.refreshing} refresh={() => void groups.refresh()} />;
  }
  return (
    <View style={styles.fill}>
      <SugarPaper />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 60, paddingHorizontal: 20 }}>
        <View style={styles.narrow}>
          {onBack ? <MarkButton name="back" label="Back" onPress={onBack} style={{ marginLeft: -13 }} /> : <View style={{ height: space.lg }} />}
          {group ? <Invitation group={group} onDeclined={onGone} />
            : groups.status === 'loading' ? <Pencilled label="Finding the group" rows={4} height={110} />
            : <ProblemSlip error={groups.error ?? { kind: 'not-found' }} onAgain={() => void groups.refresh()} />}
        </View>
      </ScrollView>
    </View>
  );
}

function Inside({ group, onBack, onPerson, onGone, adding, refreshing, refresh }: PageProps & {
  group: GroupSummary; onGone: () => void; adding: boolean; refreshing: boolean; refresh: () => void;
}) {
  useLive(true);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { scale, large } = useWordSize();
  const [width, setWidth] = useState(0);
  const people = usePeople(group.id);
  const waiting = (useGroupMembers(group.id).data ?? []).filter((one) => one.role === 'invited').map((one) => firstName(one.person.displayName));
  const [open, setOpen] = useState<'add' | 'people' | 'invite' | null>(adding ? 'add' : null);
  const [toast, setToast] = useState<ToastWords | null>(null);
  const [now] = useState(() => new Date());
  const gone = useCallback((key: number) => setToast((was) => (was?.key === key ? null : was)), []);
  const close = () => {
    setOpen(null);
    // Not again when it is come back to.
    if (adding) router.setParams({ add: undefined });
  };
  const added = (list: Added) => {
    close();
    // With nothing on it there is nothing to see here yet: straight to its first thing.
    if (list.empty) return router.push(`${listPath(list.listId)}?write=1`);
    setToast({
      key: toastKey(), title: list.title, line: canSee(people.others), tile: { listId: list.listId, title: list.title },
      action: { label: 'Undo', spoken: `Take ${list.title} out again`, onPress: () => void groupListActions.takeOut(group.id, list.listId) },
    });
  };

  const edge = width > 0 && width < 360 ? 16 : 20;
  const two = width >= TWO && scale < 1.4;
  const across = Math.min(width - edge * 2, 760);
  // Never bigger than the drawings are made for, and by the side of its words until those are very large.
  const half = Math.min(300, Math.floor((across - GAP) / 2));
  const size: CardSize = two
    ? { width: half, height: Math.round(half * 0.755), under: true }
    : large && scale > 1.5 ? { width: Math.min(260, across), height: Math.round(Math.min(260, across) * 0.755), under: true }
    : { width: width < 360 ? 128 : 152, height: width < 360 ? 97 : 115, under: false };
  // The newest first.
  const lists = [...group.lists].reverse();

  return (
    <View style={styles.fill} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <SugarPaper />
      {width === 0 ? null : (
        <ScrollView
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.pencil} />}
          contentContainerStyle={{ paddingTop: insets.top + (onBack ? 8 : space.lg), paddingBottom: insets.bottom + 96 }}>
          <View style={[styles.column, two && { maxWidth: 760 + edge * 2 }]}>
            <View style={[styles.header, { paddingLeft: onBack ? 6 : edge, paddingRight: edge - 6 }]}>
              {onBack ? <MarkButton name="back" label="Back" onPress={onBack} /> : null}
              <Text maxFontSizeMultiplier={PLAIN} accessibilityRole="header" numberOfLines={large ? undefined : 3} style={styles.name}>{group.name}</Text>
              <Pressable
                accessibilityRole="button" accessibilityLabel={`Who is in this group. ${people.line}`}
                onPress={() => { haptic.tap(); setOpen('people'); }} style={({ pressed }) => [styles.faces, { opacity: pressed ? 0.6 : 1 }]}>
                {people.company ? <Faces company={people.company} size={34} /> : <View style={{ width: 34, height: 34 }} />}
              </Pressable>
            </View>
            <View style={{ paddingHorizontal: edge, paddingBottom: space.sm, paddingTop: 6 }}>
              <WideButton label="Add a list" plus onPress={() => setOpen('add')} />
              {people.company && people.count === 1 ? (
                <View style={styles.alone}>
                  <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>{waiting.length ? waitingFor(waiting) : 'Just you so far.'}</Text>
                  {waiting.length ? null : <TextButton label="Ask a friend in" onPress={() => setOpen('invite')} />}
                </View>
              ) : null}
            </View>
            {lists.length === 0 ? (
              <Text maxFontSizeMultiplier={PLAIN} style={[styles.text, styles.none, { paddingHorizontal: edge }]}>
                No lists yet. Start one here, or share one of yours: once it’s in, any of you can tick things off for everyone and leave comments.
              </Text>
            ) : null}
            <View style={size.under ? [styles.grid, { paddingHorizontal: edge }, !two && { flexDirection: 'column' }] : undefined}>
              {lists.map((list) => <ListCard key={list.listId} groupId={group.id} list={list} myId={people.myId} now={now} size={size} edge={edge} />)}
            </View>
            {/* The year goes under the lists all year round: each of these draws in its own season. */}
            {lists.length ? (
              <View style={{ paddingHorizontal: edge }}>
                <GroupYear group={group} where="over" />
                <GroupYear group={group} where="under" />
              </View>
            ) : null}
          </View>
        </ScrollView>
      )}
      {toast ? <Toast key={toast.key} words={toast} bottom={insets.bottom + 14} onGone={gone} /> : null}
      {open === 'add' ? <AddList group={group} onClose={close} onAdded={added} /> : null}
      {open === 'people' || open === 'invite' ? <PeoplePanel group={group} inviting={open === 'invite'} onClose={close} onPerson={onPerson} onGone={onGone} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
  narrow: { width: '100%', maxWidth: 520, alignSelf: 'center' },
  column: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 52 },
  name: { flex: 1, minWidth: 0, fontFamily: font.inter.bold, fontSize: 26, lineHeight: 32, letterSpacing: -1, color: colors.ink },
  faces: { minWidth: minTouch, minHeight: minTouch, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  alone: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md, marginTop: 6 },
  text: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: '#55514A' },
  none: { paddingTop: space.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 34, paddingTop: space.lg },
});
