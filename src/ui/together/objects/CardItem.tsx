import { StyleSheet, Text, View } from 'react-native';

import { Grain } from '@/forms/shared/Grain';
import { font } from '@/theme/fonts';

import { cardLook } from '../../launcher/cardLook';
import { Doodle } from '../../launcher/Doodle';
import { fitWords } from '../../launcher/format';
import { colors } from '../../tokens';
import type { ItemObjectProps } from './shared';

const RULE = 25;

/** Anything on a list without a dressed form: an index card, on that list's own stock. */
export function CardItem({ collection, item, width, height, small, plain }: ItemObjectProps) {
  const { stock, doodle } = cardLook(collection);
  const pad = small ? 11 : 20;
  const size = fitWords(item.title, width - pad * 2, 0.55, small ? 13 : 19, small ? 18 : 30, small ? 3 : 2);
  const head = small ? 0 : 42;
  const detail = [item.subtitle, item.group].filter(Boolean).join(' · ');
  return (
    <View style={[styles.card, { width, height, backgroundColor: stock }]}>
      {small ? null : (
        <>
          <View style={[styles.head, { height: head, paddingHorizontal: pad }]}>
            <Text style={styles.from} allowFontScaling={false} numberOfLines={1}>
              {collection.title}
            </Text>
            <Doodle name={doodle} size={26} color="#6A6458" />
          </View>
          <View style={styles.red} />
          <View pointerEvents="none" style={styles.rules}>
            {Array.from({ length: Math.ceil((height - head) / RULE) }, (_, index) => (
              <View key={index} style={styles.rule} />
            ))}
          </View>
        </>
      )}
      <View style={[styles.words, { paddingHorizontal: pad, paddingVertical: pad * 0.6 }]}>
        <Text
          style={[styles.title, { fontSize: size, lineHeight: size * 1.14 }]}
          allowFontScaling={false}
          numberOfLines={small ? 4 : 3}>
          {item.title}
        </Text>
        {detail && !small ? (
          <Text style={styles.detail} allowFontScaling={false} numberOfLines={2}>
            {detail}
          </Text>
        ) : null}
      </View>
      {small ? (
        <View style={styles.corner}>
          <Doodle name={doodle} size={20} color="#6A6458" />
        </View>
      ) : null}
      {plain ? null : <Grain opacity={0.3} frequency={0.9} blendMode="srcOver" style={styles.fibre} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 4, overflow: 'hidden', boxShadow: '4px 11px 17px rgba(50,40,20,0.3)' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  from: { flex: 1, fontFamily: font.mono.medium, fontSize: 12, color: '#5E594F' },
  red: { height: 1.5, backgroundColor: colors.margin },
  rules: { ...StyleSheet.absoluteFill, top: 44, overflow: 'hidden' },
  rule: { height: RULE, borderBottomWidth: 1, borderBottomColor: 'rgba(90,80,60,0.15)' },
  words: { flex: 1, justifyContent: 'center' },
  title: { fontFamily: font.inter.bold, letterSpacing: -0.5, color: colors.ink },
  detail: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: '#57524A', marginTop: 6 },
  corner: { position: 'absolute', right: 7, bottom: 6 },
  fibre: { opacity: 0.28 },
});
