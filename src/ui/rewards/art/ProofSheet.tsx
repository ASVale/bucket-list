import { ScrollView, Text, View } from 'react-native';

import { AWARDS, BADGES, LEVELS } from '@/core/rewards';
import { colors } from '@/ui/tokens';

import { Badge } from './Badge';
import { Award, LevelObject } from './Objects';

/** Development only: every badge at every tier, on one sheet. */
export function ProofSheet() {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', padding: 12, gap: 10 }}>
      {AWARDS.map(({ id }) => <View key={id}><Award id={id} size={170} /><Text>{id}</Text></View>)}
      <Award id="the-golden-pencil" size={120} state="blind" />
      {LEVELS.map(({ level, name }) => <View key={level} style={{ width: 170 }}><LevelObject level={level} size={160} /><Text>{name}</Text></View>)}
      <LevelObject level={12} size={160} inked={0.4} />
      <LevelObject level={9} size={160} inked={0.6} />
      {BADGES.map((badge) => (
        <View key={badge.id} style={{ width: badge.tiers.length * 88 + 88 + 44 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
            {badge.tiers.map((_, i) => <Badge key={i} id={badge.id} tier={i + 1} size={86} />)}
            <Badge id={badge.id} tier={1} size={86} state="blind" />
            <Badge id={badge.id} tier={1} size={44} />
          </View>
          <Text style={{ fontSize: 10 }}>{badge.id}</Text>
        </View>
      ))}
      <Badge id="x" tier={1} size={86} state="sealed" />
    </ScrollView>
  );
}
