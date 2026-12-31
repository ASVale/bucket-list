import { useRef, type ReactNode } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { flags } from '@/config/flags';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { TextButton } from '../../sketch/buttons';
import { colors, minTouch, space } from '../../tokens';
import { SettingsPage, usePane, useScroller } from '../SettingsPage';
import { EraseDevice } from '../EraseDevice';
import { countBlanks, dateOf, runsOf, stamped, type LegalBlock, type LegalPage } from '../legal/types';
import { Card, scrapText } from '../pieces';

/** The terms or the privacy policy: a typed document with its gaps showing. */
export function LegalScreen({ page, version, parent }: { page: LegalPage; version: string; parent: string }) {
  return (
    <SettingsPage title={page.title.replace('Bucket List ', '').replace(/^./, (first) => first.toUpperCase())} parent={parent}>
      <Document page={stamped(page, version)} version={version} />
    </SettingsPage>
  );
}

function Document({ page, version }: { page: LegalPage; version: string }) {
  const { to } = useScroller();
  // The only settings pages open to somebody signed out, so this is where they can do it.
  const settled = useSession((state) => state.status === 'guest' || state.status === 'signed-in');
  const paper = useRef(0);
  const at = useRef<Record<string, number>>({});
  const headings = page.blocks.flatMap((block) => (block.kind === 'heading' ? [block.text] : []));
  const blanks = countBlanks(page);
  return (
    <>
      <Card colour="#FFF1A8" tilt={-0.4}>
        <View style={styles.banner}>
          <View style={styles.stamp} aria-hidden>
            <Text style={styles.stampText} maxFontSizeMultiplier={PLAIN}>
              DRAFT
            </Text>
          </View>
          <View style={styles.bannerWords}>
            <Text style={scrapText.strong}>Draft: not yet reviewed by a solicitor</Text>
            <Text style={styles.version}>
              {dateOf(version)}
              {'\n'}Version {version}
            </Text>
          </View>
        </View>
        <Text style={[scrapText.body, styles.gap]}>
          {blanks > 0 ? `${blanks} gaps are still to be filled in. They are marked in yellow.` : null}
          {flags.demoBackend
            ? ' It is written for the finished app, with a server. This preview has none: what you write is kept on this device, and is left out of your phone’s own backup.'
            : null}
        </Text>
      </Card>
      <Card title="In this document">
        {headings.map((heading) => (
          <TextButton
            key={heading}
            label={heading}
            accessibilityLabel={`Go to: ${heading}`}
            style={styles.jump}
            onPress={() => to(paper.current + (at.current[heading] ?? 0))}
          />
        ))}
      </Card>
      {settled ? null : (
        <EraseDevice
          title="Not signed in"
          why="Lists from before may still be on this device. You can clear them without an account."
        />
      )}
      <View
        style={styles.paper}
        onLayout={({ nativeEvent }) => {
          paper.current = nativeEvent.layout.y;
        }}>
        <Text style={styles.title} accessibilityRole="header">
          {page.title}
        </Text>
        <View style={styles.red} />
        {page.blocks.map((block, index) =>
          block.kind === 'heading' ? (
            <Text
              key={index}
              style={styles.heading}
              accessibilityRole="header"
              onLayout={({ nativeEvent }) => {
                at.current[block.text] = nativeEvent.layout.y;
              }}>
              {block.text}
            </Text>
          ) : (
            <Block key={index} block={block} />
          ),
        )}
      </View>
    </>
  );
}

