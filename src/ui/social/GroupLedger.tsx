import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Item } from '@/core';
import { dayMonthYear } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import type { GroupProgress } from '@/services/backend/types';
import { useSession } from '@/state/session';
import { groupActions, useGroupProgress, useGroups, type GroupProgressResource } from '@/state/social';
import { useCollection } from '@/state/useList';
import { font } from '@/theme/fonts';

import { Avatar } from '../avatars/Avatar';
import { useLayout } from '../layout';
import { Chip } from '../sheets/Chip';
import { openOnList } from '../shell/openOnList';
import { ConfirmSlip } from '../sheets/ConfirmSlip';
import { InkButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { colors, minTouch, space } from '../tokens';
import { BackButton, Pencilled, PencilTick, ProblemLine, ProblemSlip, Stuck, SugarPaper, useAct, useBack } from './bits';
import { useLinked } from './GroupListRow';
import { LedgerLine, LedgerTitle } from './ledger';
import { page } from './look';
import { groupPath } from './paths';
import { firstName, tallyLine } from './words';

/** One of a group's lists, item by item: who ticked each one, and when. */
export function GroupLedger({ groupId, listId }: { groupId: string; listId: string }) {
  const insets = useSafeAreaInsets();
  const back = useBack(groupPath(groupId));
  const progress = useGroupProgress(groupId, listId);
  if (progress.data) return <Ledger resource={progress} data={progress.data} onBack={back} />;
  return (
    <View style={styles.fill}>
      <SugarPaper />
      <View style={[styles.lone, { paddingTop: insets.top + space.md }]}>
        <BackButton onPress={back} />
        <View style={{ marginTop: space.xl }}>
          {progress.error ? <ProblemSlip error={progress.error} onAgain={() => void progress.refresh()} /> : <Pencilled label="Finding everyone’s ticks" rows={6} height={58} />}
        </View>
      </View>
    </View>
  );
}

function Ledger({ resource, data, onBack }: { resource: GroupProgressResource; data: GroupProgress; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { size, width } = useLayout();
  const myId = useSession((state) => state.profile?.id) ?? '';
  const groupName = useGroups().data?.find((one) => one.id === data.groupId)?.name ?? 'the group';
  const linked = useLinked(data.groupId, data.list.id);
  const own = useCollection(data.list.id);
  const { busy, problem, run } = useAct();
  /** 'all', 'todo' or a member's id. */
  const [show, setShow] = useState('all');
  const [undoing, setUndoing] = useState<Item | null>(null);
  const [linking, setLinking] = useState(false);
  const { items, wording } = data.list;
  const done = Object.keys(data.ticks).length;
  const shown = useMemo(
    () => items.filter((item) => show === 'all' || (show === 'todo' ? !data.ticks[item.id] : data.ticks[item.id]?.by?.id === show)),
    [items, data.ticks, show],
  );
  const chips = [
    { id: 'all', label: 'Everything' }, { id: 'todo', label: wording.todo.charAt(0).toUpperCase() + wording.todo.slice(1) },
    ...data.tally.filter((one) => one.count > 0).map(({ person }) => ({ id: person.id, label: person.id === myId ? 'You' : firstName(person.displayName) })),
  ];
  const press = (item: Item) => {
    const tick = data.ticks[item.id];
    if (tick && tick.by?.id !== myId) {
      setUndoing(item);
      return;
    }
    void run(() => resource.setTick(item.id, !tick)).then((result) => result?.ok && (tick ? haptic.warned() : haptic.ticked()));
  };
  const regular = size === 'regular';
  const summary = (
    <View style={{ marginTop: regular ? space.lg : 0 }}>
      <LedgerTitle title={data.list.title} under={`${done} of ${items.length} ${wording.done}, in ${groupName}`} />
      <Text style={styles.tally}>{tallyLine(data.tally.map(({ person, count }) => ({ id: person.id, name: person.displayName, count })), myId)}</Text>
      {linked ? (
        <InkButton label="Open the list" onPress={() => openOnList(data.list.id)} style={{ marginTop: space.md }} />
      ) : own ? (
        linking ? (
          <View style={{ marginTop: space.md }}>
            <ConfirmSlip
              tone="offer" question={`Join your ${own.title} to the group’s?`}
              consequence="Your ticks are added to the group’s, and theirs to yours, and stay in step from then on. Your notes and ratings stay yours alone."
              confirmLabel="Join them up" cancelLabel="Keep apart" onCancel={() => setLinking(false)}
              onConfirm={() => {
                setLinking(false);
                void run(() => groupActions.setVisibility(data.list.id, 'group', data.groupId));
              }}
            />
          </View>
        ) : (
          <Stuck style={{ marginTop: space.lg }}>
            <Text style={styles.text}>You also keep {own.title} by yourself. The two are separate: ticks here don’t touch yours.</Text>
            <InkButton label="Join mine to the group’s" onPress={() => setLinking(true)} style={{ marginTop: space.md }} />
          </Stuck>
        )
      ) : null}
      <ProblemLine error={problem} />
      <View style={styles.chips}>
        {chips.map((chip) => <Chip key={chip.id} label={chip.label} on={show === chip.id} onPress={() => setShow(chip.id)} />)}
      </View>
    </View>
  );
  return (
    <View style={styles.fill}>
      <SugarPaper />
      <View style={regular ? styles.split : styles.fill}>
        {regular ? (
          <View style={{ width: Math.min(400, width * 0.42), paddingLeft: 32, paddingRight: space.xl, paddingTop: insets.top + space.lg }}>
            <BackButton onPress={onBack} />
            {summary}
          </View>
        ) : null}
        <FlatList
          data={shown}
          keyExtractor={(item) => item.id}
          extraData={[data.ticks, undoing, busy]}
          initialNumToRender={14}
          windowSize={7}
          refreshing={resource.refreshing}
          onRefresh={() => void resource.refresh()}
          style={styles.fill}
          contentContainerStyle={[styles.table, regular ? { paddingTop: insets.top + space.xl, paddingRight: 32 } : { paddingTop: insets.top + space.md, paddingHorizontal: 20 }, { paddingBottom: insets.bottom + 72 }]}
          ListHeaderComponent={regular ? undefined : <><BackButton onPress={onBack} />{summary}</>}
          ListEmptyComponent={<Stuck tape={false}><Text style={styles.text}>{show === 'todo' ? 'All of it, done.' : 'Nothing here yet.'}</Text></Stuck>}
          renderItem={({ item, index }) => {
            const tick = data.ticks[item.id];
            const by = tick ? (tick.by ? (tick.by.id === myId ? 'You' : firstName(tick.by.displayName)) : 'Someone') : null;
            return (
              <>
                <LedgerLine
                  title={item.title}
                  subtitle={tick ? `${by}, ${dayMonthYear(tick.at)}` : item.subtitle}
                  first={index === 0}
                  last={index === shown.length - 1}
                  left={
                    <Pressable
                      accessibilityRole="checkbox"
                      aria-checked={Boolean(tick)}
                      accessibilityLabel={`${item.title}. ${by ? `Ticked by ${by}` : wording.todo}`}
                      onPress={() => press(item)}
                      style={({ pressed }) => [styles.box, { opacity: pressed ? 0.5 : 1 }]}>
                      <Sketch mark="box" color={colors.ink} strokeWidth={1.3} seed={(index % 9) + 1} style={styles.square} />
                      {tick ? <PencilTick size={26} /> : null}
                    </Pressable>
                  }
                  right={tick ? <Avatar id={tick.by?.avatarId} size={34} style={{ opacity: tick.by ? 1 : 0.35 }} /> : <View />}
                />
                {undoing?.id === item.id ? (
                  <View style={{ marginVertical: space.sm }}>
                    <ConfirmSlip
                      question={`Undo ${by === 'Someone' ? 'this' : `${by}’s`} tick?`}
                      consequence={`${item.title} goes back to “${wording.todo}” for everyone in the group.`}
                      confirmLabel="Undo it" cancelLabel="Leave it" onCancel={() => setUndoing(null)}
                      onConfirm={() => {
                        setUndoing(null);
                        void run(() => resource.setTick(item.id, false)).then((result) => result?.ok && haptic.warned());
                      }}
                    />
                  </View>
                ) : null}
              </>
            );
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  split: { flex: 1, flexDirection: 'row' },
  lone: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 20 },
  table: { width: '100%', maxWidth: 720, alignSelf: 'center' },
  tally: { fontFamily: font.inter.medium, fontSize: 15.5, lineHeight: 22, color: colors.ink },
  text: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: page.pencil },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -space.sm, marginTop: space.sm },
  box: { width: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
  square: { left: 9, right: 9, top: 9, bottom: 9 },
});
