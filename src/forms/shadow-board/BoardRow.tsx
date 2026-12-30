import IconCheck from '@tabler/icons-react-native/IconCheck';
import { memo, use } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { font } from '@/theme/fonts';

import { Drawn, Words } from './Drawn';
import { boardRepeat, pegboardSheet, railSheet, roomSheet } from './draw/board';
import type { DueTag } from './dueTag';
import type { Metrics } from './metrics';
import { C } from './palette';
import type { BoardRowData, RoomSign } from './rows';
import { Slot } from './Slot';
import { Stencil } from './Stencil';
import { fitStencil } from './lettering';
import type { Hanging } from './useHanging';
import { BoardWordsContext } from './wording';

/** A stretch of bare board, `from` points down it. */
export const Hardboard = memo(function Hardboard({ metrics: m, from, height }: { metrics: Metrics; from: number; height: number }) {
  const sheet = pegboardSheet(m.width, m.pitch);
  const repeat = boardRepeat(m.pitch);
  const over = ((from % repeat) + repeat) % repeat;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.board]}>
      {/* A point more than asked for, so that no line shows where two rows meet. */}
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: height + 1, overflow: 'hidden' }}>
        {Array.from({ length: Math.ceil((height + 1 + over) / repeat) }, (_, i) => (
          <Drawn key={i} sheet={sheet} y={i * repeat - over} />
        ))}
      </View>
    </View>
  );
});

export interface BoardRowProps {
  row: BoardRowData;
  metrics: Metrics;
  tags: ReadonlyMap<string, DueTag>;
  /** Set only on the row it is in. */
  landedId: string | null;
  /** The one lit up, likewise. */
  glowId: string | null;
  hanging: Hanging;
  onOpen(id: string): void;
}

/**
 * On the web, one row's insides cannot move anything outside it. Said out loud,
 * a row that comes in or goes does not have the whole list laid out again.
 */
const ALONE = Platform.OS === 'web' ? ({ contain: 'layout style' } as object) : undefined;

/** One row of hooks, with the names of the rooms painted above it. */
export const BoardRow = memo(function BoardRow({ row, metrics: m, tags, landedId, glowId, hanging, onOpen }: BoardRowProps) {
  return (
    <View style={[{ height: row.height }, ALONE]}>
      <Hardboard metrics={m} from={row.top} height={row.height} />
      {row.batten ? <Batten says={row.batten} metrics={m} /> : null}
      {row.signs.map((sign) => (
        <RoomName key={sign.title} sign={sign} metrics={m} />
      ))}
      {row.slots.map(({ slot, x, w }) => (
        <Slot
          key={slot.id}
          slot={slot}
          metrics={m}
          x={x}
          w={w}
          boardY={row.top + row.headed}
          tag={tags.get(slot.id) ?? null}
          landed={landedId === slot.id}
          glowing={glowId === slot.id}
          hanging={hanging}
          onOpen={onOpen}
        />
      ))}
    </View>
  );
});

/** A steel batten screwed across: below it is everything that is not on the shortlist. */
function Batten({ says, metrics: m }: { says: string; metrics: Metrics }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={says} style={{ position: 'absolute', left: 0, right: 0, top: 8, height: 28, alignItems: 'center', justifyContent: 'center' }}>
      <Drawn sheet={railSheet(m.width, 28)} />
      <Stencil text={says} color={C.cream} width={m.width - 40} size={11 * m.text} minSize={7} align="center" />
    </View>
  );
}

function RoomName({ sign, metrics: m }: { sign: RoomSign; metrics: Metrics }) {
  const words = use(BoardWordsContext);
  const { title, x, w, got, total } = sign;
  const complete = got === total;
  const letter = 12.5 * (1 + (m.text - 1) * 0.8);
  const tight = w < 150;
  const tally = complete ? words.allBack : tight ? `${got}/${total}` : `${got} of ${total}${words.back}`;
  const tallyW = Math.round((complete ? 78 : tight ? 38 : 28 + tally.length * 5) * m.text);
  const most = w - tallyW - 26;
  const fit = fitStencil(title, { width: most, max: letter, min: letter * 0.7 });
  const nameW = fit ? fit.width : Math.min(most, title.length * letter * 0.62);
  const h = letter + 9;
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={`${title}: ${got} of ${total} ${words.done}`}
      style={{ position: 'absolute', left: x, top: m.headHeight - h - 3, width: w, height: h, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <View style={{ width: nameW + 16, height: h, justifyContent: 'center', paddingLeft: 8 }}>
        <Drawn sheet={roomSheet(nameW + 16, h)} />
        <Stencil text={title} color={C.line} width={most} size={letter} />
      </View>
      <View style={styles.stripe} />
      <View style={[styles.tally, { width: tallyW, height: h }]}>
        <Drawn sheet={roomSheet(tallyW, h)} />
        {complete ? (
          // In a View of its own, or web paints it under the plate.
          <View>
            <IconCheck size={13 * m.text} color={C.amberInk} strokeWidth={3.6} />
          </View>
        ) : null}
        <Words style={[styles.tallyText, { fontSize: 14 * m.text, lineHeight: 17 * m.text }, complete && { color: C.amberInk }]}>{tally}</Words>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  board: { backgroundColor: C.board },
  stripe: { flex: 1, height: 2.2, backgroundColor: C.shadow, opacity: 0.72 },
  tally: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  tallyText: { fontFamily: font.barlow.bold, letterSpacing: 0.4, textTransform: 'uppercase', color: C.line },
});
