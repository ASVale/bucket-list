import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import type { ItemView } from '@/core';
import { getCollection, useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useWordSize } from '../sketch/useWordSize';
import { WhoReads } from '../social/group/WhoReads';
import { colors } from '../tokens';

const LINE = 34;
const MIN_LINES = 2;

/** Save a note, unless the item has been taken off the list meanwhile. */
function saveNote(listId: string, itemId: string, draft: string) {
  const store = useStore.getState();
  const exists =
    getCollection(listId)?.items.some((item) => item.id === itemId) ||
    store.trackers[listId]?.customItems.some((item) => item.id === itemId);
  if (exists) store.setNote(listId, itemId, draft);
}

/**
 * The user's own note, in their handwriting, on ruled lines. Saved when the
 * field loses focus and when the sheet closes, however it is closed. Under it is
 * who can read it: every place a note is written has to say.
 */
export function NoteField({ listId, item, toRate }: {
  listId: string;
  item: ItemView;
  /** It is being rated as well, so who would see that is said too. */
  toRate?: boolean;
}) {
  // null = not being edited, so the saved note shows (it may change elsewhere).
  const [draft, setDraft] = useState<string | null>(null);
  const [lines, setLines] = useState(MIN_LINES);
  const [focused, setFocused] = useState(false);
  const unsaved = useRef<string | null>(null);
  const itemId = item.id;
  // The ruling keeps up with the writing.
  const line = LINE * useWordSize().scale;

  const flush = useCallback(() => {
    if (unsaved.current !== null) saveNote(listId, itemId, unsaved.current);
    unsaved.current = null;
  }, [listId, itemId]);

  useEffect(() => flush, [flush]);

  return (
    <View>
      <View style={styles.paper}>
        {Array.from({ length: lines }, (_, index) => (
          <View
            key={index}
            style={[styles.rule, focused && styles.ruleFocused, { top: (index + 1) * line - 1 }]}
          />
        ))}
        <TextInput maxFontSizeMultiplier={PLAIN}
          accessibilityLabel={`Your note about ${item.title}`}
          multiline
          scrollEnabled={false}
          value={draft ?? item.note ?? ''}
          placeholder="Jot something down…"
          placeholderTextColor={colors.pencil}
          selectionColor={colors.ink}
          onChangeText={(text) => {
            unsaved.current = text;
            setDraft(text);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            flush();
            setDraft(null);
          }}
          onContentSizeChange={(event) => {
            const needed = Math.round(event.nativeEvent.contentSize.height / line);
            setLines(Math.max(MIN_LINES, needed));
          }}
          style={[styles.input, { minHeight: lines * line }]}
        />
      </View>
      <WhoReads listId={listId} itemId={itemId} toRate={toRate} />
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { position: 'relative' },
  rule: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: colors.rule },
  ruleFocused: { backgroundColor: colors.pencil },
  input: {
    fontFamily: font.caveat.semibold,
    fontSize: 25,
    lineHeight: LINE,
    color: colors.ink,
    padding: 0,
    paddingTop: 0,
    paddingBottom: 0,
    margin: 0,
    textAlignVertical: 'top',
    // The browser's focus box; the lines under the note darken instead.
    outlineColor: 'transparent',
  },
});
