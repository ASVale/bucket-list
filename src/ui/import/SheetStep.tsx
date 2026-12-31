import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { textOf, type ProblemWords } from '@/core/import';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Scrap, scrapText } from '../listsettings/scraps';
import { Chip } from '../sheets/Chip';
import { InkButton, TextButton } from '../sketch/buttons';
import { PencilField } from '../sketch/PencilField';
import { colors, space } from '../tokens';
import { BlankLedger, Ledger, SheetTabs } from './Ledger';
import { saveTemplate } from './saveSheet';
import { useSheet, type Source } from './sheetStore';
import { sheetLine, sheetNotes } from './words';
import { Lined } from '../Lined';
import { LiveView } from '../a11y/Live';

/** Rows offered as the one with the headings. */
const FIRST_ROWS = 5;

/** Ways in: a file, or cells pasted. */
export function GetSheet({ width, onChoose, onPaste, onLetterboxd, reading, over, drawn }: {
  width: number;
  onChoose: () => void;
  onPaste: (text: string) => void;
  /** Off to the page for what Letterboxd gives its members. */
  onLetterboxd?: () => void;
  /** One is being read. */
  reading: boolean;
  /** A file is being held over the page. */
  over: boolean;
  /** Draw the blank sheet here, where there is no room for it alongside. */
  drawn: boolean;
}) {
  const problem = useSheet((state) => state.problem);
  const [text, setText] = useState('');
  const [told, setTold] = useState<string | null>(null);
  const paste = () => {
    if (text.trim()) onPaste(text);
  };

  return (
    <View>
      <Text style={styles.lead}>
        Films you have seen, pubs you have been to: any sheet with a name on each row will do. You will see what comes of it before anything is made.
      </Text>
      {drawn ? (
        <View style={styles.blank}>
          <BlankLedger width={width} height={LEDGER_BLANK} over={over} />
        </View>
      ) : null}
      {problem ? <Problem problem={problem} /> : null}
      <InkButton
        label={reading ? 'Reading it…' : 'Choose a file'}
        accessibilityLabel={reading ? 'Reading the file' : 'Choose a spreadsheet file'}
        onPress={() => (reading ? undefined : onChoose())}
      />
      <Text style={styles.under}>
        {Platform.OS === 'web' && !drawn ? 'Or drop it anywhere on this page. ' : ''}Excel (.xlsx) or CSV, up to 5 MB.
      </Text>

      {onLetterboxd ? (
        <View style={styles.other}>
          <Text style={styles.heading} accessibilityRole="header">Films on Letterboxd?</Text>
          <Text style={scrapText.quiet}>The file it gives you comes in whole: diary, stars, reviews and watchlist.</Text>
          <TextButton label="Bring in from Letterboxd" onPress={onLetterboxd} />
        </View>
      ) : null}

      <Text style={styles.heading} accessibilityRole="header">Or paste the cells</Text>
      <Text style={scrapText.quiet}>Copy them in Excel, Numbers or Google Sheets, headings and all.</Text>
      <PencilField
        multiline
        value={text}
        onChangeText={(next) => {
          // Several cells arriving at once were pasted, so there is nothing to wait for.
          const pasted = next.length - text.length > 3 && /[\t\n]/.test(next.trim());
          setText(pasted ? '' : next);
          if (pasted) onPaste(next);
        }}
        placeholder="Paste here"
        placeholderTextColor={colors.pencil}
        accessibilityLabel="Paste cells copied from a spreadsheet"
        maxFontSizeMultiplier={PLAIN}
        style={styles.paste}
      />
      {text.trim() ? <TextButton label="Read what is written here" onPress={paste} /> : null}

      <View style={styles.foot}>
        <Text style={scrapText.quiet}>Rather start from the right headings?</Text>
        <TextButton
          label="Get a blank sheet to fill in"
          onPress={() => {
            void saveTemplate().then((handed) =>
              setTold(handed === 'failed' ? 'That did not work. Try again.' : handed === 'downloaded' ? 'Saved as “Blank list.csv”.' : 'Passed on.'),
            );
          }}
        />
        <LiveView>{told ? <Text style={scrapText.good}>{told}</Text> : null}</LiveView>
        <Text style={styles.private}>
          It is read here, on this device, and forgotten when you leave this page. The file is not sent anywhere.
        </Text>
      </View>
    </View>
  );
}

