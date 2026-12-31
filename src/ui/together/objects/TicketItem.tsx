import { useId } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { ClipPath, Defs, Path } from 'react-native-svg';

import { colour } from '@/forms/cinema-tickets/palette';
import { admits, fitTitle, serialFor, smallPrint, stockFor } from '@/forms/cinema-tickets/print';
import { Grain } from '@/forms/shared/Grain';
import { font } from '@/theme/fonts';

import { useLettering } from '../../launcher/art/Words';
import { largerLine, largerName } from './larger';
import type { ItemObjectProps } from './shared';

const BITE = 9;

function bodyPath(w: number, h: number): string {
  return `M6 0H${w - BITE}A${BITE} ${BITE} 0 0 0 ${w} ${BITE}V${h - BITE}A${BITE} ${BITE} 0 0 0 ${w - BITE} ${h}H6Q0 ${h} 0 ${h - 6}V6Q0 0 6 0Z`;
}
function stubPath(w: number, h: number): string {
  return `M0 ${BITE}A${BITE} ${BITE} 0 0 0 ${BITE} 0H${w - 6}Q${w} 0 ${w} 6V${h - 6}Q${w} ${h} ${w - 6} ${h}H${BITE}A${BITE} ${BITE} 0 0 0 0 ${h - BITE}Z`;
}

/** The faint sunburst behind the title. */
function rays(w: number, h: number): string {
  const [cx, cy] = [w * 0.86, h * 1.04];
  const reach = w * 1.2;
  let path = '';
  for (let i = 0; i < 11; i++) {
    const a = Math.PI + (i / 11) * (Math.PI / 1.9);
    const b = a + 0.075;
    path += `M${cx} ${cy}L${cx + Math.cos(a) * reach} ${cy + Math.sin(a) * reach}L${cx + Math.cos(b) * reach} ${cy + Math.sin(b) * reach}Z`;
  }
  return path;
}

