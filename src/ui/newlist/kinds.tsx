import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import type { ListKind } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { Sketch } from '../sketch/Sketch';
import { colors, space } from '../tokens';

export const KINDS: readonly { kind: ListKind; title: string; example: string }[] = [
  { kind: 'queue', title: 'Things to choose from, one at a time', example: 'Films, books, places for dinner' },
  { kind: 'set', title: 'A set to complete', example: 'All 92 grounds, every pub on the map' },
  { kind: 'record', title: 'A record that keeps growing', example: 'Gigs, swims, birds you have seen' },
  { kind: 'journey', title: 'Things to do in order', example: 'A long trail in stages, a course' },
  { kind: 'checklist', title: 'A list I’ll reuse', example: 'The weekly shop, packing for a trip' },
];

export const kindTitle = (kind: ListKind): string => KINDS.find((one) => one.kind === kind)!.title;

/** The sort of list, pencilled in the margin. */
export function KindSketch({ kind, color = colors.ink }: { kind: ListKind; color?: string }) {
  const line = {
    fill: 'none',
    stroke: color,
    strokeWidth: 1.7,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  const green = { ...line, stroke: colors.tickGreen, strokeWidth: 2.4 };
  return (
    <Svg width={44} height={40} viewBox="0 0 44 40">
      {kind === 'queue' ? (
        <>
          <Path d="M7 17L17 14L22 34L12 36Z" {...line} opacity={0.55} />
          <Path d="M27 14L37 17L32 36L22 34Z" {...line} opacity={0.55} />
          <Rect x={15.5} y={4} width={13} height={21} rx={1.5} {...line} fill={colors.highlighter} />
        </>
      ) : null}
      {kind === 'set' ? (
        <>
          {[0, 1, 2].flatMap((col) =>
            [0, 1].map((row) => {
              const gap = (col === 1 && row === 0) || (col === 2 && row === 1);
              return (
                <Rect
                  key={`${col}${row}`}
                  x={4.5 + col * 12.5}
                  y={7 + row * 14}
                  width={10}
                  height={11}
                  rx={1.5}
                  {...line}
                  fill={gap ? 'none' : colors.highlighter}
                  strokeDasharray={gap ? '2.5 3' : undefined}
                />
              );
            }),
          )}
        </>
      ) : null}
      {kind === 'record' ? (
        <>
          <Path d="M8 35H34M7 30H33M9 25H35M8 20H32" {...line} />
          <Path d="M11 13L33 10" {...line} stroke={colors.margin} />
          <Path d="M39 17V4M35.5 7.5L39 4L42 7.5" {...line} opacity={0.6} />
        </>
      ) : null}
      {kind === 'journey' ? (
        <>
          <Path d="M6 34Q20 36 18 25T29 16T37 7" {...line} strokeDasharray="3 4" />
          <Circle cx={6} cy={34} r={3} {...line} fill={colors.highlighter} />
          <Circle cx={18.5} cy={25} r={3} {...line} fill={colors.highlighter} />
          <Path d="M37 11V2L43 4.5L37 7" {...line} stroke={colors.margin} />
        </>
      ) : null}
      {kind === 'checklist' ? (
        <>
          <Path d="M9 12L11.5 15L16 8M9 25L11.5 28L16 21" {...green} />
          <Path d="M20 12H27M20 25H25" {...line} />
          <Path d="M31 31Q41 27 39 17T29 9M33 5L29 9L33.5 12.5" {...line} opacity={0.75} />
        </>
      ) : null}
    </Svg>
  );
}

/** Which of the five jobs a list does, in ordinary words. */
export function KindChoice({ value, onChange }: { value: ListKind; onChange: (kind: ListKind) => void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Sort of list">
      {KINDS.map(({ kind, title, example }) => {
        const on = kind === value;
        return (
          <Pressable
            key={kind}
            accessibilityRole="radio"
            aria-checked={on}
            accessibilityLabel={`${title}. ${example}`}
            onPress={() => {
              haptic.step();
              onChange(kind);
            }}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.paper }]}>
            <View style={{ opacity: on ? 1 : 0.6 }}>
              <KindSketch kind={kind} />
            </View>
            <View style={styles.words}>
              <View style={styles.titleWrap}>
                {on ? <Sketch mark="swipe" color={colors.highlighter} seed={title.length} style={styles.swipe} /> : null}
                <Text style={[styles.title, on && { fontFamily: font.inter.semibold }]}>{title}</Text>
              </View>
              <Text style={styles.example}>{example}</Text>
            </View>
            <View style={styles.mark}>
              <Sketch mark="ring" color={on ? colors.ink : colors.faint} strokeWidth={1.4} seed={title.length} />
              {on ? <View style={styles.dot} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 66,
    paddingVertical: space.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  words: { flex: 1, minWidth: 0 },
  titleWrap: { alignSelf: 'flex-start', maxWidth: '100%' },
  swipe: { left: -5, right: -6, top: 0, bottom: 0 },
  title: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 22, color: colors.ink },
  example: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 18, color: colors.pencil },
  mark: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.ink },
});
