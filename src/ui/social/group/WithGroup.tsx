import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import type { ItemView } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import type { ListState } from '@/state/useList';
import { font } from '@/theme/fonts';

import { PLAIN } from '../../a11y/textScale';
import { ConfirmSlip } from '../../sheets/ConfirmSlip';
import { Entry } from '../../sheets/Sheet';
import { openOnList } from '../../shell/openOnList';
import { TextButton } from '../../sketch/buttons';
import { colors } from '../../tokens';
import { useGroupOf } from './LinkCard';
import { tickedWith } from './words';

/** Whether a thing on a list of one's own was ticked by a group, and which of its lists did it. */
export const groupsTick = (list: ListState, item: ItemView): string | undefined =>
  item.status === 'done' ? list.tracker.entries[item.id]?.viaGroup : undefined;

/** On a list of one's own: it was a group that ticked this, and somebody who was not there can take it off. */
export function WithGroup({ list, item }: { list: ListState; item: ItemView }) {
  const via = groupsTick(list, item);
  const group = useGroupOf(via);
  const still = useStore((state) => (via ? Boolean(state.lists[via]) : false));
  const [asking, setAsking] = useState(false);
  if (!via) return null;
  const untick = () => {
    useStore.getState().untick(list.collection.id, item.id);
    haptic.warned();
  };
  return (
    <Entry label={tickedWith(group)}>
      {asking ? (
        <ConfirmSlip
          question="Take it off yours?" consequence="You’ll lose your rating of it here. The group’s stays ticked." confirmLabel="Take it off" cancelLabel="Keep it"
          onCancel={() => setAsking(false)} onConfirm={untick}
        />
      ) : (
        <>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>If you weren’t there, take it off yours. The group’s stays ticked.</Text>
          <TextButton label="Take it off mine" destructive onPress={() => (item.score === undefined ? untick() : setAsking(true))} />
          {still ? <TextButton label="See it on the group’s list" onPress={() => openOnList(via, item.id)} /> : null}
        </>
      )}
    </Entry>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: colors.pencil },
});
