import { Linking, StyleSheet, Text, View } from 'react-native';

import { flags } from '@/config/flags';
import { countOf } from '@/core';
import { dayMonthYear } from '@/forms/shared/dates';
import { LOOKUP_CREDITS, PHOTO_CREDITS } from '@/services/lookup/credits';
import { font } from '@/theme/fonts';

import { TextButton } from '../../sketch/buttons';
import { colors, space } from '../../tokens';
import { LIST_SOURCES } from '../about/generated';
import { SettingsPage } from '../SettingsPage';
import { Card, scrapText } from '../pieces';

/** Where the facts in the ready-made lists were found, and when. */
export function SourcesScreen() {
  const sites = [...new Map(LIST_SOURCES.map((list) => [list.url, list])).values()];
  return (
    <SettingsPage
      title="Where the lists come from"
      parent="/settings/about"
      left={
        <Card title="Ready-made lists">
          {LIST_SOURCES.map(({ title, items, source, licence, retrieved }) => (
            <View key={title} style={styles.row} accessible>
              <Text style={scrapText.strong}>{title}</Text>
              <Text style={styles.small}>
                {countOf(items, 'thing')} · {source} · {licence}
                {'\n'}Fetched {dayMonthYear(retrieved)}
              </Text>
            </View>
          ))}
        </Card>
      }
      right={
        <>
          <Card title="The sites" tilt={0.4}>
            {sites.map(({ source, url, licence }) => (
              <View key={url} style={styles.row}>
                <TextButton
                  label={source}
                  accessibilityLabel={`${source}, opens in your browser`}
                  onPress={() => void Linking.openURL(url)}
                />
                <Text style={scrapText.quiet}>Shared under {licence}. Opens in your browser.</Text>
              </View>
            ))}
          </Card>
          <Card title="The lists you start with" tilt={-0.3}>
            <Text style={scrapText.body}>
              Films, pubs and the other samples were typed in for this preview, and no source was recorded. Dates,
              places and temperatures on them are approximate, the restaurants are invented, and football grounds are
              for the 2025/26 season.
            </Text>
            <Text style={[scrapText.body, styles.gap]}>
              The seas and lakes on the swims list are from Natural Earth 5.1.2, which is in the public domain. Fetched{' '}
              {dayMonthYear('2026-12-30')}. Ten small waters it does not have were typed in by hand.
            </Text>
            <Text style={[scrapText.body, styles.gap]}>
              A swim being on a list does not mean it is safe or allowed. Check locally.
            </Text>
          </Card>
          {flags.realArtwork && (
            <Card title="Looked up online">
              {LOOKUP_CREDITS.map(({ name, url, line }) => (
                <View key={url} style={styles.row}>
                  <TextButton
                    label={name}
                    accessibilityLabel={`${name}, opens in your browser`}
                    onPress={() => void Linking.openURL(url)}
                  />
                  <Text style={scrapText.quiet}>{line}</Text>
                </View>
              ))}
              {PHOTO_CREDITS.map(({ title, credit, url }) => (
                <View key={url} style={styles.row}>
                  <TextButton
                    label={title}
                    accessibilityLabel={`${title}, the photograph, opens in your browser`}
                    onPress={() => void Linking.openURL(url)}
                  />
                  <Text style={scrapText.quiet}>{credit}</Text>
                </View>
              ))}
            </Card>
          )}
          <Card title="The maps">
            <Text style={scrapText.body}>
              Drawn from Natural Earth’s map data, by way of the world-atlas package.
            </Text>
            <Text style={[scrapText.body, styles.gap]}>
              The skyline of the Lake District fells is drawn from Ordnance Survey’s height map, OS Terrain 50 of{' '}
              {dayMonthYear('2026-05-29')}, used under the Open Government Licence.
            </Text>
            <Text style={[scrapText.quiet, styles.gap]}>Contains OS data © Crown copyright and database right 2026.</Text>
          </Card>
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.rule },
  small: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 18, color: '#5F5A50' },
  gap: { marginTop: space.md },
});
