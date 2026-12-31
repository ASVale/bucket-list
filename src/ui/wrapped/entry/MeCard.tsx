import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { useLayout } from '../../layout';
import { sage } from '../../me/look';
import { useUpsell } from '../../premium';
import { TextButton } from '../../sketch/buttons';
import { colors, minTouch, space } from '../../tokens';
import { storyAddress, type Entry } from './entry';
import { Sign } from './Sign';
import { useEntry } from './useEntry';

/** The way into Wrapped on the Me tab: the lap of honour's sign, pinned to the page. */
export function MeCard() {
  return <MeCardView entry={useEntry()} />;
}

/**
 * The same, told what to say. The sign and its words open the newest story;
 * under them are the year being lived, the years before, and the year book.
 * With no year to open there is the stud and a pencilled place for the sign,
 * and nothing to press.
 *
 * Somebody with no story of their own yet is offered the sample in its place,
 * with how their own year stands said under it.
 */
export function MeCardView({ entry }: { entry: Entry }) {
  const router = useRouter();
  const { check, slip } = useUpsell();
  const { width: window } = useLayout();
  const { state, earlier, book, sample } = entry;
  const { year, heading, line, action, href, spoken } = sample ?? entry;
  const ahead = sample?.own ?? entry.ahead;

  const lead = (
    <>
      <Sign
        year={year}
        width={window < 360 ? 112 : 136}
        kind="titled"
        on="paper"
        pencilled={!sample && state === 'waiting'}
        label={sample ? 'sample' : state === 'so-far' ? 'so far' : undefined}
      />
      <View style={styles.text}>
        <Text style={styles.title} accessibilityRole="header">{heading}</Text>
        <Text style={styles.line}>{line}</Text>
        {action ? <Text style={styles.open}>{action}</Text> : null}
      </View>
    </>
  );

  return (
    <View>
      {href ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={spoken}
          onPress={() => {
            haptic.tap();
            router.push(href as Href);
          }}
          style={({ pressed }) => [styles.lead, { opacity: pressed ? 0.85 : 1 }]}>
          {lead}
        </Pressable>
      ) : (
        <View style={styles.lead}>{lead}</View>
      )}

      {ahead || earlier.length > 0 || book !== undefined ? (
        <View style={styles.under}>
          {ahead ? <Text style={styles.ahead}>{ahead}</Text> : null}
          {earlier.length > 0 ? (
            <View style={styles.earlier}>
              <Text style={styles.earlierTitle}>Earlier years</Text>
              <View style={styles.hung}>
                {earlier.map(({ year, open }) => (
                  <Pressable
                    key={year}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${year}`}
                    onPress={() => {
                      haptic.tap();
                      // Going back is the year book's, and is asked for the way the year book asks.
                      if (open || check('year.book', { title: `Go back to ${year}` })) router.push(storyAddress(year) as Href);
                    }}
                    style={({ pressed }) => [styles.small, { transform: [{ translateY: pressed ? 2 : 0 }] }]}>
                    <Sign year={year} width={66} kind="plain" on="paper" />
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
          {book === undefined ? null : (
            <TextButton
              label="Open the year book"
              accessibilityLabel={`Open the year book for ${book}`}
              onPress={() => {
                if (check('year.book')) router.push(`/me/book?year=${book}` as Href);
              }}
            />
          )}
        </View>
      ) : null}
      {slip}
    </View>
  );
}

const styles = StyleSheet.create({
  lead: { flexDirection: 'row', alignItems: 'center', gap: space.xl, paddingLeft: 4 },
  text: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.inter.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.5, color: colors.ink },
  line: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: sage.pencil, marginTop: 4 },
  open: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 22, color: colors.ink, textDecorationLine: 'underline', marginTop: space.sm },
  under: { marginTop: space.lg, gap: space.sm },
  ahead: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: sage.pencil },
  earlier: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: space.lg, rowGap: space.xs },
  earlierTitle: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 21, color: colors.ink },
  hung: { flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.sm },
  small: { minWidth: minTouch, minHeight: 48, justifyContent: 'center' },
});
