import { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { avatarById, AVATARS, ruleText } from '@/core/rewards';
import { haptic } from '@/forms/shared/haptics';
import type { BackendError } from '@/services/backend/types';
import { useMyAvatar } from '@/state/myLook';
import { useRewards } from '@/state/rewards';
import { font } from '@/theme/fonts';
import { LiveView } from '@/ui/a11y/Live';

import { Avatar } from '../avatars';
import { useLayout } from '../layout';
import { useWear } from '../rewards/wear';
import { EDGE, Entry, INDENT, Sheet } from '../sheets/Sheet';
import { ProblemLine, useBack } from '../social/bits';
import { useLarger } from '../shell/larger';
import { colors, space } from '../tokens';

/** Everybody who might sit for the photo on your card. */
export function AvatarSheet() {
  const close = useBack('/me');
  const mine = useRewards((state) => state.avatars);
  const worn = useMyAvatar();
  const wear = useWear();
  const { width } = useLayout();
  const [looking, setLooking] = useState<string | null>(null);
  const [problem, setProblem] = useState<BackendError | null>(null);

  const room = Math.min(width, 560) - INDENT - EDGE;
  const across = Math.max(3, Math.floor((room + 10) / 88));
  const cell = Math.floor((room - (across - 1) * 10) / across);
  const have = useMemo(() => new Set(mine), [mine]);
  const shown = avatarById(looking ?? worn) ?? avatarById(worn);
  const locked = shown ? !have.has(shown.id) : false;

  const pick = useCallback(
    async (id: string) => {
      setProblem(null);
      if (!have.has(id)) {
        haptic.tap();
        setLooking(id);
        return;
      }
      setLooking(null);
      setProblem(await wear({ kind: 'avatar', id }));
    },
    [have, wear],
  );
  const { big } = useLarger();
  const grid = (list: typeof AVATARS) => (
    <View style={styles.grid} accessibilityRole="radiogroup">
      {list.map(({ id, name, rule }) => (
        <Choice key={id} id={id} label={have.has(id) ? name : `Not yet yours. ${ruleText(rule)}`} size={cell} locked={!have.has(id)} on={id === worn} looking={id === looking} onPick={pick} />
      ))}
    </View>
  );
  return (
    <Sheet eyebrow="The picture on your profile" title="Your avatar" closeLabel="Done" onClose={close}>
      <Entry>
        <LiveView style={[styles.preview, big && styles.previewTall]} arrives={false}>
          {shown ? <Avatar id={shown.id} size={118} ring locked={locked} /> : null}
          <View style={big ? undefined : styles.previewText}>
            <Text style={styles.name}>{locked ? 'Not earned yet' : shown?.name}</Text>
            <Text style={styles.rule}>{shown ? (locked ? ruleText(shown.rule) : 'This is your picture now.') : ''}</Text>
          </View>
        </LiveView>
        <ProblemLine error={problem} />
      </Entry>
      <Entry label={`Yours, ${mine.length}`}>{grid(AVATARS.filter(({ id }) => have.has(id)))}</Entry>
      {mine.length < AVATARS.length ? (
        <Entry label={`Still to earn, ${AVATARS.length - mine.length}`}>
          <Text style={styles.note}>Tap one to see how to get it.</Text>
          {grid(AVATARS.filter(({ id }) => !have.has(id)))}
        </Entry>
      ) : null}
    </Sheet>
  );
}

const Choice = memo(function Choice({ id, label, size, locked, on, looking, onPick }: {
  id: string; label: string; size: number; locked: boolean; on: boolean; looking: boolean; onPick: (id: string) => void;
}) {
  return (
    <Pressable
      accessibilityRole={locked ? 'button' : 'radio'}
      aria-checked={locked ? undefined : on}
      accessibilityLabel={label}
      onPress={() => onPick(id)}
      style={({ pressed }) => ({ width: size, height: size, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <Avatar id={id} size={size} locked={locked} ring={on ? colors.highlighter : looking ? colors.ink : true} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  preview: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  // Larger: the words go under the picture.
  previewTall: { flexDirection: 'column', alignItems: 'flex-start' },
  previewText: { flex: 1, minWidth: 0 },
  name: { fontFamily: font.inter.bold, fontSize: 19, lineHeight: 25, letterSpacing: -0.3, color: colors.ink },
  rule: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: colors.pencil, marginTop: 2 },
  note: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil, marginTop: -6, marginBottom: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
