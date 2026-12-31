import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ruleText, titleById, TITLES } from '@/core/rewards';
import type { BackendError } from '@/services/backend/types';
import { useMyAvatar, useMyTitle } from '@/state/myLook';
import { useRewards } from '@/state/rewards';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';
import { LiveView } from '@/ui/a11y/Live';
import { PLAIN } from '@/ui/a11y/textScale';

import { Avatar } from '../avatars';
import { NameTape } from '../rewards/NameTape';
import { useWear } from '../rewards/wear';
import { Entry, Sheet } from '../sheets/Sheet';
import { Sketch } from '../sketch/Sketch';
import { PencilTick, ProblemLine, useBack } from '../social/bits';
import { useLarger } from '../shell/larger';
import { colors, minTouch, space } from '../tokens';

/** A needle-case of name tapes: pick one and it is sewn to your card. */
export function TitlesSheet() {
  const close = useBack('/me');
  const mine = useRewards((state) => state.titles);
  const worn = useMyTitle();
  const avatar = useMyAvatar();
  const name = useSession((state) => state.profile?.displayName?.trim());
  const wear = useWear();
  const { big, lines } = useLarger();
  const [problem, setProblem] = useState<BackendError | null>(null);
  const [yours, locked] = useMemo(() => {
    const have = new Set(mine);
    return [TITLES.filter(({ id }) => have.has(id)), TITLES.filter(({ id }) => !have.has(id))];
  }, [mine]);
  return (
    <Sheet eyebrow="Sewn to your card" title="Your title" closeLabel="Done" onClose={close}>
      <Entry>
        <LiveView style={[styles.preview, big && styles.previewTall]} arrives={false} accessible accessibilityLabel={`Your title is ${titleById(worn)?.name ?? ''}`}>
          <Avatar id={avatar} size={62} ring />
          <View style={big ? styles.previewUnder : styles.previewText}>
            <Text style={styles.name} numberOfLines={lines(1)} maxFontSizeMultiplier={PLAIN}>{name || 'You'}</Text>
            <NameTape id={worn} size={17} sewn />
          </View>
        </LiveView>
        <Text style={styles.note}>Shown under your name, wherever people can see it.</Text>
        <ProblemLine error={problem} />
      </Entry>
      <Entry label={`Yours, ${yours.length}`}>
        <View accessibilityRole="radiogroup" style={styles.list}>
          {yours.map(({ id, name: title, rule }) => {
            const on = id === worn;
            return (
              <Pressable
                key={id}
                accessibilityRole="radio"
                aria-checked={on}
                accessibilityLabel={title}
                onPress={async () => {
                  if (!on) setProblem(await wear({ kind: 'title', id }));
                }}
                style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
                <View style={styles.box}>
                  <Sketch mark="ring" seed={title.length} color={colors.ink} strokeWidth={1.4} />
                  {on ? <PencilTick size={26} /> : null}
                </View>
                <View style={styles.rowText}>
                  <NameTape id={id} size={16} />
                  <Text style={styles.small}>{ruleText(rule)}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </Entry>
      {locked.length > 0 ? (
        <Entry label={`Still to come, ${locked.length}`}>
          <View style={styles.list}>
            {locked.map(({ id, name: title, rule }) => (
              <View key={id} style={styles.lockedRow} accessible accessibilityLabel={`${title}. ${ruleText(rule)}`}>
                <View style={styles.blank}><Text style={styles.blankText} maxFontSizeMultiplier={PLAIN}>{title}</Text></View>
                <Text style={styles.small}>{ruleText(rule)}</Text>
              </View>
            ))}
          </View>
        </Entry>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  preview: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: '#F6E8C6', borderRadius: 9, paddingVertical: 14, paddingHorizontal: space.lg, boxShadow: '1px 4px 9px rgba(60,46,16,0.2)' },
  // Larger: the words go under the picture.
  previewTall: { flexDirection: 'column', alignItems: 'flex-start' },
  previewUnder: { alignSelf: 'stretch', gap: 5, paddingLeft: 3 },
  previewText: { flex: 1, minWidth: 0, gap: 5, paddingLeft: 3 },
  name: { fontFamily: font.caveat.bold, fontSize: 27, lineHeight: 31, color: '#1F3F7A' },
  note: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil, marginTop: space.md },
  list: { gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 58, marginLeft: -2 },
  box: { width: 24, height: 24 },
  rowText: { flex: 1, minWidth: 0, gap: 3 },
  small: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 19, color: colors.pencil },
  lockedRow: { minHeight: minTouch, paddingVertical: 6, gap: 4 },
  blank: { alignSelf: 'flex-start', maxWidth: '100%', borderWidth: 1.4, borderStyle: 'dashed', borderColor: '#B7AF9B', backgroundColor: '#F3EFE4', paddingHorizontal: 13, paddingVertical: 4 },
  blankText: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 21, color: '#5E594F' },
});
