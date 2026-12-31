import { memo, use, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { ItemView, Stats } from '@/core';
import { font } from '@/theme/fonts';

import { ChromeButton } from '../shared/ChromeButton';
import { haptic } from '../shared/haptics';
import type { FormTabs } from '../shared/tabs';
import { whenStill } from '../shared/turns';
import { Hardboard } from './BoardRow';
import { Drawn, Words } from './Drawn';
import { railSheet, railTagSheet, signSheet, TAG } from './draw/board';
import type { DueTag } from './dueTag';
import { labelWidth } from './lettering';
import type { Metrics } from './metrics';
import { C } from './palette';
import { Rule } from './Rule';
import { Stencil } from './Stencil';
import { BoardWordsContext } from './wording';

export interface Dated {
  item: ItemView;
  tag: DueTag;
}

export interface TopProps {
  title: string;
  stats: Stats;
  /** Every job with a date still to do, soonest first. */
  dated: Dated[];
  metrics: Metrics;
  tabs: FormTabs;
  /** A tool is in the hand, so the tabs wait. */
  busy: boolean;
  onBack(): void;
  onAdd(): void;
  onFlip(): void;
  onFind(id: string): void;
}

/** What stays put above the board: the enamel sign, the rule with the two tabs on it, and the rail of dates. */
export const Top = memo(function Top({ title, stats, dated, metrics: m, tabs, busy, onBack, onAdd, onFlip, onFind }: TopProps) {
  const { sign, rail } = m;
  const words = sign.w - 126;
  const line = use(BoardWordsContext).standing(stats);
  const small = Math.min(14 * m.text, (words + 8) / (line.length * 0.49));
  // Set larger, a long title goes on two lines as tall as the sign has room for.
  const two = Math.max(Math.min(12, sign.h * 0.185), m.text > 1 ? (sign.h - 20 - small * 1.12) / 2.42 : 0);
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: rail.y + 2, overflow: 'hidden' }}>
        <Hardboard metrics={m} from={40} height={rail.y + 2} />
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, top: rail.y, height: rail.h }}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Drawn sheet={railSheet(m.width, rail.h)} />
        </View>
        {dated.length > 0 ? <DateRail dated={dated} metrics={m} onFind={onFind} /> : null}
      </View>
      <Rule tabs={tabs} metrics={m} still={busy} />
      <View style={{ position: 'absolute', left: sign.x, top: sign.y, width: sign.w, height: sign.h }}>
        <Drawn sheet={signSheet(sign.w, sign.h)} />
        <View style={styles.sign}>
          <ChromeButton kind="back" onPress={onBack} color={C.cream} style={styles.button} />
          <View accessible accessibilityRole="header" accessibilityLabel={`${title}. ${line}`} style={styles.words}>
            <Stencil text={title} color={C.cream} width={words} size={Math.min(17 * m.text, sign.h * 0.29)} minSize={8.5} twoLineSize={two} maxLines={2} align="center" />
            <Words numberOfLines={1} style={[styles.line, { fontSize: small, lineHeight: small * 1.12 }]}>
              {line}
            </Words>
          </View>
          <ChromeButton kind="add" onPress={onAdd} color={C.cream} style={styles.add} />
          <ChromeButton kind="flip" onPress={onFlip} color={C.cream} style={styles.button} />
        </View>
      </View>
    </View>
  );
});

/** The tags can be shallower than a thumb: what can be pressed is at least this deep. */
const LEAST = 44;

/** Every date on the board, soonest first, wherever its job hangs. */
function DateRail({ dated, metrics: m, onFind }: { dated: Dated[]; metrics: Metrics; onFind(id: string): void }) {
  const h = m.rail.h - 9;
  const touch = Math.max(LEAST, h + 2);
  const big = h * 0.45;
  const small = h * 0.4;
  const sized = useMemo(
    () =>
      dated.map(({ item, tag }) => ({
        item,
        tag,
        w: h * 0.62 + 9 + Math.max(tag.short.length * big * 0.5, Math.min(labelWidth(item.title) * small + 4, m.width * 0.46 * m.text)),
      })),
    [dated, h, big, small, m.width, m.text],
  );
  // Those off the end of the rail wait until the board is painted, or somebody goes to look.
  const [all, setAll] = useState(false);
  useEffect(() => whenStill(() => setAll(true)), []);
  const shown = useMemo(() => {
    if (all) return sized;
    let end = 10;
    return sized.filter(({ w }) => {
      const here = end < m.width;
      end += w + 8;
      return here;
    });
  }, [all, m.width, sized]);
  return (
    <ScrollView
      horizontal
      onScrollBeginDrag={() => setAll(true)}
      showsHorizontalScrollIndicator={false}
      accessibilityLabel="Due dates, soonest first"
      style={{ position: 'absolute', left: 0, right: 0, top: (m.rail.h - 1 - touch) / 2, height: touch }}
      contentContainerStyle={{ paddingHorizontal: 10, gap: 8, alignItems: 'center', height: touch }}>
      {shown.map(({ item, tag, w }) => (
        <Pressable
          key={item.id}
          accessibilityRole="button"
          accessibilityLabel={`Find ${item.title} on the board. ${tag.says}`}
          onPress={() => {
            haptic.tap();
            onFind(item.id);
          }}
          style={({ pressed }) => ({ width: w, height: touch, justifyContent: 'center', transform: [{ translateY: pressed ? 1 : 0 }] })}>
          <View style={{ height: h, justifyContent: 'center', paddingLeft: h * 0.62, paddingRight: 7 }}>
            <Drawn sheet={railTagSheet(tag.tone, w, h)} />
            <Words numberOfLines={1} style={[styles.when, { color: TAG[tag.tone].ink, fontSize: big, lineHeight: big * 1.04 }]}>
              {tag.short}
            </Words>
            <Words numberOfLines={1} style={[styles.what, { color: TAG[tag.tone].ink, fontSize: small, lineHeight: small * 1.25 }]}>
              {item.title}
            </Words>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sign: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  button: { marginBottom: 6 },
  add: { marginBottom: 6, marginRight: -2 },
  words: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  line: { fontFamily: font.barlow.semibold, letterSpacing: 0.6, textTransform: 'uppercase', color: C.amberInk },
  when: { fontFamily: font.barlow.bold, textTransform: 'uppercase', letterSpacing: 0.3 },
  what: { fontFamily: font.barlow.semibold },
});
