import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { LinearTransition, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { arrange } from '../launcher/arrange';
import { miniatureFor } from '../launcher/miniatures';
import { useLayout } from '../layout';
import { MiniObject } from '../styles/MiniObject';
import { space } from '../tokens';
import { BackMark } from './BackMark';
import { useFlow, type DeskThing, type Page } from './flow';
import { cardHeight, KeeperCard } from './KeeperCard';
import { Landing } from './Landing';
import { exampleThing, formOf } from './looks';
import { grown, PLAIN } from '../a11y/textScale';

const GAP = 26;
const TILTS = [-2.5, 3, 2, -3.5, 1.5, -1.5];
/** Until the questions turn to lists, a few of the examples lie about. */
const LYING_ABOUT = ['pubs', 'recipes', 'films', 'grounds', 'books', 'countries'].flatMap((id) => exampleThing(id) ?? []);

/** The desk beside the page on a wide screen: the card, and lists round it. */
export function DeskPane({ page, width }: { page: Page; width: number }) {
  const insets = useSafeAreaInsets();
  const { height } = useLayout();
  const things = useFlow((state) => state.desk) ?? LYING_ABOUT;

  const inner = Math.min(width - 72, 430);
  const cardWidth = Math.min(inner, 372);
  const top = insets.top + Math.max(76, height * 0.11);
  const room = height - top - cardHeight(cardWidth) - Math.round((grown(useWindowDimensions().fontScale, PLAIN) - 1) * 90) - GAP * 2 - insets.bottom;
  const half = (inner - GAP) / 2;

  // Whole rows only: nothing is cut off by the edge of the desk.
  const rows: { things: DeskThing[]; height: number }[] = [];
  let used = 0;
  for (const row of arrange(things, (thing) => miniatureFor(formOf(thing)).span)) {
    const wide = miniatureFor(formOf(row[0])).span === 'wide';
    const rowHeight = wide ? inner * 0.36 : half * 1.06;
    if (used + rowHeight > room) break;
    used += rowHeight + GAP;
    rows.push({ things: row, height: rowHeight });
  }

  return (
    <View style={{ width, height: '100%', paddingTop: top, alignItems: 'center' }}>
      <View style={[styles.back, { top: insets.top + space.lg }]}>
        <BackMark page={page} words="Back" />
      </View>
      <View style={{ transform: [{ rotate: '-1.4deg' }], zIndex: 2 }}>
        <KeeperCard page={page} width={cardWidth} />
      </View>
      <View style={[styles.things, { width: inner }]}>
        {rows.map((row) => (
          <View key={row.things[0].id} style={[styles.row, { height: row.height }]}>
            {row.things.map((thing) => {
              const index = things.indexOf(thing);
              const wide = miniatureFor(formOf(thing)).span === 'wide';
              return (
                <Animated.View
                  key={thing.id}
                  layout={LinearTransition.duration(240).reduceMotion(ReduceMotion.System)}
                  style={styles.cell}>
                  <Landing delay={80 + index * 70} tilt={TILTS[index % TILTS.length]}>
                    <MiniObject
                      look={thing.look}
                      formId={formOf(thing)}
                      roomWidth={wide ? inner : half}
                      roomHeight={row.height}
                    />
                  </Landing>
                </Animated.View>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  back: { position: 'absolute', left: 32 },
  things: { marginTop: GAP * 1.8, gap: GAP },
  row: { flexDirection: 'row', gap: GAP, justifyContent: 'center' },
  cell: { alignItems: 'center', justifyContent: 'center' },
});
