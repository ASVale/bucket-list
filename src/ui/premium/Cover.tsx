import { StyleSheet, Text, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import type { Collection, Entitlements, ItemView, Stats } from '@/core';
import { isMember } from '@/core/entitlements';
import { font } from '@/theme/fonts';

import { miniatureFor } from '../launcher/miniatures';
import { BeerMatMiniature } from '../launcher/miniatures/BeerMatMiniature';
import { colors, space } from '../tokens';
import { exampleStats, filmsExample, itemExample, listExample } from './examples';
import { MemberCard } from './MemberCard';

type Example = { collection: Collection; stats: Stats; next: ItemView; latest: ItemView | null; done?: ItemView[] };

const club = (title: string, colourA: string, colourB: string) => itemExample(title, { colourA, colourB });
const grounds: Example = {
  collection: listExample('Football teams', 'got', 'scarf-rail'),
  stats: exampleStats(41, 92),
  next: itemExample('Brentford'),
  latest: null,
  done: [club('Arsenal', '#EF0107', '#FFFFFF'), club('Burnley', '#6C1D45', '#99D6EA'), club('Norwich', '#FFF200', '#00A650'), club('Millwall', '#001D5E', '#FFFFFF')],
};
const pubs: Example = {
  collection: listExample('London pubs', 'visited', 'beer-mats'),
  stats: exampleStats(12, 40),
  next: itemExample('The Dove'),
  latest: itemExample('The Harp', { colour: '#0B4F3C' }),
};
const water = (id: string, title: string, lat: number, lng: number): ItemView => ({ ...itemExample(title), id, lat, lng });
const swims: Example = {
  collection: listExample('Waters swum', 'swum', 'water-map'),
  stats: exampleStats(9, 15),
  next: { ...itemExample('Lake Bled'), lat: 46.36, lng: 14.09 },
  latest: null,
  done: [water('north-sea', 'North Sea', 56, 3), water('bay-of-biscay', 'Bay of Biscay', 45.5, -4), water('tyrrhenian-sea', 'Tyrrhenian Sea', 40, 12), water('black-sea', 'Black Sea', 43, 34)],
};

const [Scarves, Credits, Chart] = [miniatureFor('scarf-rail').Component, miniatureFor('end-credits').Component, miniatureFor('water-map').Component];

/** The pile is drawn this wide and scaled, so its lettering always fits. */
const DRAWN = 400;

/** The front of the catalogue: yellow card, black type, a handful of the set. */
export function Cover({ width, entitlements }: { width: number; entitlements: Entitlements }) {
  const still = useSharedValue(0);
  const member = isMember(entitlements);
  const size = Math.min(118, width * 0.27);
  const art = Math.min(width, 440);
  const pad = width < 330 ? 18 : 26;
  return (
    <View style={[styles.cover, { paddingHorizontal: pad }]}>
      <View style={styles.keyline} />
      <Text
        style={[styles.title, { fontSize: size, lineHeight: size * 0.88, letterSpacing: size * -0.06 }]}
        maxFontSizeMultiplier={1}
        accessibilityRole="header"
        accessibilityLabel="The Full Set">
        {'The\nFull\nSet'}
      </Text>
      <Text style={styles.line}>
        {member ? 'The membership. You’re in it.' : 'The membership for people who can’t pick just one.'}
      </Text>
      {member ? (
        <View style={styles.card}>
          <MemberCard key={entitlements.since} entitlements={entitlements} width={Math.min(width - pad * 2, 380)} />
        </View>
      ) : (
        <View
          style={{ width: art, height: art * 0.98, marginTop: 52, marginLeft: -pad + (width - art) / 2 }}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          aria-hidden>
          <View style={[styles.pile, { transform: [{ scale: art / DRAWN }] }]}>
            <View style={{ position: 'absolute', left: 197, top: -48, transform: [{ rotate: '6deg' }] }}>
              <Scarves {...grounds} width={176} height={184} press={still} />
            </View>
            <View style={{ position: 'absolute', left: 24, top: 20, transform: [{ rotate: '-4deg' }] }}>
              <BeerMatMiniature {...pubs} width={168} height={168} press={still} />
            </View>
            <View style={{ position: 'absolute', left: 20, top: 142, transform: [{ rotate: '-3deg' }] }}>
              <Credits {...filmsExample} width={328} height={114} press={still} />
            </View>
            <View style={{ position: 'absolute', left: 220, top: 226, transform: [{ rotate: '6deg' }] }}>
              <Chart {...swims} width={152} height={158} press={still} />
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { backgroundColor: colors.highlighter, paddingTop: 30, paddingBottom: 26, flexGrow: 1, overflow: 'hidden' },
  keyline: { position: 'absolute', left: 9, right: 9, top: 9, bottom: 9, borderWidth: 2, borderColor: colors.ink },
  title: { fontFamily: font.inter.bold, color: colors.ink, marginLeft: -4 },
  line: {
    fontFamily: font.inter.semibold,
    fontSize: 18,
    lineHeight: 25,
    color: colors.ink,
    marginTop: space.lg,
    maxWidth: 300,
  },
  pile: { width: DRAWN, height: DRAWN, transformOrigin: 'left top', pointerEvents: 'none' },
  card: { marginTop: space.xxl, alignItems: 'center', transform: [{ rotate: '-2deg' }] },
});
