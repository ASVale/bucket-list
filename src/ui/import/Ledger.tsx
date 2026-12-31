import { memo, useEffect, useMemo, useRef } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';

import { columnLetter, IGNORE, isBlank, textOf, type Plan, type Sheet, type SheetRow } from '@/core/import';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { grown, PLAIN } from '@/ui/a11y/textScale';

import { colors, minTouch, space } from '../tokens';
import { labelOf } from './sheetStore';

const ROW = 36;
const NUMBER = 46;
const LETTERS = 24;
const STRIP = 50;
/** The pale green of analysis paper, and its red double line. */
const PAPER = '#FBFBF4';
const LINE = '#CBDDCF';
const PRINT = '#5F7D68';

const widthOf = (sheet: Sheet, column: number) => {
  let most = 0;
  for (const row of sheet.rows.slice(0, 40)) most = Math.max(most, Math.min(26, textOf(row.cells[column]).length));
  return Math.round(Math.max(104, Math.min(218, most * 8.2 + 24)));
};

export interface LedgerProps {
  sheet: Sheet;
  plan: Plan;
  height: number;
  /** At least this wide, however few columns there are. */
  width: number;
  /** The column being looked at. */
  selected?: number | null;
  onColumn?: (column: number) => void;
  /** Rows that will not come in, by their number: struck through. */
  skipped?: ReadonlySet<number>;
  /** Rows with something in them that could not be used: marked in the margin. */
  troubled?: ReadonlySet<number>;
}

/**
 * The spreadsheet as a sheet of analysis paper, with a gummed strip over each
 * column saying what it will become. Columns and rows that stay behind are pale.
 */
export const Ledger = memo(function Ledger(props: LedgerProps) {
  const { sheet, plan, height, width, selected = null, onColumn, skipped, troubled } = props;
  // Rows and columns are ruled wider for larger words.
  const big = grown(useWindowDimensions().fontScale, PLAIN);
  const widths = useMemo(() => Array.from({ length: sheet.width }, (_, column) => Math.round(widthOf(sheet, column) * big)), [sheet, big]);
  const total = NUMBER * big + widths.reduce((sum, one) => sum + one, 0);
  const spare = Math.max(0, width - total);
  const headings = plan.headings === null ? null : sheet.rows[plan.headings].number;
  const left = plan.columns.map(({ target }) => target === IGNORE);

  const reduced = useReducedMotion();
  const across = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    if (selected === null) return;
    const from = NUMBER * big + widths.slice(0, selected).reduce((sum, one) => sum + one, 0);
    across.current?.scrollTo({ x: Math.max(0, from - width / 3), animated: !reduced });
  }, [selected, widths, width, reduced, big]);

  return (
    <View style={[styles.sheet, { height, width }]}>
      <ScrollView ref={across} horizontal showsHorizontalScrollIndicator contentContainerStyle={{ width: total + spare }}>
        <View style={{ width: total + spare, height }}>
          <View style={[styles.strips, { height: STRIP * big }]}>
            <View style={{ width: NUMBER * big }} />
            {plan.columns.map(({ target }, column) => (
              <Strip
                key={column}
                letter={columnLetter(column)}
                target={target}
                width={widths[column]}
                big={big}
                selected={selected === column}
                onPress={onColumn && (() => onColumn(column))}
              />
            ))}
          </View>
          <View style={[styles.letters, { height: LETTERS * big }]} aria-hidden>
            <View style={{ width: NUMBER * big }} />
            {widths.map((one, column) => (
              <Text key={column} maxFontSizeMultiplier={PLAIN} style={[styles.letter, { width: one }]}>
                {columnLetter(column)}
              </Text>
            ))}
          </View>
          <FlatList
            data={sheet.rows}
            keyExtractor={(row) => String(row.number)}
            getItemLayout={(_, index) => ({ length: ROW * big, offset: ROW * big * index, index })}
            initialNumToRender={20}
            windowSize={5}
            style={styles.fill}
            renderItem={({ item, index }) => (
              <Row
                row={item}
                widths={widths}
                big={big}
                left={left}
                selected={selected}
                kind={
                  item.number === headings ? 'headings'
                  : plan.headings !== null && index < plan.headings ? 'above'
                  : skipped?.has(item.number) ? 'skipped' : 'in'
                }
                troubled={troubled?.has(item.number) ?? false}
              />
            )}
          />
          <View pointerEvents="none" style={[styles.margin, { left: NUMBER * big - 4 }]} />
        </View>
      </ScrollView>
    </View>
  );
});

type RowKind = 'headings' | 'above' | 'skipped' | 'in';

