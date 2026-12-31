import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { InkButton, PencilButton } from '../sketch/buttons';
import { colors, minTouch, space } from '../tokens';
import type { HomeTab } from './homeStore';
import { ICONS } from './look';
import { startList } from './startList';

/** A tab with no list on it: what goes there, and how to begin. */
export function EmptyTab({ tab, width, allArchived }: { tab: HomeTab; width: number; allArchived: boolean }) {
  return tab === 'lookBack' ? <NoBucketLists width={width} allArchived={allArchived} /> : <NoErrands allArchived={allArchived} />;
}

function NoBucketLists({ width, allArchived }: { width: number; allArchived: boolean }) {
  const router = useRouter();
  const w = Math.min(width, 340);
  return (
    <View style={styles.all}>
      <Svg width={w} height={w * 0.44} viewBox="0 0 340 150" style={styles.picture}>
        <G transform="rotate(-5 92 78)">
          <Path d="M10 42H122Q124 50 132 50V106Q124 106 122 114H10Q8 106 0 106V50Q8 50 10 42Z" fill="#F6E9C9" {...line} />
          <Path d="M96 44V112" {...line} strokeDasharray="4 4" />
          <Path d="M16 62H78M16 76H62" {...line} strokeWidth={3} stroke="#A3162A" />
          <Path d="M16 94H48" {...line} />
        </G>
        <Circle cx={186} cy={78} r={42} fill="#A3162A" {...line} />
        <Circle cx={186} cy={78} r={34} fill="none" stroke="#F6E9C9" strokeWidth={1.6} />
        <Path d="M172 62H194L191 97H175ZM194 69Q204 69 203 78Q202 87 193 87M173 71H193" fill="none" stroke="#F6E9C9" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />
        <G transform="rotate(5 284 76)">
          <Rect x={246} y={28} width={82} height={96} rx={3} fill="#D5E6E2" {...line} />
          <Path d="M246 92L268 62L284 82L297 68L328 100V121Q328 124 325 124H249Q246 124 246 121Z" fill="#7FA38F" {...line} />
          <Circle cx={308} cy={50} r={8} fill={colors.highlighter} {...line} />
        </G>
      </Svg>
      <Text accessibilityRole="header" maxFontSizeMultiplier={PLAIN} style={styles.title}>
        {allArchived ? 'All archived' : 'What have you always meant\u00a0to\u00a0do?'}
      </Text>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>
        {allArchived
          ? 'Every bucket list you have is archived. Restore one below, or start another.'
          : 'Films to see, pubs to try, places to swim. Each list gets a look of its own, and remembers what you did and when.'}
      </Text>
      <InkButton label="Make a bucket list" onPress={() => startList('lookBack')} style={styles.button} />
      <PencilButton label="Choose a ready-made one" onPress={() => router.navigate('/discover')} style={styles.button} />
      <PencilButton label="Bring in a spreadsheet" onPress={() => router.push('/import' as never)} style={styles.button} />
    </View>
  );
}

/** Each starts a list with that name, which says what sort it is. */
const STARTS = ['Shopping', 'Jobs round the house', 'Packing', 'Presents to buy'] as const;

function NoErrands({ allArchived }: { allArchived: boolean }) {
  return (
    <View style={styles.all}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={PLAIN} style={styles.title}>
        {allArchived ? 'All archived' : 'What needs doing?'}
      </Text>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>
        {allArchived
          ? 'Every errands list you have is archived. Restore one below, or start another.'
          : 'Things to get done and forget about. Tick them off right here, without opening\u00a0the\u00a0list.'}
      </Text>
      <View style={styles.pad}>
        <View style={styles.gum} />
        {STARTS.map((name) => <Start key={name} label={name} onPress={() => startList('errands', name)} />)}
        <Start label="Something else" onPress={() => startList('errands')} />
      </View>
    </View>
  );
}

function Start({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label === 'Something else' ? 'Start another errands list' : `Start a list: ${label}`}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.start, pressed && styles.pressed]}>
      <Svg width={20} height={20} viewBox="0 0 24 24">
        <Path d={ICONS.plus} stroke={colors.ink} strokeWidth={2.4} strokeLinecap="round" />
      </Svg>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.startText}>{label}</Text>
    </Pressable>
  );
}

const line = { stroke: '#4A443A', strokeWidth: 1.4, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

const styles = StyleSheet.create({
  all: { alignItems: 'center', paddingTop: space.xl, paddingBottom: space.xxl },
  picture: { overflow: 'visible', marginBottom: space.xl },
  title: { fontFamily: font.inter.bold, fontSize: 23, lineHeight: 29, letterSpacing: -0.7, color: colors.ink, textAlign: 'center' },
  text: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 24, color: colors.pencil, textAlign: 'center', maxWidth: 340, marginTop: space.sm, marginBottom: space.xl },
  button: { width: '100%', maxWidth: 340, marginBottom: space.md },
  pad: {
    alignSelf: 'stretch',
    maxWidth: 400,
    width: '100%',
    marginHorizontal: 'auto',
    paddingTop: 9,
    paddingBottom: 4,
    backgroundColor: '#FFFDF6',
    borderRadius: 3,
    boxShadow: '0px 0px 0px 0.5px rgba(80,60,20,0.12), 2px 3px 0px -1px #F1ECDD, 2px 4px 0px -1px #D9D1BC, 3px 9px 15px rgba(60,45,15,0.2)',
  },
  gum: { position: 'absolute', left: 0, right: 0, top: 0, height: 9, backgroundColor: colors.tickGreen, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  start: { minHeight: Math.max(52, minTouch), flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: space.lg, borderBottomWidth: 1, borderBottomColor: colors.rule },
  pressed: { backgroundColor: colors.paper },
  startText: { flexShrink: 1, fontFamily: font.inter.semibold, fontSize: 17, lineHeight: 23, color: colors.ink },
});
