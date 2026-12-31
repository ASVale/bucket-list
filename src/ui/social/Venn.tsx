import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { Overlap } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import type { PersonCard } from '@/services/backend/types';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Avatar } from '../avatars/Avatar';
import { roughRing } from '../sketch/paths';
import { colors } from '../tokens';
import { page } from './look';
import { firstName } from './words';

export type Region = keyof Overlap;

const W = 320;
const H = 196;
const R = 84;
const Y = 108;
const X1 = 112;
const X2 = W - X1;
const HALF = Math.sqrt(R * R - (X2 - X1) ** 2 / 4);
const MID = W / 2;

const AREA: Record<Exclude<Region, 'neither'>, string> = {
  onlyA: `M${MID} ${Y - HALF}A${R} ${R} 0 1 0 ${MID} ${Y + HALF}A${R} ${R} 0 0 1 ${MID} ${Y - HALF}Z`,
  both: `M${MID} ${Y - HALF}A${R} ${R} 0 0 1 ${MID} ${Y + HALF}A${R} ${R} 0 0 1 ${MID} ${Y - HALF}Z`,
  onlyB: `M${MID} ${Y - HALF}A${R} ${R} 0 1 1 ${MID} ${Y + HALF}A${R} ${R} 0 0 0 ${MID} ${Y - HALF}Z`,
};

/**
 * Two pencil rings that overlap: yours, theirs, and what is in both. Each part
 * is also the way to see just those, and is then coloured in with highlighter.
 */
export function Venn({ overlap, me, them, value, onChange, scale = 1 }: {
  overlap: Overlap; me: PersonCard | null; them: PersonCard; value: Region | null; onChange: (region: Region | null) => void; scale?: number;
}) {
  const name = firstName(them.displayName);
  const parts: { id: Exclude<Region, 'neither'>; left: number; label: string; spoken: string }[] = [
    { id: 'onlyA', left: 32, label: 'you', spoken: `${overlap.onlyA.length} only you have done` },
    { id: 'both', left: MID - 41, label: 'both', spoken: `${overlap.both.length} you have both done` },
    { id: 'onlyB', left: W - 114, label: name, spoken: `${overlap.onlyB.length} only ${name} has done` },
  ];
  const choose = (id: Region) => {
    haptic.step();
    onChange(value === id ? null : id);
  };
  const s = (n: number) => n * scale;
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: s(W), height: s(H) }}>
        <Svg width={s(W)} height={s(H)} viewBox={`0 0 ${W} ${H}`} style={StyleSheet.absoluteFill}>
          <Path d={AREA.onlyA} fill={value === 'onlyA' ? colors.highlighter : '#FFFDF8'} />
          <Path d={AREA.onlyB} fill={value === 'onlyB' ? colors.highlighter : '#FFFDF8'} />
          <Path d={AREA.both} fill={value === 'both' ? colors.highlighter : '#F3E9D2'} />
          <Path d={roughRing(R * 2 + 8, R * 2 + 8, 3)} transform={`translate(${X1 - R - 4} ${Y - R - 4})`} fill="none" stroke={colors.ink} strokeWidth={1.8} strokeLinecap="round" />
          <Path d={roughRing(R * 2 + 8, R * 2 + 8, 9)} transform={`translate(${X2 - R - 4} ${Y - R - 4})`} fill="none" stroke={colors.ink} strokeWidth={1.8} strokeLinecap="round" />
        </Svg>
        <View style={[styles.face, { left: s(42) }]}><Avatar id={me?.avatarId} size={s(46)} ring /></View>
        <View style={[styles.face, { right: s(42) }]}><Avatar id={them.avatarId} size={s(46)} ring /></View>
        {parts.map((part) => (
          <Pressable
            key={part.id}
            accessibilityRole="button"
            aria-selected={value === part.id}
            accessibilityLabel={`${part.spoken}. Show just these`}
            onPress={() => choose(part.id)}
            style={({ pressed }) => [styles.part, { left: s(part.left), top: s(56), width: s(82), height: s(110), opacity: pressed ? 0.5 : 1 }]}>
            <Text style={[styles.count, { fontSize: s(30), lineHeight: s(36) }]} allowFontScaling={false}>{overlap[part.id].length}</Text>
            <Text style={styles.label} numberOfLines={1} maxFontSizeMultiplier={PLAIN}>{part.label}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        aria-selected={value === 'neither'}
        accessibilityLabel={`${overlap.neither.length} neither of you has done. Show just these`}
        onPress={() => choose('neither')}
        style={({ pressed }) => [styles.neither, { opacity: pressed ? 0.55 : 1 }]}>
        <Text style={[styles.neitherText, value === 'neither' && { backgroundColor: colors.highlighter }]}>
          <Text style={{ fontFamily: font.mono.bold }}>{overlap.neither.length}</Text> neither of you has done
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  face: { position: 'absolute', top: 0 },
  part: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  count: { fontFamily: font.mono.bold, color: colors.ink },
  label: { fontFamily: font.inter.medium, fontSize: 13, lineHeight: 16, textAlign: 'center', color: page.pencil },
  neither: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  neitherText: { fontFamily: font.inter.medium, fontSize: 14.5, lineHeight: 21, color: colors.ink },
});