const Row = memo(function Row({ row, widths, big, left, selected, kind, troubled }: {
  row: SheetRow;
  widths: readonly number[];
  big: number;
  left: readonly boolean[];
  selected: number | null;
  kind: RowKind;
  troubled: boolean;
}) {
  const out = kind === 'skipped' || kind === 'above';
  return (
    <View
      style={[styles.row, { height: ROW * big }, kind === 'headings' && styles.headings]}
      accessible
      accessibilityLabel={`Row ${row.number}${kind === 'headings' ? ', headings' : out ? ', left out' : ''}: ${row.cells
        .filter((cell) => !isBlank(cell)).map((cell) => textOf(cell).slice(0, 80)).join(', ')}`}>
      <View style={[styles.numberCell, { width: NUMBER * big }]}>
        {troubled ? <View style={styles.trouble} /> : null}
        <Text maxFontSizeMultiplier={PLAIN} style={styles.number}>{row.number}</Text>
      </View>
      {widths.map((width, column) => (
        <View key={column} style={[styles.cell, { width, height: ROW * big - 1 }, selected === column && styles.selected]}>
          <Text
            numberOfLines={1}
            maxFontSizeMultiplier={PLAIN}
            style={[
              styles.text,
              kind === 'headings' && styles.headingText,
              (out || left[column]) && styles.pale,
              kind === 'skipped' && styles.struck,
            ]}>
            {textOf(row.cells[column]).slice(0, 120).replace(/\s+/g, ' ')}
          </Text>
        </View>
      ))}
    </View>
  );
});