function Block({ block }: { block: Exclude<LegalBlock, { kind: 'heading' }> }) {
  const narrow = usePane().width < 600;
  switch (block.kind) {
    case 'text':
      return <Line style={styles.text}>{block.text}</Line>;
    case 'bullets':
      return (
        <View style={styles.bullets}>
          {block.items.map((item) => (
            <View key={item} style={styles.bullet}>
              <Text style={styles.dash} aria-hidden>
                –
              </Text>
              <Line style={styles.bulletText}>{item}</Line>
            </View>
          ))}
        </View>
      );
    case 'table':
      // Three columns do not fit a phone: there each row becomes its own entry,
      // with the headings written beside the parts.
      return (
        <View style={styles.table}>
          {narrow ? null : (
            <View style={[styles.row, styles.head]}>
              {block.head.map((cell) => (
                <Text key={cell} style={[styles.cell, styles.headText]}>
                  {cell}
                </Text>
              ))}
            </View>
          )}
          {block.rows.map((row) => (
            <View key={row[0]} style={narrow ? styles.entry : styles.row}>
              {row.map((cell, index) => (
                <Line key={index} style={[narrow ? styles.part : styles.cell, index === 0 && styles.first]}>
                  {narrow && index > 0 ? `**${block.head[index]}:** ${cell}` : cell}
                </Line>
              ))}
            </View>
          ))}
        </View>
      );
  }
}

function Line({ children, style }: { children: string; style: object }): ReactNode {
  return (
    <Text style={style}>
      {runsOf(children).map((run, index) => {
        switch (run.kind) {
          case 'plain':
            return run.text;
          case 'bold':
            return (
              <Text key={index} style={styles.bold}>
                {run.text}
              </Text>
            );
          case 'blank':
            return (
              <Text key={index} style={styles.blank}>
                {run.text}
              </Text>
            );
          case 'link':
            return (
              <Text
                key={index}
                accessibilityRole="link"
                onPress={() => void Linking.openURL(run.url)}
                style={styles.link}>
                {run.text}
              </Text>
            );
        }
      })}
    </Text>
  );
}

const body = { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 25, color: colors.ink } as const;

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.lg },
  bannerWords: { flexGrow: 1, flexShrink: 1, flexBasis: 180 },
  stamp: {
    borderWidth: 3,
    borderColor: '#B4262B',
    borderRadius: 4,
    paddingHorizontal: 9,
    paddingVertical: 2,
    transform: [{ rotate: '-7deg' }],
    opacity: 0.85,
  },
  stampText: { fontFamily: font.mono.bold, fontSize: 21, lineHeight: 28, letterSpacing: 2, color: '#B4262B' },
  version: { fontFamily: font.mono.medium, fontSize: 12.5, lineHeight: 18, color: '#5E4F14' },
  jump: { minWidth: minTouch },
  gap: { marginTop: space.md },
  paper: { backgroundColor: colors.card, padding: space.xl, borderRadius: 2, boxShadow: '2px 5px 11px rgba(40,28,10,0.3)' },
  title: { fontFamily: font.inter.bold, fontSize: 27, lineHeight: 34, letterSpacing: -0.7, color: colors.ink },
  red: { height: 2, backgroundColor: colors.margin, marginHorizontal: -space.xl, marginTop: space.md, marginBottom: space.sm },
  heading: { fontFamily: font.inter.bold, fontSize: 19, lineHeight: 26, letterSpacing: -0.3, color: colors.ink, marginTop: space.xl },
  text: { ...body, marginTop: space.md },
  bold: { fontFamily: font.inter.semibold },
  blank: { fontFamily: font.mono.medium, fontSize: 14, backgroundColor: colors.highlighter },
  link: { fontFamily: font.inter.semibold, textDecorationLine: 'underline' },
  bullets: { marginTop: space.sm, gap: space.sm },
  bullet: { flexDirection: 'row', gap: 10 },
  dash: { ...body, color: '#B4262B' },
  bulletText: { ...body, flex: 1 },
  table: { marginTop: space.md, borderTopWidth: 1.5, borderTopColor: colors.ink },
  row: { flexDirection: 'row', gap: space.md, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.rule },
  head: { borderBottomColor: colors.pencil },
  headText: { fontFamily: font.inter.bold },
  cell: { flex: 1, fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: colors.ink },
  entry: { paddingVertical: space.md, gap: 3, borderBottomWidth: 1, borderBottomColor: colors.rule },
  part: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: colors.ink },
  first: { fontFamily: font.inter.semibold },
});
