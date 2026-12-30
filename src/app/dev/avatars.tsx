// Development only: the printer's proof sheet for the avatars. Every drawing at
// three sizes, inked and as a bare block, with its name and how it is come by.
//   /dev/avatars                 the proofs
//   /dev/avatars?view=pegs       all of them at 40 pt, as a friends list would show them
//   /dev/avatars?view=posters    all of them at 240 pt
//   /dev/avatars?only=fox-in-wellies,toad-with-umbrella   just those
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AVATARS, DEFAULT_AVATAR, ruleText, type AvatarUnlock } from '@/core/rewards';
import { font } from '@/theme/fonts';
import { Avatar } from '@/ui/avatars';
import { useLayout } from '@/ui/layout';
import { colors, minTouch, space } from '@/ui/tokens';

const VIEWS = [
  { id: 'proofs', label: 'Proofs' },
  { id: 'pegs', label: 'At 40 pt' },
  { id: 'posters', label: 'At 240 pt' },
] as const;
type ViewId = (typeof VIEWS)[number]['id'];

export default function Avatars() {
  return __DEV__ ? <AvatarProofSheet /> : <Redirect href="/" />;
}

function AvatarProofSheet() {
  const params = useLocalSearchParams<{ view?: string; only?: string }>();
  const router = useRouter();
  const { gutter, width, size } = useLayout();
  const view: ViewId = VIEWS.find((entry) => entry.id === params.view)?.id ?? 'proofs';
  const only = params.only?.split(',').filter(Boolean);
  const shown = only?.length ? AVATARS.filter((avatar) => only.includes(avatar.id)) : AVATARS;
  const columns = size === 'regular' && width >= 780 ? 2 : 1;
  const cardWidth = (Math.min(width, 1180) - gutter * 2 - (columns - 1) * space.xl) / columns;

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={[styles.sheet, { paddingHorizontal: gutter }]}>
        <Text style={styles.kicker}>Proof sheet · dev only</Text>
        <Text style={styles.title} accessibilityRole="header">
          {shown.length} animals, each with a hobby
        </Text>
        <Text style={styles.lede}>
          Printed in two or three inks on a punched paper roundel. The grey ones are the same blocks before
          any ink has touched them, which is how an avatar looks until it is earned.
        </Text>
        <View style={styles.tabs} accessibilityRole="tablist">
          {VIEWS.map((entry) => (
            <Pressable
              key={entry.id}
              accessibilityRole="tab"
              aria-selected={entry.id === view}
              onPress={() => router.setParams({ view: entry.id })}
              style={[styles.tab, entry.id === view && styles.tabOn]}>
              <Text style={styles.tabText}>{entry.label}</Text>
            </Pressable>
          ))}
        </View>

        {view === 'pegs' ? (
          <View style={styles.pegs}>
            {shown.map((avatar) => (
              <View key={avatar.id} style={styles.peg}>
                <Avatar id={avatar.id} size={40} />
                <Avatar id={avatar.id} size={40} locked />
                <Text style={styles.pegName} numberOfLines={2}>
                  {avatar.name}
                </Text>
              </View>
            ))}
            <View style={styles.peg}>
              <Avatar id="no-such-animal" size={40} ring />
              <Text style={styles.pegName}>An unknown id</Text>
            </View>
          </View>
        ) : null}

        {view === 'posters' ? (
          <View style={styles.posters}>
            {shown.map((avatar) => (
              <View key={avatar.id} style={styles.poster}>
                <Avatar id={avatar.id} size={240} />
                <Text style={styles.name}>{avatar.name}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {view === 'proofs' ? (
          <View style={styles.proofs}>
            {shown.map((avatar, index) => (
              <Proof key={avatar.id} avatar={avatar} number={index + 1} width={cardWidth} />
            ))}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Proof({ avatar, number, width }: { avatar: AvatarUnlock; number: number; width: number }) {
  const big = Math.min(104, Math.floor((width - 48 * 2 - space.md * 3) / 2));
  return (
    <View style={[styles.proof, { width }]}>
      <View style={styles.row}>
        <Avatar id={avatar.id} size={big} />
        <Avatar id={avatar.id} size={big} locked />
        <View style={styles.smalls}>
          <View style={styles.row}>
            <Avatar id={avatar.id} size={48} ring />
            <Avatar id={avatar.id} size={48} locked ring />
          </View>
          <View style={[styles.row, styles.tiny]}>
            <Avatar id={avatar.id} size={28} />
            <Avatar id={avatar.id} size={28} locked />
          </View>
        </View>
      </View>
      <View style={styles.caption}>
        <Text style={styles.number}>{String(number).padStart(2, '0')}</Text>
        <View style={styles.words}>
          <Text style={styles.name}>
            {avatar.name}
            {avatar.id === DEFAULT_AVATAR ? <Text style={styles.note}> · the default</Text> : null}
          </Text>
          <Text style={styles.rule}>{ruleText(avatar.rule)}</Text>
          <Text style={styles.note}>
            {avatar.rarity} · {avatar.id}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  sheet: {
    paddingTop: space.xl,
    paddingBottom: space.xxxl,
    width: '100%',
    maxWidth: 1180,
    alignSelf: 'center',
  },
  kicker: {
    fontFamily: font.mono.medium,
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.pencil,
  },
  title: {
    fontFamily: font.inter.bold,
    fontSize: 28,
    lineHeight: 34,
    color: colors.ink,
    marginTop: space.xs,
  },
  lede: {
    fontFamily: font.inter.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.pencil,
    maxWidth: 560,
    marginTop: space.sm,
  },
  tabs: {
    flexDirection: 'row',
    gap: space.sm,
    marginTop: space.lg,
    marginBottom: space.xl,
  },
  tab: {
    minHeight: minTouch,
    paddingHorizontal: space.lg,
    justifyContent: 'center',
    borderRadius: 3,
    borderWidth: 1.5,
    borderColor: colors.ink,
  },
  tabOn: { backgroundColor: colors.highlighter },
  tabText: { fontFamily: font.inter.semibold, fontSize: 14, color: colors.ink },
  proofs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space.xl,
    rowGap: space.xl,
  },
  proof: {
    borderTopWidth: 1,
    borderTopColor: colors.rule,
    paddingTop: space.lg,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  smalls: { gap: space.md, alignItems: 'center' },
  tiny: { justifyContent: 'center' },
  caption: { flexDirection: 'row', gap: space.md, marginTop: space.md },
  number: {
    fontFamily: font.mono.bold,
    fontSize: 13,
    lineHeight: 22,
    color: colors.margin,
  },
  words: { flex: 1 },
  name: {
    fontFamily: font.inter.bold,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
  },
  rule: {
    fontFamily: font.inter.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.pencil,
  },
  note: {
    fontFamily: font.mono.regular,
    fontSize: 11,
    lineHeight: 18,
    color: colors.pencil,
  },
  pegs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space.lg,
    rowGap: space.xl,
  },
  peg: { width: 88, alignItems: 'center', gap: space.xs },
  pegName: {
    fontFamily: font.inter.medium,
    fontSize: 11,
    lineHeight: 14,
    color: colors.pencil,
    textAlign: 'center',
  },
  posters: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xl },
  poster: { alignItems: 'center', gap: space.sm },
});
