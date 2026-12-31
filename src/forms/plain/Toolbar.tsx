import IconAdjustmentsHorizontal from '@tabler/icons-react-native/IconAdjustmentsHorizontal';
import IconSearch from '@tabler/icons-react-native/IconSearch';
import IconX from '@tabler/icons-react-native/IconX';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import type { SortKey, Stats, Wording } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { LiveText } from '@/ui/a11y/Live';
import { PLAIN } from '@/ui/a11y/textScale';
import { TextButton } from '@/ui/sketch/buttons';
import { colors, minTouch, space, type } from '@/ui/tokens';

import { Choice } from './Choice';
import { MAX_FONT_SCALE, type PageMetrics } from './metrics';
import type { ArrangementState } from './useArrangement';
import { sortLabels } from './wording';

interface ToolbarProps {
  state: ArrangementState;
  stats: Stats;
  wording: Wording;
  metrics: PageMetrics;
}

const SORTS: SortKey[] = ['rank', 'az', 'recent', 'score'];
const DUE = { overdue: 'Overdue', soon: 'Due soon' } as const;

/**
 * The counts, which are also the status filter; search; and a drawer with the
 * order and the sections. One line until asked for more, and each drawer line
 * scrolls sideways, so it never grows into a wall.
 */
export function Toolbar({ state, stats, wording, metrics }: ToolbarProps) {
  const { arrangement, usual, change, clearFilters, groups, tags, dueCounts, matching, narrowed } = state;
  const { status, sort, group, tag, due, query } = arrangement;
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const labels = sortLabels(wording);
  const setAside = Boolean(group || tag || due || sort !== usual);

  const notes = [
    narrowed ? `${matching.length} of ${stats.total} match` : null,
    // The search box is closed while the other drawer is open.
    open && query.trim() ? `“${query.trim()}”` : null,
    group,
    tag,
    due && DUE[due],
    sort === usual ? null : labels[sort],
  ].filter(Boolean);

  return (
    <View style={styles.bar}>
      <View style={styles.line}>
        <IconButton
          width={metrics.margin}
          label={searching ? 'Close search' : 'Search this list'}
          expanded={searching && !open}
          onPress={() => {
            if (open && searching) {
              setOpen(false);
              return;
            }
            if (searching) change({ query: '' });
            // One drawer at a time, so the list keeps most of the screen. What
            // was chosen in the other still applies, and the line below says so.
            setOpen(false);
            setSearching(!searching);
          }}>
          <IconSearch size={20} color={colors.ink} strokeWidth={searching ? 2.6 : 1.8} />
        </IconButton>
        <ScrollView
          horizontal
          style={styles.sideways}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          accessibilityRole="tablist"
          contentContainerStyle={styles.tabs}>
          <Choice
            role="tab"
            label="All"
            count={stats.total}
            accessibilityLabel={`All ${stats.total}`}
            active={status === 'all'}
            onPress={() => change({ status: 'all' })}
          />
          <Choice
            role="tab"
            label={wording.todo}
            count={stats.todo}
            active={status === 'todo'}
            onPress={() => change({ status: 'todo' })}
          />
          <Choice
            role="tab"
            label={wording.done}
            count={stats.done}
            active={status === 'done'}
            onPress={() => change({ status: 'done' })}
          />
        </ScrollView>
        <IconButton
          width={metrics.control}
          label={open ? 'Hide order and sections' : 'Order and sections'}
          expanded={open}
          onPress={() => {
            if (!query) setSearching(false);
            setOpen(!open);
          }}>
          <IconAdjustmentsHorizontal size={20} color={colors.ink} strokeWidth={open ? 2.6 : 1.8} />
          {setAside && !open ? <View style={styles.flag} /> : null}
        </IconButton>
      </View>

      {searching && !open ? (
        <View style={[styles.line, styles.ruled]}>
          <TextInput
            ref={field}
            autoFocus
            value={query}
            onChangeText={(text) => change({ query: text })}
            placeholder={`Find a ${wording.noun}`}
            placeholderTextColor={colors.pencil}
            accessibilityLabel={`Find a ${wording.noun} by name, detail or note`}
            autoCorrect={false}
            returnKeyType="search"
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[styles.input, { marginLeft: metrics.margin + space.md }]}
          />
          {query ? (
            <IconButton
              width={metrics.control}
              label="Clear the search"
              onPress={() => {
                change({ query: '' });
                field.current?.focus();
              }}>
              <IconX size={18} color={colors.ink} strokeWidth={2} />
            </IconButton>
          ) : null}
        </View>
      ) : null}

      {open ? (
        <View accessibilityRole="toolbar">
          <Drawer label="Order" metrics={metrics}>
            {(dueCounts.any || sort === 'due' ? [SORTS[0], 'due' as const, ...SORTS.slice(1)] : SORTS).map((key) => (
              <Choice
                key={key}
                label={labels[key]}
                accessibilityLabel={`Order: ${labels[key]}`}
                active={sort === key}
                onPress={() => change({ sort: key })}
              />
            ))}
          </Drawer>
          {dueCounts.any || due ? (
            <Drawer label="Due" metrics={metrics}>
              {(['overdue', 'soon'] as const).map((key) => (
                <Choice
                  key={key}
                  role="button"
                  label={DUE[key]}
                  count={dueCounts[key]}
                  accessibilityLabel={`${DUE[key]}, ${dueCounts[key]}`}
                  active={due === key}
                  disabled={dueCounts[key] === 0 && due !== key}
                  onPress={() => change({ due: due === key ? undefined : key })}
                />
              ))}
            </Drawer>
          ) : null}
          {groups.length > 1 ? (
            <Drawer label="Section" metrics={metrics}>
              {groups.map((name) => (
                <Choice
                  key={name}
                  role="button"
                  label={name}
                  active={group === name}
                  onPress={() => change({ group: group === name ? undefined : name })}
                />
              ))}
            </Drawer>
          ) : null}
          {tags.length > 1 ? (
            <Drawer label="Tag" metrics={metrics}>
              {tags.map((name) => (
                <Choice
                  key={name}
                  role="button"
                  label={name}
                  active={tag === name}
                  onPress={() => change({ tag: tag === name ? undefined : name })}
                />
              ))}
            </Drawer>
          ) : null}
        </View>
      ) : null}

      {notes.length > 0 ? (
        <View style={[styles.line, styles.ruled, styles.notes]}>
          <LiveText
            numberOfLines={metrics.large ? undefined : 1}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[styles.notesText, { marginLeft: metrics.margin + space.md }]}>
            {notes.join(' · ')}
          </LiveText>
          <TextButton
            label="Clear"
            accessibilityLabel="Clear the search, sections and order"
            onPress={() => {
              clearFilters();
              change({ sort: usual });
              setSearching(false);
            }}
            style={styles.clear}
          />
        </View>
      ) : null}
    </View>
  );
}

