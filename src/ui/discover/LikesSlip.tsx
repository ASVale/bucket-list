import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { INTERESTS } from '@/core';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';

import { Chip } from '../sheets/Chip';
import { InkButton, PencilButton } from '../sketch/buttons';
import { ProblemLine, Stuck, useAct } from '../social/bits';
import { colors, space } from '../tokens';

/** Say what you like, without leaving Discover. */
export function LikesSlip({ mine, onClose }: { mine: readonly string[]; onClose: () => void }) {
  const [chosen, setChosen] = useState<readonly string[]>(mine);
  const { busy, problem, run } = useAct();
  const save = async () => {
    const result = await run(() => useSession.getState().updateProfile({ interests: [...chosen] }));
    if (result?.ok) onClose();
  };
  return (
    <Stuck style={{ marginTop: space.lg }}>
      <Text style={styles.title} accessibilityRole="header">What do you like?</Text>
      <Text style={styles.text}>This decides which lists we suggest, and which topics come first.</Text>
      <View style={styles.chips}>
        {INTERESTS.map(({ id, name }) => (
          <Chip
            key={id} label={name} on={chosen.includes(id)}
            onPress={() => setChosen((now) => (now.includes(id) ? now.filter((one) => one !== id) : [...now, id]))}
          />
        ))}
      </View>
      <ProblemLine error={problem} />
      <View style={styles.row}>
        <PencilButton label="Never mind" onPress={onClose} style={{ flexGrow: 1 }} />
        <InkButton label={busy ? 'Saving…' : 'Save'} onPress={() => void save()} style={{ flexGrow: 1 }} />
      </View>
    </Stuck>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 24, color: colors.ink },
  text: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: colors.pencil },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -space.sm, marginVertical: space.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
