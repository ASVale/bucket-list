import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { lengthOf, normaliseLine } from '@/core';
import { getCollection, TEXT_LIMITS, useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { PencilField } from '../sketch/PencilField';
import { useWordSize } from '../sketch/useWordSize';
import { colors, space } from '../tokens';
import { scrapText } from './scraps';

const ENGRAVED = '#6E4F2A';

/** The bookplate: whose list this is, in a frame. Tap the name to change it. */
export function NamePlate({ listId, title, below }: { listId: string; title: string; below: string }) {
  // null = not being edited.
  const [draft, setDraft] = useState<string | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  // In big words the name may want more than one line.
  const { large } = useWordSize();
  const [tall, setTall] = useState(52);
  const unsaved = useRef<string | null>(null);

  const save = useCallback(() => {
    const name = unsaved.current === null ? '' : normaliseLine(unsaved.current);
    unsaved.current = null;
    // A blank name keeps the old one; one too long is cut, as the count warned.
    if (name && getCollection(listId)) useStore.getState().renameList(listId, name);
  }, [listId]);
  useEffect(() => save, [save]);

  const over = lengthOf(normaliseLine(draft ?? '')) - TEXT_LIMITS.listTitle;
  const { width: w, height: h } = size;
  const corner = (x: number, y: number, sx: number, sy: number) =>
    `M${x} ${y + 20 * sy}Q${x + 3 * sx} ${y + 3 * sy} ${x + 20 * sx} ${y}` +
    `M${x + 5 * sx} ${y + 13 * sy}Q${x + 12 * sx} ${y + 12 * sy} ${x + 13 * sx} ${y + 5 * sy}`;

  return (
    <View
      style={styles.plate}
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}>
      {w > 0 ? (
        <View pointerEvents="none" style={styles.frame} aria-hidden>
          <Svg width={w} height={h}>
            <Rect x={7} y={7} width={w - 14} height={h - 14} fill="none" stroke={ENGRAVED} strokeWidth={2} />
            <Rect x={11.5} y={11.5} width={w - 23} height={h - 23} fill="none" stroke={ENGRAVED} strokeWidth={0.7} />
            <Path
              d={corner(17, 17, 1, 1) + corner(w - 17, 17, -1, 1) + corner(17, h - 17, 1, -1) + corner(w - 17, h - 17, -1, -1)}
              fill="none"
              stroke={ENGRAVED}
              strokeWidth={1.1}
              strokeLinecap="round"
            />
          </Svg>
        </View>
      ) : null}
      <Text maxFontSizeMultiplier={PLAIN} style={styles.printed}>This list is called</Text>
      <PencilField
        value={draft ?? title}
        accessibilityLabel="Name of the list"
        accessibilityHint="Saved when you leave the field"
        onChangeText={(text) => {
          unsaved.current = text;
          setDraft(text);
        }}
        onBlur={() => {
          save();
          setDraft(null);
        }}
        returnKeyType="done"
        multiline={large}
        scrollEnabled={!large}
        submitBehavior="blurAndSubmit"
        onContentSizeChange={(event) => setTall(Math.max(52, Math.ceil(event.nativeEvent.contentSize.height)))}
        maxFontSizeMultiplier={PLAIN}
        style={[
          styles.name,
          { fontSize: title.length > 26 ? 23 : title.length > 18 ? 27 : large ? 29 : 33 },
          large && { minHeight: tall },
        ]}
      />
      {over > 0 ? (
        <Text maxFontSizeMultiplier={PLAIN} style={scrapText.problem}>{over} letters too long: the end will be cut off</Text>
      ) : draft !== null && !draft.trim() ? (
        <Text maxFontSizeMultiplier={PLAIN} style={scrapText.problem}>Left blank, it keeps its old name</Text>
      ) : (
        <Text maxFontSizeMultiplier={PLAIN} style={styles.below}>{below}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  plate: {
    backgroundColor: '#FBF4E1',
    paddingHorizontal: 34,
    paddingVertical: 28,
    alignItems: 'center',
    boxShadow: '2px 5px 11px rgba(40,28,10,0.3)',
  },
  frame: { ...StyleSheet.absoluteFill },
  printed: { fontFamily: font.inter.medium, fontSize: 13, color: ENGRAVED },
  name: {
    alignSelf: 'stretch',
    minHeight: 52,
    padding: 0,
    marginVertical: space.xs,
    textAlign: 'center',
    fontFamily: font.caveat.bold,
    color: '#1D2B53',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(110,79,42,0.5)',
   
  },
  below: { fontFamily: font.mono.regular, fontSize: 12, lineHeight: 20, color: colors.pencil, textAlign: 'center' },
});
