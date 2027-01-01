import { memo, use, useId } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { Art } from '@/ui/pictures/Art';
import { useArtwork } from '@/ui/pictures/useArtwork';

import { useGrown } from '../engines/useGrown';
import { FootballContext, MEDAL, medalOf, medalWords } from './crest';
import { HoloFoil } from './HoloFoil';
import { LEFT, Overprint, RIGHT, SHIELD } from './Overprint';
import { C, coloursOf, isShiny, numberOf, panelStrength, shortName, strongest, tint } from './palette';

const GLOSS = 'M2.5 3 H37.5 V11 C27 13 12 19 4.5 32 C3.2 29.5 2.5 27 2.5 24 Z';

export { SHIELD as SHIELD_PATH };

/** SVG ids are global on web, so make them unique and free of punctuation. */
function useSvgId() {
  return useId().replace(/[^a-zA-Z0-9]/g, '');
}

/**
 * Shrink a name to fit one line, down to 70%; past that it is cut short. Done
 * by estimate (a Barlow Condensed capital is about 0.46 em) because
 * `adjustsFontSizeToFit` does nothing on web.
 */
function fitted(name: string, size: number, room: number, least = size * 0.7): number {
  return Math.max(least, Math.min(size, room / (name.length * 0.46)));
}

export interface StickerProps {
  item: ItemView;
  width: number;
  height: number;
  /** Let a shiny shimmer. Only for stickers on the page being looked at. */
  live?: boolean;
  /**
   * The large version that comes out of a packet: full name, number and
   * ground printed on it.
   */
  large?: boolean;
  position: number;
}

