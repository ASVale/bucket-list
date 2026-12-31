import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { deviceZone } from '@/core/rewards/calendar';
import { seasonOf } from '@/core/wrapped/season';
import { haptic } from '@/forms/shared/haptics';
import type { GroupSummary } from '@/services/backend/types';
import { useGroupShelf } from '@/state/wrapped';
import { font } from '@/theme/fonts';
import { useFontsReady } from '@/theme/loading';

import { useUpsell } from '../premium';
import { colors, minTouch, space } from '../tokens';
import { groupEntryOf, type GroupEntry } from '../wrapped/entry/groupEntry';
import { Tape } from './bits';
import { page } from './look';
import { groupYearPath } from './paths';
import { BucketLoad } from '../brand/BucketLoad';

const LETTERING = [font.yeseva.regular, font.barlow.semibold] as const;
const CLARET = '#8E1F2B';
/** The stub with the year on it, torn along the perforation from the rest. */
const STUB = 92;
const BITE = 7;

/**
 * The way into the group's year: a ticket taped to its page. Through December
 * and January, when a person's own is on their home page, it goes over the lists;
 * for the rest of the year it goes under them (`where`). Nothing at all when
 * there is nothing to say.
 */
export function GroupYear({ group, where }: { group: GroupSummary; where: 'over' | 'under' }) {
  const [season] = useState(() => seasonOf(new Date(), deviceZone));
  return season.prompt === (where === 'over') ? <Ticket group={group} /> : null;
}

function Ticket({ group }: { group: GroupSummary }) {
  const shelf = useGroupShelf(group.id);
  const entry = useMemo(() => (shelf.status === 'ready' ? groupEntryOf(shelf, shelf.done) : null), [shelf]);
  if (entry) return <GroupYearView groupId={group.id} entry={entry} />;
  // Its place is kept while the lists are read, so that nothing under it moves.
  return shelf.status === 'loading' && group.lists.some(({ doneCount }) => doneCount > 0) ? <BucketLoad label="Fetching the group’s year" quiet size={64} style={[styles.block, styles.ticket]} /> : null;
}

/** A ticket's outline: square corners, and a bite out of the top and the foot where the stub tears off. */
const outline = (w: number, h: number, at: number) =>
  `M1 1H${at - BITE}A${BITE} ${BITE} 0 0 0 ${at + BITE} 1H${w - 1}V${h - 1}H${at + BITE}A${BITE} ${BITE} 0 0 0 ${at - BITE} ${h - 1}H1Z`;

