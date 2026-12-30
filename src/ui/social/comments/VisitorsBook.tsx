import { StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';

import { INDENT } from '../../sheets/Sheet';
import { colors, space } from '../../tokens';
import { Comments } from './Comments';

/** The book left open beside a list for whoever passes to write in. */
export function VisitorsBook({ listId }: { listId: string }) {
  return (
    <View style={styles.under}>
      <View style={styles.page}>
        <View style={[styles.margin, { left: INDENT - 14 }]} />
        <View style={[styles.margin, { left: INDENT - 11, opacity: 0.35 }]} />
        <Text style={styles.title} accessibilityRole="header">Visitors’ book</Text>
        <Text style={styles.who}>Anyone who opens this list can read it.</Text>
        <View style={styles.rule} />
        <Comments
          target={{ on: 'community-list', listId }}
          first="The page is blank. Tried any of these? Say how it went."
          label="Write in the book"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The rest of the book's pages, and its cloth cover.
  under: { backgroundColor: '#8E3B40', borderRadius: 5, padding: 5, paddingTop: 0, boxShadow: '2px 7px 15px rgba(40,30,20,0.3)' },
  page: { backgroundColor: colors.card, paddingTop: space.xl, paddingBottom: space.xl, borderBottomWidth: 3, borderBottomColor: '#E0D9C6', borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  margin: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: colors.margin },
  title: { marginLeft: INDENT, marginRight: 20, fontFamily: font.inter.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.4, color: colors.ink },
  who: { marginLeft: INDENT, marginRight: 20, fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 19, color: colors.pencil },
  rule: { height: 2, backgroundColor: colors.ink, marginLeft: INDENT, marginRight: 20, marginTop: space.sm, marginBottom: space.sm },
});