/** The front of a sticker: white border, tinted panel, two-tone shield (or a medal, or a picture), name. */
export const Sticker = memo(function Sticker({
  item,
  width: w,
  height: h,
  live = false,
  large = false,
  position,
}: StickerProps) {
  const id = useSvgId();
  const football = use(FootballContext);
  const medal = football ? null : medalWords(item, position);
  const [a, b] = football || item.facts?.colourA !== undefined ? coloursOf(item) : medalOf(item.id);
  const shiny = isShiny(item.id);
  const main = strongest(a, b);
  const art = useArtwork(item, 'crests');
  // The person's own fills the panel. Artwork the app came with stands where the shield does.
  const photo = art !== 'waiting' && art && !art.bundled ? art : null;
  const crest = art !== 'waiting' && art?.bundled ? art : null;

  const edge = Math.max(3, w * 0.05);
  // Every size here has the bigger writing worked in, the small sticker's by being a bigger sticker.
  const grown = useGrown();
  const size = large ? w * 0.115 * grown : Math.min(w * 0.155, (w > 105 * grown ? 19 : 14.5) * grown);
  const label = medal && !large ? medal.name : large ? item.title : shortName(item);
  const nameSize = fitted(label, size, w - edge * 3, large ? w * 0.115 * 0.7 : medal ? size * 0.55 : undefined);
  const caption = large ? size * 2.9 : size * 1.5;
  const panelW = w - edge * 2;
  const panelH = h - edge - caption;
  const shieldH = Math.min(panelH * 0.84, panelW * 0.74);
  const scale = shieldH / 46;
  const shieldX = w / 2 - 20 * scale;
  const shieldY = edge + (panelH - shieldH) / 2;
  // A shiny keeps a band of foil showing round its picture.
  const band = photo ? (shiny ? Math.max(2, w * 0.045) : 0) : 0;
  const badge = Math.min(panelH, panelW) * 0.25;

  return (
    <View style={[styles.sticker, { width: w, height: h, borderRadius: large ? 9 : 4 }]}>
      {shiny ? <HoloFoil width={w} height={h} live={live} /> : null}
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Defs>
          <ClipPath id={`p${id}`}>
            <Rect x={edge} y={edge} width={panelW} height={panelH} rx={large ? 5 : 2} />
          </ClipPath>
          <LinearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#fff" stopOpacity="0.5" />
            <Stop offset="1" stopColor="#fff" stopOpacity="0.04" />
          </LinearGradient>
          <LinearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={tint(main, 0.1)} />
            <Stop offset="1" stopColor={tint(main, panelStrength(main))} />
          </LinearGradient>
        </Defs>
        <G clipPath={`url(#p${id})`}>
          {shiny ? (
            <Rect x={edge} y={edge} width={panelW} height={panelH} fill="#fff" opacity={0.22} />
          ) : (
            <Rect x={edge} y={edge} width={panelW} height={panelH} fill={`url(#s${id})`} />
          )}
          {/* Floodlight beams, printed behind the shield. */}
          {[0.02, 0.36, 0.7].map((x) => (
            <Path
              key={x}
              d={`M${edge + panelW * x} ${edge + panelH} l${panelW * 0.42} ${-panelH} h${panelW * 0.15} l${-panelW * 0.42} ${panelH} Z`}
              fill="#fff"
              opacity={shiny ? 0.25 : 0.42}
            />
          ))}
        </G>
        {art ? null : medal ? (
          <G transform={`translate(${shieldX} ${shieldY}) scale(${scale})`}>
            <Path d={MEDAL} fill="#1B1B1B" opacity={0.18} transform="translate(0.8 1.6)" />
            <Path d={MEDAL} fill={b} />
            <Circle cx={20} cy={23} r={16.2} fill={a} />
            <Circle cx={20} cy={23} r={14.4} fill="none" stroke={b} strokeOpacity={0.65} strokeWidth={0.7} />
            <Path d="M5.6 15.6 A16.2 16.2 0 0 1 34.4 15.6 C26 15.6 13 19 6.8 32.4 A16.2 16.2 0 0 1 5.6 15.6 Z" fill={`url(#g${id})`} opacity={0.7} />
            <Path d={MEDAL} fill="none" stroke="#1B1B1B" strokeOpacity={0.72} strokeWidth={1.2} />
          </G>
        ) : (
        <G transform={`translate(${shieldX} ${shieldY}) scale(${scale})`}>
          <Path d={SHIELD} fill="#1B1B1B" opacity={0.18} transform="translate(0.8 1.6)" />
          <Path d={LEFT} fill={a} />
          <Path d={RIGHT} fill={b} />
          <Path d={GLOSS} fill={`url(#g${id})`} />
          <Path d={SHIELD} fill="none" stroke="#1B1B1B" strokeOpacity={0.72} strokeWidth={1.5} />
        </G>
        )}
      </Svg>
      {medal && !art ? (
        <View style={[styles.letters, { top: shieldY, height: shieldH }]}>
          <Text allowFontScaling={false} style={[styles.lettersText, { fontSize: shieldH * Math.min(0.4, 1.08 / Math.max(1, medal.letters.length)) }]}>{medal.letters}</Text>
        </View>
      ) : null}
      {crest ? (
        <View style={{ position: 'absolute', left: (w - shieldH) / 2, top: shieldY }}>
          <Art art={crest} width={shieldH} height={shieldH} contain />
        </View>
      ) : null}
      {photo ? (
        <>
          <View style={[styles.photo, { left: edge + band, top: edge + band, borderRadius: large ? 5 : 2 }]}>
            <Art art={photo} width={panelW - band * 2} height={panelH - band * 2} />
          </View>
          <Overprint id={id} a={a} b={b} tint={main} shiny={shiny} x={edge + band} y={edge + band} width={panelW - band * 2} height={panelH - band * 2} badge={badge} round={!football} />
        </>
      ) : null}
      {large ? (
        <Text allowFontScaling={false} style={[styles.number, photo && styles.numberTab, { left: edge + 7, top: edge + 5, fontSize: w * 0.065 * grown }]}>
          {numberOf(item, position)}
        </Text>
      ) : null}
      <View style={[styles.caption, { height: caption, paddingHorizontal: edge * 0.6 }]}>
        <Text allowFontScaling={false}
          numberOfLines={1}
          style={[styles.name, { fontSize: nameSize, lineHeight: size * 1.15 }]}>
          {label}
        </Text>
        {large && item.subtitle ? (
          <Text allowFontScaling={false}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75 / grown}
            style={[styles.ground, { fontSize: w * 0.066 * grown, lineHeight: w * 0.086 * grown }]}>
            {item.subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
});

/** The back of a sticker: grey-white print, face down out of the packet. A picture, there for a moment: its words stay as drawn. */
export function StickerBack({ width: w, height: h, title }: { width: number; height: number; title: string }) {
  const football = use(FootballContext);
  const lines = Math.ceil(h / 26);
  return (
    <View style={[styles.sticker, { width: w, height: h, borderRadius: 9, backgroundColor: '#F4F2EC' }]}>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        {Array.from({ length: lines * 2 }, (_, i) => (
          <Path key={i} d={`M0 ${i * 26} L${w} ${i * 26 - w * 0.5}`} stroke="#E4E0D4" strokeWidth={9} />
        ))}
        <Rect x={9} y={9} width={w - 18} height={h - 18} rx={4} fill="none" stroke="#B9B3A0" strokeWidth={1.2} />
        <G transform={`translate(${w / 2 - w * 0.2} ${h * 0.2}) scale(${w / 100})`}>
          <Path d={football ? SHIELD : MEDAL} fill="#F4F2EC" stroke="#8D8672" strokeWidth={1.4} />
        </G>
      </Svg>
      <View style={styles.backText}>
        <Text allowFontScaling={false} style={[styles.question, { fontSize: w * 0.17, top: h * 0.2 + w * 0.12 }]}>?</Text>
        <Text allowFontScaling={false} numberOfLines={1} style={[styles.name, { fontSize: w * 0.1, marginBottom: h * 0.13 }]}>
          {title}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sticker: { backgroundColor: C.white, overflow: 'hidden' },
  caption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    fontFamily: font.barlow.bold,
    color: C.ink,
    textTransform: 'uppercase',
    letterSpacing: 0.25,
    textAlign: 'center',
  },
  letters: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  lettersText: { fontFamily: font.outfit.extrabold, color: '#FFFDF4', letterSpacing: -0.4, includeFontPadding: false, textShadowColor: 'rgba(0,0,0,0.35)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 1.5 },
  ground: { fontFamily: font.outfit.semibold, color: '#4A4638', textAlign: 'center' },
  number: { position: 'absolute', fontFamily: font.mono.bold, color: C.ink },
  photo: { position: 'absolute', overflow: 'hidden' },
  numberTab: { backgroundColor: 'rgba(255,255,255,0.9)', paddingHorizontal: 5, borderRadius: 2 },
  backText: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  question: {
    position: 'absolute',
    fontFamily: font.outfit.extrabold,
    color: '#8D8672',
  },
});
