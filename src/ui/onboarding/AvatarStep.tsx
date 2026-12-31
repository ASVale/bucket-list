import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AVATARS } from '@/core/rewards/catalogue/avatars';
import { haptic } from '@/forms/shared/haptics';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';
import { grown, PLAIN } from '@/ui/a11y/textScale';

import { Avatar } from '../avatars';
import { useLayout } from '../layout';
import { InkButton, TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { pathTo, useFlow } from './flow';
import { pageWidth, Problem, StepPage, usePagePad } from './StepPage';
import { generalProblem } from './words';
import { Lined } from '../Lined';

const FREE = AVATARS.filter((avatar) => avatar.rule.by === 'free');
const EARNED = AVATARS.filter((avatar) => avatar.rule.by !== 'free');
const TEASED = 6;
const GAP = 10;

/** A postage stamp's edge: round bites all the way round. */
function stampPath(width: number, height: number): string {
  const across = Math.round(width / 9);
  const down = Math.round(height / 9);
  const [x, y] = [width / across, height / down];
  const bite = (step: number) => Math.min(step, 9) * 0.29;
  let d = 'M0 0';
  for (let i = 0; i < across; i++) d += `h${x / 2 - bite(x)}a${bite(x)} ${bite(x)} 0 0 0 ${bite(x) * 2} 0h${x / 2 - bite(x)}`;
  for (let i = 0; i < down; i++) d += `v${y / 2 - bite(y)}a${bite(y)} ${bite(y)} 0 0 0 0 ${bite(y) * 2}v${y / 2 - bite(y)}`;
  for (let i = 0; i < across; i++) d += `h${bite(x) - x / 2}a${bite(x)} ${bite(x)} 0 0 0 ${-bite(x) * 2} 0h${bite(x) - x / 2}`;
  for (let i = 0; i < down; i++) d += `v${bite(y) - y / 2}a${bite(y)} ${bite(y)} 0 0 0 0 ${-bite(y) * 2}v${bite(y) - y / 2}`;
  return `${d}Z`;
}

export function AvatarStep() {
  const router = useRouter();
  const layout = useLayout();
  const pad = usePagePad();
  const saved = useSession((state) => state.profile?.avatarId ?? null);
  const chosen = useFlow((state) => state.avatarId) ?? saved;
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const inner = (layout.size === 'regular' ? pageWidth(layout) : layout.width) - pad * 2;
  // Fewer to a row when the names under them are bigger.
  const big = grown(useWindowDimensions().fontScale, PLAIN);
  const columns = inner / big >= 400 ? 4 : inner / big >= 270 ? 3 : 2;
  const width = Math.floor((inner - GAP * (columns - 1)) / columns);
  const height = Math.round(width * 1.24 + (big - 1) * 48);

  const next = async () => {
    if (saving || !chosen) return;
    setSaving(true);
    setProblem(null);
    const result = await useSession.getState().chooseAvatar(chosen);
    setSaving(false);
    if (result.ok) router.push(pathTo('interests'));
    else setProblem(generalProblem(result.error));
  };
  const skip = () => {
    useFlow.setState({ avatarId: null });
    useSession.getState().finishStep('avatar');
    router.push(pathTo('interests'));
  };

  return (
    <StepPage
      heading="Pick a stamp for it"
      lead="These eight are yours to choose from. Change it whenever you like."
      footer={
        <View>
          {problem ? <Problem>{problem}</Problem> : null}
          {chosen ? (
            <InkButton label={saving ? 'Sticking it down…' : 'Stick it down'} onPress={() => void next()} />
          ) : (
            <TextButton label="Leave it blank for now" onPress={skip} style={styles.skip} />
          )}
        </View>
      }>
      <View style={styles.sheet} accessibilityRole="radiogroup">
        {FREE.map((avatar, index) => {
          const on = avatar.id === chosen;
          return (
            <Pressable
              key={avatar.id}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={avatar.name}
              onPress={() => {
                haptic.slam();
                useFlow.setState({ avatarId: avatar.id });
              }}
              style={({ pressed }) => ({
                width,
                height,
                transform: [{ scale: pressed ? 0.94 : 1 }, { rotate: `${on ? 0 : ((index * 5) % 3) - 1}deg` }],
              })}>
              <Svg width={width + 4} height={height + 6} style={styles.paper}>
                {on ? (
                  <Path d={stampPath(width, height)} fill="#F1ECDD" stroke="#CFC6AF" strokeWidth={1} strokeDasharray="3 4" />
                ) : (
                  <>
                    <Path d={stampPath(width, height)} fill="#3C2814" opacity={0.2} transform="translate(1.5 3)" />
                    <Path d={stampPath(width, height)} fill="#FFFFFF" stroke="#E0D8C4" strokeWidth={0.8} />
                  </>
                )}
              </Svg>
              <View style={[styles.face, on && { opacity: 0.2 }]}>
                <Avatar id={avatar.id} size={Math.round(width * 0.72)} />
              </View>
              <Lined style={[styles.name, on && styles.gone]} numberOfLines={2}>
                {on ? 'yours' : avatar.name}
              </Lined>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.tease} accessible accessibilityLabel={`${EARNED.length} more stamps are earned by ticking things off.`}>
        <View style={styles.row}>
          {EARNED.slice(0, TEASED).map((avatar, index) => (
            <Avatar
              key={avatar.id}
              id={avatar.id}
              size={46}
              locked
              ring
              style={{ marginLeft: index === 0 ? 0 : -9 }}
            />
          ))}
        </View>
        <Text style={styles.more}>{EARNED.length} more to earn</Text>
        <Text style={styles.how}>By ticking things off. None of them can be bought.</Text>
      </View>
    </StepPage>
  );
}

const styles = StyleSheet.create({
  sheet: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, justifyContent: 'center' },
  paper: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  face: { alignItems: 'center', paddingTop: '10%' },
  name: {
    flex: 1,
    fontFamily: font.inter.medium,
    fontSize: 11.5,
    lineHeight: 14,
    textAlign: 'center',
    textAlignVertical: 'center',
    color: colors.ink,
    paddingHorizontal: 8,
    marginTop: 4,
  },
  gone: { fontFamily: font.caveat.bold, fontSize: 17, lineHeight: 20, color: colors.tickGreen },
  skip: { alignSelf: 'center' },
  tease: { marginTop: space.xl, alignItems: 'flex-start' },
  row: { flexDirection: 'row' },
  more: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink, marginTop: space.sm },
  how: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: '#5E594F' },
});