function Drawer({ label, metrics, children }: { label: string; metrics: PageMetrics; children: ReactNode }) {
  const { margin, large } = metrics;
  const heading = (
    <Text
      maxFontSizeMultiplier={PLAIN}
      style={[styles.drawerLabel, large ? { marginLeft: margin + space.xs, marginRight: space.sm } : { width: margin }]}>
      {label}
    </Text>
  );
  return (
    <View style={[styles.line, styles.ruled]}>
      {large ? null : heading}
      <ScrollView
        horizontal
        style={styles.sideways}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.tabs}>
        {/* Too big for the margin, so it goes at the head of its own line. */}
        {large ? heading : null}
        {children}
      </ScrollView>
    </View>
  );
}

interface IconButtonProps {
  width: number;
  label: string;
  expanded?: boolean;
  onPress: () => void;
  children: ReactNode;
}

function IconButton({ width, label, expanded, onPress, children }: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-expanded={expanded}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.icon, { width, opacity: pressed ? 0.5 : 1 }]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.paper,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderTopColor: colors.rule,
    borderBottomColor: colors.pencil,
  },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: minTouch },
  ruled: { borderTopWidth: 1, borderTopColor: colors.rule },
  tabs: { alignItems: 'center', paddingLeft: 2, paddingRight: space.md },
  sideways: { flex: 1, minWidth: 0 },
  icon: { flexShrink: 0, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  flag: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: colors.ink,
    backgroundColor: colors.highlighter,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: minTouch,
    padding: 0,
    fontFamily: font.inter.regular,
    fontSize: type.body,
    color: colors.ink,
    // Chrome draws its own focus ring at any width; the dark icon marks focus here.
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  drawerLabel: {
    flexShrink: 0,
    textAlign: 'center',
    fontFamily: font.inter.regular,
    fontSize: type.small,
    color: colors.pencil,
  },
  notes: { minHeight: 36 },
  notesText: { flex: 1, fontFamily: font.mono.regular, fontSize: 12, color: colors.ink },
  clear: { paddingHorizontal: space.md, alignSelf: 'center' },
});