const LEDGER_BLANK = 170;

export function Problem({ problem }: { problem: ProblemWords }) {
  return (
    <LiveView how="assertive" says={`${problem.title} ${problem.advice}`} style={styles.problem}>
      <Scrap colour="#FFF1A8" tilt={-0.5}>
        <Text style={styles.problemTitle}>{problem.title}</Text>
        <Text style={scrapText.body}>{problem.advice}</Text>
      </Scrap>
    </LiveView>
  );
}

/** What was found, which row is headings, and what could not be read. */
export function SheetFound({ source, width, drawn, onAnother }: {
  source: Source;
  width: number;
  drawn: boolean;
  onAnother: () => void;
}) {
  const { at, plan, useSheet: turnTo, setHeadings } = useSheet();
  const sheet = source.book.sheets[at];
  if (!plan) return null;
  const notes = sheetNotes(sheet, source.book.hidden);
  return (
    <View>
      <Lined style={styles.file} numberOfLines={2}>{source.fileName || 'What you pasted'}</Lined>
      <Text style={scrapText.quiet}>{sheetLine(sheet)}</Text>
      <TextButton label="Use a different one" onPress={onAnother} />
      {drawn ? (
        <View style={styles.blank}>
          <Ledger sheet={sheet} plan={plan} width={width} height={270} />
          <SheetTabs sheets={source.book.sheets} at={at} onChange={turnTo} />
        </View>
      ) : null}
      {source.book.sheets.length > 1 ? (
        <Text style={scrapText.quiet}>
          There are {source.book.sheets.length} sheets in it. The tabs under the page turn to the others; one is brought in at a time.
        </Text>
      ) : null}

      <Text style={styles.heading} accessibilityRole="header">Which row is headings?</Text>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Which row is headings?">
        <Chip label="None of them" on={plan.headings === null} onPress={() => setHeadings(null)} />
        {sheet.rows.slice(0, FIRST_ROWS).map((row, index) => (
          <Chip key={row.number} label={`Row ${row.number}`} on={plan.headings === index} onPress={() => setHeadings(index)} />
        ))}
      </View>
      <Text style={scrapText.quiet}>
        {plan.headings === null
          ? 'So the first row is one of the things on your list.'
          : `“${sheet.rows[plan.headings].cells.map(textOf).filter(Boolean).slice(0, 4).join('”, “').slice(0, 120)}”`}
      </Text>
      {notes.length > 0 ? (
        <View style={styles.notes}>
          {notes.map((note) => (
            <View key={note} style={styles.note}>
              <View style={styles.dot} />
              <Text style={[scrapText.body, styles.fill]}>{note}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  lead: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 23, color: colors.ink, marginBottom: space.lg },
  blank: { marginVertical: space.md },
  under: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil, marginTop: space.sm, textAlign: 'center' },
  heading: { fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 24, color: colors.ink, marginTop: space.xl, marginBottom: space.xs },
  other: { marginTop: space.xs },
  paste: {
    minHeight: 84,
    marginTop: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    fontFamily: font.inter.medium,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
    backgroundColor: '#FBFBF4',
    borderWidth: 1,
    borderColor: '#CBDDCF',
    borderBottomWidth: 2,
    borderBottomColor: colors.ink,
    textAlignVertical: 'top',
  },
  foot: { marginTop: space.xl, paddingTop: space.lg, borderTopWidth: 1, borderTopColor: colors.rule },
  private: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 19, color: colors.pencil, marginTop: space.md },
  problem: { marginBottom: space.lg },
  problemTitle: { fontFamily: font.inter.bold, fontSize: 17, lineHeight: 23, color: colors.ink, marginBottom: space.xs },
  file: { fontFamily: font.caveat.bold, fontSize: 27, lineHeight: 33, color: '#1D2B53', paddingRight: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -space.sm },
  notes: { marginTop: space.lg, gap: space.sm },
  note: { flexDirection: 'row', gap: space.md },
  dot: { width: 7, height: 7, borderRadius: 4, marginTop: 7, backgroundColor: colors.margin },
});