/** What a column is, on a strip of gummed paper. Pressing it changes it. */
function Strip({ letter, target, width, big, selected, onPress }: {
  letter: string;
  target: string;
  width: number;
  big: number;
  selected: boolean;
  onPress?: () => void;
}) {
  const label = labelOf(target);
  const out = target === IGNORE;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Column ${letter}: ${label}. Change it`}
      aria-selected={selected}
      disabled={!onPress}
      onPress={() => {
        haptic.step();
        onPress?.();
      }}
      style={({ pressed }) => [styles.strip, { width, height: STRIP * big, opacity: pressed ? 0.6 : 1 }]}>
      <View
        style={[
          styles.gummed,
          out && styles.gummedOut,
          target === 'title' && !selected && styles.gummedName,
          selected && styles.gummedOn,
        ]}>
        <Text numberOfLines={1} maxFontSizeMultiplier={PLAIN} style={[styles.gummedText, out && styles.gummedTextOut]}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const EXAMPLE = [
  ['Film', 'Watched on', 'Stars', 'Notes'],
  ['Paddington 2', '14/03/2024', '★★★★★', 'Cried. Twice.'],
  ['Aftersun', '02/11/2023', '★★★★', ''],
  ['Heat', '', '', 'Dad says see it'],
];

/** A sheet with nothing on it yet but a pencilled example of what could be. */
export function BlankLedger({ width, height, over }: { width: number; height: number; over: boolean }) {
  const big = grown(useWindowDimensions().fontScale, PLAIN);
  const columns = Math.max(2, Math.min(4, Math.floor((width - NUMBER * big) / (112 * big))));
  const each = (width - NUMBER * big) / columns;
  const rows = Math.ceil((height - LETTERS * big) / (ROW * big));
  return (
    <View style={[styles.sheet, { width, height }, over && styles.over]} aria-hidden>
      <View style={[styles.letters, { height: LETTERS * big }]}>
        <View style={{ width: NUMBER * big }} />
        {Array.from({ length: columns }, (_, column) => (
          <Text key={column} maxFontSizeMultiplier={PLAIN} style={[styles.letter, { width: each }]}>{columnLetter(column)}</Text>
        ))}
      </View>
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={[styles.row, { height: ROW * big }]}>
          <View style={[styles.numberCell, { width: NUMBER * big }]}>
            <Text maxFontSizeMultiplier={PLAIN} style={styles.number}>{index + 1}</Text>
          </View>
          {Array.from({ length: columns }, (_, column) => (
            <View key={column} style={[styles.cell, { width: each, height: ROW * big - 1 }]}>
              <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={PLAIN} style={[styles.pencilled, index === 0 && styles.pencilledHeading]}>
                {EXAMPLE[index]?.[column] ?? ''}
              </Text>
            </View>
          ))}
        </View>
      ))}
      <View pointerEvents="none" style={[styles.margin, { left: NUMBER * big - 4 }]} />
    </View>
  );
}

/** Pencil hatching, for a key to what is left out. */
export function Hatch() {
  return (
    <Svg width={26} height={16} aria-hidden>
      <Defs>
        <Pattern id="ledger-hatch" width={6} height={6} patternUnits="userSpaceOnUse">
          <Path d="M0 6L6 0" stroke={colors.pencil} strokeWidth={0.9} />
        </Pattern>
      </Defs>
      <Rect width={26} height={16} fill="url(#ledger-hatch)" />
    </Svg>
  );
}

/** One paper tab for each sheet in the workbook, along the bottom as in Excel. */
export function SheetTabs({ sheets, at, onChange }: { sheets: readonly Sheet[]; at: number; onChange: (at: number) => void }) {
  const big = grown(useWindowDimensions().fontScale, PLAIN);
  if (sheets.length < 2) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.tabs}
      contentContainerStyle={[styles.tabsInner, { paddingLeft: NUMBER }]}
      accessibilityRole="tablist"
      accessibilityLabel="Sheets in the file">
      {sheets.map((sheet, index) => (
        <Pressable
          key={index}
          accessibilityRole="tab"
          aria-selected={index === at}
          accessibilityLabel={`${sheet.name || `Sheet ${index + 1}`}, ${sheet.rows.length} rows`}
          onPress={() => {
            haptic.step();
            onChange(index);
          }}
          style={[styles.tab, { maxWidth: 180 * big }, index === at && styles.tabOn]}>
          <Text numberOfLines={1} maxFontSizeMultiplier={PLAIN} style={[styles.tabText, index === at && styles.tabTextOn]}>
            {sheet.name || `Sheet ${index + 1}`}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  sheet: { backgroundColor: PAPER, overflow: 'hidden', borderRadius: 2, boxShadow: '1px 5px 14px rgba(40,28,10,0.26)' },
  over: { backgroundColor: '#FFF6C9' },
  strips: { flexDirection: 'row', height: STRIP, backgroundColor: '#EEF3EA' },
  strip: { height: STRIP, justifyContent: 'center', paddingHorizontal: 5 },
  gummed: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: space.sm,
    backgroundColor: '#FFFEFA',
    borderWidth: 1.5,
    borderColor: '#B4363B',
    borderRadius: 4,
    boxShadow: '1px 2px 3px rgba(40,28,10,0.18)',
  },
  gummedName: { backgroundColor: '#FFF1A8' },
  gummedOn: { backgroundColor: colors.highlighter, borderColor: colors.ink },
  gummedOut: { backgroundColor: 'transparent', borderColor: colors.pencil, borderStyle: 'dashed', borderWidth: 1, boxShadow: 'none' },
  gummedText: { fontFamily: font.inter.semibold, fontSize: 13, color: colors.ink },
  gummedTextOut: { fontFamily: font.inter.regular, color: '#5F5A50' },
  letters: { flexDirection: 'row', height: LETTERS, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: LINE, backgroundColor: '#EEF3EA' },
  letter: { textAlign: 'center', fontFamily: font.mono.medium, fontSize: 11, color: PRINT },
  row: { height: ROW, flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: LINE },
  headings: { backgroundColor: '#F1F6EC' },
  numberCell: { width: NUMBER, alignItems: 'center', justifyContent: 'center' },
  number: { fontFamily: font.mono.regular, fontSize: 11, color: PRINT },
  trouble: { position: 'absolute', left: 4, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.margin },
  margin: { position: 'absolute', left: NUMBER - 4, top: 0, bottom: 0, width: 3, borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#E3A6A2' },
  cell: { height: ROW - 1, justifyContent: 'center', paddingHorizontal: 9, borderRightWidth: 1, borderRightColor: LINE },
  selected: { backgroundColor: 'rgba(255,225,77,0.28)' },
  text: { fontFamily: font.inter.regular, fontSize: 13, color: colors.ink },
  headingText: { fontFamily: font.inter.bold },
  pale: { color: '#8C877B' },
  struck: { textDecorationLine: 'line-through' },
  pencilled: { fontFamily: font.caveat.bold, fontSize: 18, lineHeight: 23, color: '#8A8577', paddingRight: 4 },
  pencilledHeading: { color: '#5F5A50' },
  tabs: { flexGrow: 0, marginTop: -1 },
  tabsInner: { paddingLeft: NUMBER, paddingRight: space.lg, gap: 3 },
  tab: {
    minHeight: minTouch,
    maxWidth: 180,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderBottomLeftRadius: 9,
    borderBottomRightRadius: 9,
    backgroundColor: '#DCE5D8',
    boxShadow: '1px 3px 5px rgba(40,28,10,0.16)',
  },
  tabOn: { backgroundColor: PAPER },
  tabText: { fontFamily: font.inter.medium, fontSize: 13, color: '#4F5F53' },
  tabTextOn: { fontFamily: font.inter.bold, color: colors.ink },
});