/** A film: an unused ticket, in the card colour the film has on its own list. */
export function TicketItem({ collection, item, width, height, small, plain }: ItemObjectProps) {
  const t = useLettering();
  // Its own id each time: in a browser, ids are shared by the whole page.
  const clip = `ticket${useId().replace(/\W/g, '')}`;
  const stubW = Math.round(width * (small ? 0.17 : 0.22));
  const bodyW = width - stubW;
  const pad = small ? 11 : 22;
  const usual = fitTitle(item.title, bodyW - pad * 2 + 4, small ? 3 : 2, small ? 27 : 44, small ? 13 : 20);
  const size = largerName(item.title, usual, t, small ? 27 : 44, { width: bodyW - pad * 2 + 4, height: height - 34 - (small ? 0 : 32 * t), ratio: 0.52, leading: 1.02, lines: small ? 3 : 2 });
  const print = smallPrint(item, Math.floor((bodyW - pad * 2) / (6.9 * t)));
  const torn = small ? admits(collection) : item.status === 'done' ? `Already ${collection.wording.done}` : 'Not yet torn';
  return (
    <View style={{ width, height }}>
      <Svg width={width + 12} height={height + 18} style={styles.art}>
        <Path d={bodyPath(bodyW, height)} fill="#2A1408" opacity={0.1} transform="translate(5 12)" />
        <Path d={bodyPath(bodyW, height)} fill="#2A1408" opacity={0.2} transform="translate(2 4)" />
        <Path d={stubPath(stubW, height)} fill="#2A1408" opacity={0.1} transform={`translate(${bodyW + 5} 12)`} />
        <Path d={stubPath(stubW, height)} fill="#2A1408" opacity={0.2} transform={`translate(${bodyW + 2} 4)`} />
        <Path d={bodyPath(bodyW, height)} fill={colour.cream} />
        <Path d={stubPath(stubW, height)} fill={stockFor(item)} transform={`translate(${bodyW} 0)`} />
      </Svg>
      <Svg width={bodyW} height={height} style={styles.clipped}>
        <Defs>
          <ClipPath id={clip}>
            <Path d={bodyPath(bodyW, height)} />
          </ClipPath>
        </Defs>
        <Path d={rays(bodyW, height)} fill={colour.faded} opacity={0.13} clipPath={`url(#${clip})`} />
      </Svg>
      <Svg width={width} height={height} style={styles.art}>
        {small ? (
          <Path d={`M9 6H${bodyW - 12}M9 ${height - 6}H${bodyW - 12}`} stroke="#A3162A" strokeWidth={1.4} />
        ) : (
          <>
            <Path
              d={`M20 10H${bodyW - 24}Q${bodyW - 24} 20 ${bodyW - 14} 20V${height - 20}Q${bodyW - 24} ${height - 20} ${bodyW - 24} ${height - 10}H20Q20 ${height - 20} 10 ${height - 20}V20Q20 20 20 10Z`}
              fill="none"
              stroke={colour.faded}
              strokeWidth={1.4}
              opacity={0.8}
            />
            <Path
              d={`M${bodyW + 10} 11H${width - 9}V${height - 11}H${bodyW + 10}Z`}
              fill="none"
              stroke={colour.ink}
              strokeWidth={1}
              opacity={0.35}
            />
          </>
        )}
        <Path
          d={`M${bodyW} ${BITE + 4}V${height - BITE - 2}`}
          stroke={colour.ink}
          strokeWidth={2.4}
          strokeDasharray="0.1 6"
          strokeLinecap="round"
          opacity={0.75}
        />
      </Svg>
      <View style={[styles.body, { width: bodyW, height, paddingHorizontal: pad }]}>
        {small ? null : (
          <Text style={[styles.print, { fontSize: 11.5 * t, lineHeight: 16 * t }]} numberOfLines={1} allowFontScaling={false}>
            {admits(collection)} · {serialFor(item, collection)}
          </Text>
        )}
        <View style={styles.middle}>
          <Text
            style={[styles.title, { fontSize: size, lineHeight: size * 1.02 }]}
            allowFontScaling={false}
            numberOfLines={small ? 3 : 2}>
            {item.title}
          </Text>
        </View>
        {small || !print ? null : (
          <Text style={[styles.print, { fontSize: largerLine(print, 11.5, t, bodyW - pad * 2, 0.61), lineHeight: 16 * t }]} numberOfLines={1} allowFontScaling={false}>
            {print}
          </Text>
        )}
      </View>
      <View style={[styles.stub, { left: bodyW, width: stubW, height }]}>
        <View style={[styles.stubWords, { width: height - 12 }]}>
          <Text style={[styles.stubText, { fontSize: largerLine(torn, small ? 12 : 17, t, height - 14 - torn.length * 1.2, 0.5) }]} allowFontScaling={false} numberOfLines={1}>
            {torn}
          </Text>
        </View>
      </View>
      <View pointerEvents="none" style={[styles.grain, { width, height }]}>
        {plain ? null : <Grain opacity={0.42} frequency={0.85} blendMode="srcOver" style={styles.fibre} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  clipped: { position: 'absolute', left: 0, top: 0 },
  body: { paddingVertical: 17 },
  middle: { flex: 1, justifyContent: 'center' },
  title: { fontFamily: font.barlow.bold, textTransform: 'uppercase', color: colour.ink, includeFontPadding: false },
  print: { fontFamily: font.mono.medium, color: colour.print },
  stub: { position: 'absolute', top: 0, alignItems: 'center', justifyContent: 'center' },
  stubText: {
    fontFamily: font.barlow.bold,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    textAlign: 'center',
    color: colour.ink,
  },
  stubWords: { flexShrink: 0, transform: [{ rotate: '90deg' }] },
  grain: { position: 'absolute', left: 0, top: 0, overflow: 'hidden', borderRadius: 6 },
  fibre: { opacity: 0.3 },
});