export function GroupYearView({ groupId, entry }: { groupId: string; entry: GroupEntry }) {
  const router = useRouter();
  const { check, slip } = useUpsell();
  const lettered = useFontsReady(LETTERING);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const { opens, year, heading, line, ahead, earlier } = entry;
  const open = (which?: number) => {
    haptic.tap();
    router.push(groupYearPath(groupId, which));
  };

  const ticket = (
    <>
      {width > 0 ? (
        <Svg width={width} height={height + 4} style={styles.drawn} aria-hidden>
          {opens ? <Path d={outline(width, height, STUB)} fill="#46301C" opacity={0.18} transform="translate(1.5 3.5)" /> : null}
          <Path d={outline(width, height, STUB)} fill={opens ? '#F4E8C8' : 'none'} stroke={opens ? '#CDB98A' : page.pencil} strokeWidth={1} strokeDasharray={opens ? undefined : '5 4'} />
          {opens ? <Path d={`M7 7H${STUB - 11}V${height - 7}H7Z`} fill="none" stroke={CLARET} strokeWidth={1.4} /> : null}
          <Path d={`M${STUB} ${BITE + 6}V${height - BITE - 4}`} stroke={opens ? '#A08A58' : page.pencil} strokeWidth={1.6} strokeDasharray="1.5 5" strokeLinecap="round" />
          {opens ? [0.3, 0.7].map((at) => <Circle key={at} cx={width - 9} cy={height * at} r={2} fill={page.paper} stroke="#CDB98A" strokeWidth={0.8} />) : null}
        </Svg>
      ) : null}
      <View style={styles.stub}>
        <Text allowFontScaling={false} style={[styles.year, !opens && styles.faint]}>{lettered ? year : ' '}</Text>
        {opens && lettered ? <Text allowFontScaling={false} style={styles.admit}>ADMITS ALL</Text> : null}
      </View>
      <View style={styles.body}>
        <Text style={styles.heading} accessibilityRole="header">{heading}</Text>
        <Text style={styles.line}>{line}</Text>
        {opens ? <Text style={styles.open}>Open it</Text> : null}
      </View>
    </>
  );
  const measure = ({ nativeEvent: { layout } }: { nativeEvent: { layout: { width: number; height: number } } }) =>
    setSize((was) => (was.width === layout.width && was.height === layout.height ? was : { width: layout.width, height: layout.height }));

  return (
    <View style={styles.block}>
      {opens ? (
        <Pressable accessibilityRole="button" accessibilityLabel={entry.spoken} onPress={() => open()} onLayout={measure} style={({ pressed }) => [styles.ticket, styles.tilted, { opacity: pressed ? 0.85 : 1 }]}>
          {ticket}
          <Tape style={styles.tape} />
        </Pressable>
      ) : (
        <View onLayout={measure} style={styles.ticket}>{ticket}</View>
      )}
      {ahead ? <Text style={styles.ahead}>{ahead}</Text> : null}
      {earlier.length > 0 ? (
        <View style={styles.earlier}>
          <Text style={styles.earlierTitle}>Earlier years</Text>
          {earlier.map(({ year: which, open: free }) => (
            <Pressable
              key={which}
              accessibilityRole="button"
              accessibilityLabel={`Open the group’s ${which}`}
              // Going back is the year book's, and is asked for the way the year book asks.
              onPress={() => (free || check('year.book', { title: `Go back to ${which}` })) && open(which)}
              style={({ pressed }) => [styles.old, { transform: [{ translateY: pressed ? 1.5 : 0 }] }]}>
              <Text allowFontScaling={false} style={styles.oldYear}>{lettered ? which : ' '}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {slip}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: space.xxl },
  ticket: { flexDirection: 'row', minHeight: 96 },
  tilted: { transform: [{ rotate: '-0.6deg' }] },
  drawn: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' },
  tape: { position: 'absolute', top: -9, right: 34, transform: [{ rotate: '3deg' }] },
  stub: { width: STUB, paddingRight: 4, alignItems: 'center', justifyContent: 'center' },
  year: { fontFamily: font.yeseva.regular, fontSize: 26, lineHeight: 34, color: CLARET },
  faint: { color: page.pencil, opacity: 0.6 },
  admit: { fontFamily: font.barlow.semibold, fontSize: 9.5, lineHeight: 13, letterSpacing: 1.3, color: '#22382F' },
  body: { flex: 1, minWidth: 0, justifyContent: 'center', paddingLeft: space.lg, paddingRight: 24, paddingVertical: space.md },
  heading: { fontFamily: font.inter.bold, fontSize: 18, lineHeight: 24, letterSpacing: -0.3, color: colors.ink },
  line: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 20, color: '#54483A', marginTop: 1 },
  open: { fontFamily: font.inter.medium, fontSize: 14.5, lineHeight: 21, color: colors.ink, textDecorationLine: 'underline', marginTop: space.xs },
  ahead: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: page.pencil, marginTop: space.md },
  earlier: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md, rowGap: space.xs, marginTop: space.md },
  earlierTitle: { fontFamily: font.inter.semibold, fontSize: 14.5, lineHeight: 21, color: colors.ink },
  old: { minWidth: 62, minHeight: minTouch, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4E8C8', borderWidth: 1, borderColor: '#CDB98A', borderStyle: 'dashed' },
  oldYear: { fontFamily: font.yeseva.regular, fontSize: 18, lineHeight: 24, color: CLARET },
});
