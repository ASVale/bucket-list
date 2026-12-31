import { use } from 'react';
import IconDice5 from '@tabler/icons-react-native/IconDice5';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { PickPool } from '@/core';
import { font } from '@/theme/fonts';
import { LiveView } from '@/ui/a11y/Live';

import type { PickState } from '../engines/rows';
import type { PickWords } from '../shared/pickWords';
import { haptic } from '../shared/haptics';
import { plateSheet, pocketSheet } from './draw/paper';
import type { Sheet } from './draw/sheet';
import type { SlipMetrics } from './metrics';
import { colour } from './palette';
import { capsIn, SheetImage, SmallCaps } from './SheetImage';
import { SlipWordsContext } from './wording';

const inside = (m: SlipMetrics) => m.pocket.width - (m.pocket.inset + 16 * m.pocket.s) * 2;
const plateHeight = (m: SlipMetrics) => Math.max(46, Math.round(42 * m.pocket.s));
/** The two plates offered with a card: borrowing it is the larger. */
const pair = (m: SlipMetrics) => [(inside(m) - 10) * 0.54, (inside(m) - 10) * 0.46] as const;

/** Drawings the pocket will need once a card is out. */
export const pairSheets = (m: SlipMetrics): Sheet[] => [
  plateSheet(Math.round(pair(m)[0]), plateHeight(m), 'cloth'),
  plateSheet(Math.round(pair(m)[1]), plateHeight(m), 'card'),
];

export interface PocketProps {
  metrics: SlipMetrics;
  pick: PickState;
  pool: PickPool;
  poolSizes: Record<PickPool, number>;
  empty: boolean;
  /** Someone tapped the stamp: say how it works. */
  hint: boolean;
  busy: boolean;
  onPool(pool: PickPool): void;
  onDraw(): void;
  onAccept(): void;
  onAgain(): void;
  onOpen(): void;
  onDismiss(): void;
  onTogether?(): void;
  onAdd(): void;
  pickWords: PickWords;
}

/** The manila pocket the slip stands in. The librarian's cards live in it. */
export function Pocket(props: PocketProps) {
  const { metrics, pick, pool, poolSizes, empty, hint, busy } = props;
  const words = use(SlipWordsContext);
  const { pocket } = metrics;
  const { s } = pocket;
  const { text } = metrics;
  const inner = inside(metrics);
  const plateH = plateHeight(metrics);
  const [wide, narrow] = pair(metrics);
  const revealed = pick.phase === 'revealed';
  const again = revealed && pick.item.status === 'done';
  const finished = !empty && poolSizes.todo === 0;
  const lines = empty
    ? words.empty
    : pick.phase === 'shuffling'
      ? words.looking
      : revealed
        ? again ? words.again : words.suggests
        : hint
          ? words.how
        : finished
          ? words.left
          : words.ask;
  // As large as goes on one line: the italic is narrow.
  const say = Math.max(15 * s, Math.min(15 * s * text, inner / (lines[1].length * 0.38)));
  const link = 13.6 * s * text;

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: pocket.left, width: pocket.width, top: pocket.top, height: pocket.height }}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <SheetImage sheet={pocketSheet(metrics)} x={pocket.inset} />
      </View>
      <View pointerEvents="box-none" style={[styles.face, { paddingTop: pocket.notch + 9 * s }]}>
        <LiveView accessible accessibilityLabel={[...lines, revealed ? pick.item.title : ''].filter(Boolean).join('. ')} arrives={false} style={styles.words}>
          <SmallCaps size={9.8 * s * text} style={styles.small}>{lines[0]}</SmallCaps>
          {lines[1].startsWith('To tick') ? (
            // How to tick is a whole sentence: two lines of it, or three.
            <Text allowFontScaling={false} numberOfLines={3} style={[styles.say, { width: inner, textAlign: 'center', fontSize: 13 * s * text, lineHeight: 14 * s * text }]}>{lines[1]}</Text>
          ) : (
            <Text allowFontScaling={false} numberOfLines={1} style={[styles.say, { fontSize: say, lineHeight: 18 * s * text }]}>{lines[1]}</Text>
          )}
        </LiveView>
        <View style={[styles.plates, { width: inner, height: plateH, marginTop: 5 * s }]}>
          {empty ? (
            <Plate label="Add one" width={inner} height={plateH} size={16 * s} text={text} onPress={props.onAdd} />
          ) : revealed ? (
            <>
              <Plate label={again ? 'See its card' : words.accept} width={wide} height={plateH} size={14 * s} text={text} onPress={again ? props.onOpen : props.onAccept} />
              <Plate label="Another" tone="card" width={narrow} height={plateH} size={14 * s} text={text} onPress={props.onAgain} />
            </>
          ) : (
            <Plate label={pool === 'done' || finished ? props.pickWords.again : props.pickWords.full} spoken={pool === 'done' || finished ? props.pickWords.again : props.pickWords.spoken} dice width={inner} height={plateH} size={16 * s} text={text} disabled={busy} onPress={props.onDraw} />
          )}
        </View>
        {revealed ? (
          <View style={styles.links}>
            <Pressable accessibilityRole="button" accessibilityLabel="Put the card back" onPress={props.onDismiss} style={[styles.back, text > 1 && styles.near]}>
              <Text allowFontScaling={false} style={[styles.say, styles.link, { fontSize: link }]}>Put it back</Text>
            </Pressable>
            {props.onTogether ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Choose it together instead"
                onPress={() => {
                  haptic.tap();
                  props.onTogether?.();
                }}
                style={[styles.back, text > 1 && styles.near]}>
                <Text allowFontScaling={false} style={[styles.say, styles.link, { fontSize: link }]}>Choose it together</Text>
              </Pressable>
            ) : null}
          </View>
        ) : empty || finished ? null : (
          <View accessibilityRole="radiogroup" style={styles.pools}>
            <Box label={words.unread} on={pool === 'todo'} s={s * text} onPress={() => props.onPool('todo')} />
            <Box label="Any" on={pool === 'both'} s={s * text} onPress={() => props.onPool('both')} />
          </View>
        )}
      </View>
    </View>
  );
}

