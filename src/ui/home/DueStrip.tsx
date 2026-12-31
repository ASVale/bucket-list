import { memo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { dateIn, type UpcomingEntry } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useUpcoming } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { MONTHS, WEEKDAYS } from '../sheets/dateMaths';
import { useLarger } from '../shell/larger';
import { openOnList } from '../shell/openOnList';
import { colors, space } from '../tokens';
import { dueWords } from './dueWords';

const SLIP = { width: 158, height: 92 } as const;
/** The slip a text size needs. */
const slipFor = (k: number) => ({ width: SLIP.width + 134 * (k - 1), height: SLIP.height + 66 * (k - 1) });
/** Past this many, the rest are counted at the end. */
const MOST = 12;

/**
 * What is due: slips of paper hanging from a rail, soonest first, beside a leaf
 * off today's calendar. Late, today and the next six days. Not there at all
 * when nothing is due.
 */
export const DueStrip = memo(function DueStrip({ width, bleed }: {
  width: number;
  /** The page margin, which slips may scroll out through. */
  bleed: number;
}) {
  const { overdue, today, thisWeek } = useUpcoming();
  const { k } = useLarger();
  const all = [...overdue, ...today, ...thisWeek];
  if (all.length === 0) return null;
  const now = new Date();
  const day = dateIn(now);
  const shown = all.slice(0, MOST);
  const more = all.length - shown.length;
  return (
    <View style={{ marginHorizontal: -bleed, marginBottom: space.lg }}>
      <Text style={[styles.head, { marginLeft: bleed }]} accessibilityRole="header">
        Next up
      </Text>
      <View style={[styles.rail, { marginLeft: bleed - 6, width: width + bleed + 6 }]}>
        <View style={styles.shine} />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={{ paddingHorizontal: bleed, paddingBottom: 14, gap: 12 }}>
        <View
          style={[styles.leaf, { width: 60 * k, height: slipFor(k).height - 4 }]}
          accessible
          accessibilityLabel={`Today is ${WEEKDAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]}`}>
          <View style={styles.month}>
            <Text style={styles.monthText} maxFontSizeMultiplier={PLAIN}>
              {MONTHS[now.getMonth()].toUpperCase()}
            </Text>
          </View>
          <Text style={styles.day} maxFontSizeMultiplier={PLAIN}>
            {now.getDate()}
          </Text>
          <Text style={styles.weekday} maxFontSizeMultiplier={PLAIN}>
            {WEEKDAYS[now.getDay()].slice(0, 3)}
          </Text>
        </View>
        {shown.map((entry, index) => (
          <Slip
            key={`${entry.collectionId}/${entry.itemId ?? 'target'}`}
            entry={entry}
            when={dueWords(entry, day)}
            index={index}
          />
        ))}
        {more > 0 ? (
          <View style={[styles.more, { width: 116 * k }]}>
            <Text style={styles.moreText} maxFontSizeMultiplier={PLAIN}>and {more} more by the end of the week</Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
});

/** The foot of each slip is torn, never the same way twice. */
function tornPath(index: number, { width: w, height: h }: { width: number; height: number }): string {
  const teeth = 11;
  let edge = '';
  for (let i = teeth; i >= 0; i--) {
    const wobble = Math.abs(Math.sin((index + 1) * 12.9 + i * 78.2)) * 4;
    edge += `L${((w * i) / teeth).toFixed(1)} ${(h - wobble).toFixed(1)}`;
  }
  return `M0 0H${w}${edge}Z`;
}

function Slip({ entry, when, index }: { entry: UpcomingEntry; when: string; index: number }) {
  const late = entry.status === 'overdue';
  const title = entry.kind === 'target' ? 'Finish the list' : entry.title;
  const slip = slipFor(useLarger().k);
  const path = tornPath(index, slip);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, from ${entry.listTitle}. ${late ? 'Late: ' : 'Due: '}${when}`}
      onPress={() => {
        haptic.tap();
        openOnList(entry.collectionId, entry.itemId);
      }}
      style={({ pressed }) => [
        slip,
        {
          transformOrigin: 'top center',
          transform: [{ rotate: `${((index * 7) % 5) * 0.5 - 1}deg` }, { translateY: pressed ? 4 : 0 }],
        },
      ]}>
      <Svg width={slip.width + 8} height={slip.height + 10} style={styles.paper}>
        <Path d={path} fill="#3C2814" opacity={0.08} transform="translate(3 7)" />
        <Path d={path} fill="#3C2814" opacity={0.12} transform="translate(1 3)" />
        <Path d={path} fill={late ? '#FBE3DC' : colors.card} />
      </Svg>
      <View style={styles.whenRow}>
        {entry.status === 'today' ? <View style={styles.swipe} /> : null}
        <Text style={[styles.when, late && styles.late]} numberOfLines={1} maxFontSizeMultiplier={PLAIN}>
          {when}
        </Text>
      </View>
      <Text style={styles.title} numberOfLines={2} maxFontSizeMultiplier={PLAIN}>
        {title}
      </Text>
      <Text style={styles.from} numberOfLines={1} maxFontSizeMultiplier={PLAIN}>
        {entry.listTitle}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { fontFamily: font.inter.bold, fontSize: 17, lineHeight: 23, letterSpacing: -0.3, color: colors.ink, marginBottom: 7 },
  // The aluminium rail a kitchen hangs its orders from.
  rail: {
    height: 12,
    zIndex: 1,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    backgroundColor: '#A9AEB2',
    boxShadow: '0px 3px 5px rgba(40,34,20,0.3), inset 0px -3px 3px rgba(40,46,52,0.35)',
  },
  shine: { position: 'absolute', left: 6, right: 0, top: 2, height: 2.5, borderRadius: 2, backgroundColor: '#E9ECEE' },
  scroll: { marginTop: -4 },
  leaf: {
    backgroundColor: colors.card,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    alignItems: 'center',
    boxShadow: '1px 4px 8px rgba(60,48,24,0.24)',
  },
  month: { alignSelf: 'stretch', backgroundColor: '#C93A3F', alignItems: 'center', paddingTop: 9, paddingBottom: 3 },
  monthText: { fontFamily: font.mono.medium, fontSize: 11, lineHeight: 14, letterSpacing: 1, color: '#FFFFFF' },
  day: { fontFamily: font.inter.bold, fontSize: 29, lineHeight: 35, letterSpacing: -1.2, color: colors.ink },
  weekday: { fontFamily: font.inter.medium, fontSize: 11, lineHeight: 14, color: colors.pencil },
  paper: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  whenRow: { alignSelf: 'flex-start', marginTop: 12, marginLeft: 10, paddingHorizontal: 2 },
  swipe: {
    position: 'absolute',
    left: -2,
    right: -3,
    top: 1,
    bottom: 1,
    backgroundColor: colors.highlighter,
    transform: [{ skewX: '-10deg' }],
  },
  when: { fontFamily: font.mono.medium, fontSize: 11.5, lineHeight: 16, color: colors.ink },
  late: { color: '#A3262B' },
  title: {
    flex: 1,
    fontFamily: font.inter.semibold,
    fontSize: 14,
    lineHeight: 17,
    color: colors.ink,
    marginHorizontal: 12,
    marginTop: 2,
  },
  from: {
    fontFamily: font.inter.medium,
    fontSize: 11,
    lineHeight: 14,
    color: '#5E594F',
    marginHorizontal: 12,
    marginBottom: 9,
  },
  more: { justifyContent: 'center' },
  moreText: { fontFamily: font.inter.medium, fontSize: 12.5, lineHeight: 17, color: colors.pencil },
});
