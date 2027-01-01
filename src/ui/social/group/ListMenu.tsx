import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { hasMap } from '@/maps/kind';
import { haptic } from '@/forms/shared/haptics';
import { groupListActions, useGroups } from '@/state/social';
import type { ListState } from '@/state/useList';
import { font } from '@/theme/fonts';

import { PLAIN } from '../../a11y/textScale';
import { useListViews } from '../../listviews/useListViews';
import { ConfirmSlip } from '../../sheets/ConfirmSlip';
import { TextButton } from '../../sketch/buttons';
import { colors, space } from '../../tokens';
import { ProblemLine, useAct } from '../bits';
import { useOpenGroup } from '../paths';
import { LinkCard } from './LinkCard';
import { Mark, Rise } from './pieces';
import { usePeople } from './people';
import { showAs } from './view';

/** What else there is to a group's list: whose it goes with, its other pages, and taking it out. */
export function ListMenu({ list, groupId, onClose }: { list: ListState; groupId: string; onClose: () => void }) {
  const openGroup = useOpenGroup();
  const { collection } = list;
  const { id, title } = collection;
  const group = useGroups().data?.find((one) => one.id === groupId);
  const summary = group?.lists.find((one) => one.listId === id);
  const people = usePeople(groupId);
  const views = useListViews(id, 'list', hasMap({ id, items: list.items })).filter((view) => view.id !== 'list');
  const [asking, setAsking] = useState(false);
  const { busy, problem, run } = useAct();
  const go = (to: () => void) => () => {
    onClose();
    to();
  };
  if (asking) {
    return (
      <Rise title={title} onClose={onClose}>
        <ConfirmSlip
          question={`Take ${title} out of ${group?.name ?? 'the group'}?`}
          consequence={`It goes for everyone${people.count > 1 ? ' in the group' : ''}, with its ticks and its comments, and can’t be got back. Lists of your own stay as they are, with everything ticked so far.`}
          confirmLabel={busy ? 'Taking it out…' : 'Take it out'} cancelLabel="Leave it" onCancel={() => setAsking(false)}
          onConfirm={() => void run(() => groupListActions.takeOut(groupId, id)).then((result) => {
            if (!result?.ok) return;
            onClose();
            openGroup(groupId);
          })}
        />
        <ProblemLine error={problem} />
      </Rise>
    );
  }
  return (
    <Rise title={title} onClose={onClose}>
      <Go label={group ? `Open ${group.name}` : 'Open the group'} note={people.line} first onPress={go(() => openGroup(groupId))} />
      {collection.formId === 'plain' ? <Go label="See it as a plain list" onPress={go(() => showAs(id, 'dressed'))} /> : null}
      {views.map((view) => <Go key={view.id} label={view.label} onPress={go(view.onPress)} />)}
      <Text maxFontSizeMultiplier={PLAIN} accessibilityRole="header" style={styles.title}>Your own list</Text>
      <LinkCard groupId={groupId} listId={id} onLeave={onClose} />
      {summary?.canTakeOut ? (
        <View style={styles.out}><TextButton label="Take it out of the group" destructive onPress={() => setAsking(true)} /></View>
      ) : null}
    </Rise>
  );
}

export function Go({ label, note, first = false, onPress }: { label: string; note?: string; first?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={note ? `${label}. ${note}` : label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.go, first && { borderTopWidth: 0 }, { opacity: pressed ? 0.55 : 1 }]}>
      <View style={{ flex: 1 }}>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.label}>{label}</Text>
        {note ? <Text maxFontSizeMultiplier={PLAIN} style={styles.note}>{note}</Text> : null}
      </View>
      <Mark name="on" size={18} colour={colors.pencil} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: font.inter.bold, fontSize: 17, lineHeight: 23, letterSpacing: -0.3, color: colors.ink, marginTop: space.lg, marginBottom: 4 },
  out: { marginTop: space.md, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.rule },
  go: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.rule },
  label: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  note: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 19, color: colors.pencil },
});
