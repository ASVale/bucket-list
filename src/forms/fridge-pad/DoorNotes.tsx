import { memo, useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { ItemView, Wording } from '@/core';

import type { RoundsInfo } from '../contract';
import { dayMonth } from '../shared/dates';
import { haptic } from '../shared/haptics';
import { fringePath } from './biro';
import { Magnet } from './Door';
import { breakLines, trimTo } from './hand';
import { Hand } from './Ink';
import type { PadLayout } from './layout';
import { LOOSE } from './page';
import { colour } from './palette';
import { Paper as PadPaper } from './Paper';


/** How many are left under each heading, in the order the pad has them. */
export function leftByAisle(items: readonly ItemView[]): [aisle: string, left: number][] {
  const left = new Map<string, number>();
  let loose = 0;
  for (const { group, status } of items) {
    const aisle = group?.trim();
    if (aisle) left.set(aisle, (left.get(aisle) ?? 0) + (status === 'todo' ? 1 : 0));
    else if (status === 'todo') loose += 1;
  }
  const named = [...left].filter(([, count]) => count > 0);
  return named.length > 0 && loose > 0 ? [...named, [LOOSE, loose]] : named;
}

export interface DoorNotesProps {
  door: NonNullable<PadLayout['door']>;
  /** How much bigger than usual the writing is. */
  grow: number;
  items: readonly ItemView[];
  wording: Wording;
  /** What one sheet is for: "shop". */
  round: string;
  rounds?: RoundsInfo;
  onAisle(aisle: string): void;
}

/**
 * On an iPad there is door to spare beside the pad. Up on it are the last sheet
 * torn off, with the ones before it behind, and what is left in each aisle.
 */
export const DoorNotes = memo(function DoorNotes({ door, grow, items, wording, round, rounds, onAisle }: DoorNotesProps) {
  const { x, y, w, h } = door;
  const ROW = Math.round(44 * grow);
  const TOP = Math.round(58 * grow);
  const small = 19 * grow;
  const count = rounds?.completed ?? 0;
  // Standing up there is less door, and smaller writing on it.
  const narrow = w < 190;
  const size = (narrow ? 18.5 : 21) * grow;
  const missed = rounds?.notTicked;
  const said = useMemo(() => {
    if (!missed?.length) return [];
    return breakLines(missed.join(', '), small, w - 32, 3);
  }, [missed, small, w]);
  const aisles = useMemo(() => leftByAisle(items), [items]);
  const past = !rounds ? 0 : Math.round((count > 0 ? 112 + said.length * 24 : narrow || grow > 1 ? 116 : 92) * grow);
  const room = h - (past ? past + 44 : 0) - TOP - 12;
  const fits = Math.max(1, Math.floor(room / ROW));
  const shown = aisles.length > fits ? aisles.slice(0, fits - 1) : aisles;
  const more = aisles.length - shown.length;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: x, top: y, width: w, height: h }}>
      {rounds ? (
        <View pointerEvents="none" accessible style={{ width: w, height: past }}>
          {Array.from({ length: Math.min(3, Math.max(0, count - 1)) }, (_, at) => (
            <Paper key={at} w={w} h={past} tilt={[3.4, -2.6, 5][at]} seed={at + 20} />
          ))}
          <Paper w={w} h={past} tilt={1.2} seed={count} tone="yellow">
            <View style={styles.words}>
              <Hand size={26 * grow} tone={colour.print}>{count > 0 ? `Last ${round}` : `No ${round} yet`}</Hand>
              {count > 0 ? (
                <>
                  <Hand size={small} weight="semibold" tone={colour.note}>
                    {[dayMonth(rounds.lastFinishedAt), count > 1 ? `${count} so far` : ''].filter(Boolean).join(', ')}
                  </Hand>
                  <Hand size={small} weight="semibold" tone={colour.blue} style={styles.gap}>
                    {said.length > 0 ? `not ${wording.done}:` : 'got the lot'.replace('got', wording.done)}
                  </Hand>
                  {said.map((line) => <Hand key={line} size={small} tone={colour.ink} numberOfLines={1}>{line}</Hand>)}
                </>
              ) : (
                <Hand size={small} weight="semibold" tone={colour.note}>torn-off sheets go up here</Hand>
              )}
            </View>
          </Paper>
        </View>
      ) : null}
      {shown.length > 0 ? (
        <View style={{ marginTop: past ? 44 : 0, width: w, height: TOP + (shown.length + (more ? 1 : 0)) * ROW + 12 }}>
          <Paper w={w} h={TOP + (shown.length + (more ? 1 : 0)) * ROW + 12} tilt={-1.1} seed={7} tone="red">
            <View style={[styles.words, { top: 22 }]}>
              <Hand size={26 * grow} tone={colour.print} numberOfLines={1}>{`Still ${wording.todo}`}</Hand>
            </View>
            {shown.map(([aisle, left], at) => (
              <Pressable
                key={aisle}
                accessibilityRole="button"
                accessibilityLabel={`${aisle}, ${left} ${wording.todo}`}
                accessibilityHint="Turns the pad to it"
                onPress={() => {
                  haptic.tap();
                  onAisle(aisle);
                }}
                style={({ pressed }) => [styles.row, { top: TOP + at * ROW, height: ROW, opacity: pressed ? 0.55 : 1 }]}>
                <View style={{ flex: 1 }}>
                  {(narrow ? breakLines(aisle, size, w - 14 - 36 * grow, 2) : [trimTo(aisle, size, w - 14 - 32 * grow)]).map((line) => (
                    <Hand key={line} size={size} numberOfLines={1} style={narrow ? { lineHeight: 20 * grow } : undefined}>{line}</Hand>
                  ))}
                </View>
                <Hand size={23 * grow} tone={colour.blue}>{String(left)}</Hand>
              </Pressable>
            ))}
            {more ? (
              <View style={[styles.row, { top: TOP + shown.length * ROW, height: ROW }]}>
                <Hand size={small} weight="semibold" tone={colour.note}>{`and ${more} more`}</Hand>
              </View>
            ) : null}
          </Paper>
        </View>
      ) : null}
    </View>
  );
});

/** A sheet off the pad, with the edge it was torn along, under its magnet. */
function Paper({ w, h, tilt, seed, tone, children }: { w: number; h: number; tilt: number; seed: number; tone?: 'yellow' | 'red'; children?: ReactNode }) {
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${tilt}deg` }] }]}>
      <View style={[StyleSheet.absoluteFill, styles.paper]} />
      <PadPaper w={w} h={h} />
      <Svg width={w} height={9} style={styles.torn}>
        <Path d={fringePath(w, 8, seed + 6, true)} fill="#F3EFE2" />
      </Svg>
      {children}
      {tone ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: w / 2 - 14, top: -14 }}>
          <Magnet size={28} tone={tone} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { backgroundColor: colour.paper, boxShadow: '2px 6px 12px rgba(30,60,50,0.34), 1px 2px 3px rgba(30,60,50,0.24)' },
  torn: { position: 'absolute', left: 0, top: -7 },
  words: { position: 'absolute', left: 16, right: 12, top: 22 },
  gap: { marginTop: 4 },
  row: { position: 'absolute', left: 14, right: 12, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colour.rule },
});