/** A printed box with a pencilled cross in it. */
function Box({ label, on, s, onPress }: { label: string; on: boolean; s: number; onPress(): void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={on}
      accessibilityLabel={`Choose from: ${label.toLowerCase()}`}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={styles.box}>
      <Svg width={13 * s} height={13 * s} viewBox="0 0 18 18" style={{ overflow: 'visible' }}>
        <Path d="M3 3H15V15H3Z" fill="rgba(255,246,214,0.55)" stroke={colour.manilaInk} strokeWidth={1.3} />
        {on ? <Path d="M1.8 3.4Q8 8.6 16 16.4M16.6 1.2Q9.4 8 2.6 16.8" fill="none" stroke="#2B2620" strokeWidth={2.1} strokeLinecap="round" /> : null}
      </Svg>
      <SmallCaps size={11 * s} style={{ color: colour.manilaInk }}>{label}</SmallCaps>
    </Pressable>
  );
}

function Plate({ label, spoken, tone = 'cloth', dice = false, width, height, size, text, disabled, onPress }: {
  label: string;
  /** Read out in place of the label. */
  spoken?: string;
  tone?: 'cloth' | 'card';
  dice?: boolean;
  width: number;
  height: number;
  size: number;
  text: number;
  disabled?: boolean;
  onPress(): void;
}) {
  const ink = tone === 'cloth' ? colour.gilt : colour.manilaInk;
  const w = Math.round(width);
  // The die stays as it is: the room is for the words.
  const letters = capsIn(label, w - 18 - (dice ? size * 1.35 + 9 : 0), size, text);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken ?? label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => ({ width: w, height, transform: [{ translateY: pressed ? 1.5 : 0 }, { scale: pressed ? 0.985 : 1 }] })}>
      <SheetImage sheet={plateSheet(w, height, tone)} />
      <View style={styles.label}>
        {dice ? <IconDice5 size={size * 1.35} color={ink} strokeWidth={1.8} /> : null}
        <SmallCaps size={letters} style={{ color: ink }}>{label}</SmallCaps>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  face: { flex: 1, alignItems: 'center' },
  words: { alignItems: 'center' },
  small: { color: colour.manilaInk, letterSpacing: 1.8 },
  say: { fontFamily: font.fell.italic, color: colour.manilaInk },
  link: { textDecorationLine: 'underline' },
  plates: { flexDirection: 'row', justifyContent: 'space-between' },
  links: { flexDirection: 'row' },
  back: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' },
  near: { paddingHorizontal: 8 },
  pools: { flexDirection: 'row', gap: 6 },
  box: { minHeight: 44, minWidth: 88, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  label: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
});
