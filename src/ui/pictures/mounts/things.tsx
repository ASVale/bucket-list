/** Mounts that are things: a strip of film, a plate, a tape's sleeve, a gift tag. */
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { C as HOB } from '@/forms/the-hob/palette';
import { C as PILE } from '@/forms/parcel-pile/palette';
import { C as SHELF, mix } from '@/forms/tape-shelf/palette';
import { font } from '@/theme/fonts';

import { FilmStrip, GOLD } from '../../launcher/art/FilmStrip';
import { tapePath } from '../../launcher/art/Pan';
import { Shade } from '../../launcher/art/Shade';
import { tapeOf } from '../../launcher/art/Tape';
import { useArtId, Words } from '../../launcher/art/Words';
import { Name, Photo, type MountProps } from './shared';

/** The credits: one frame of the film, with the end of the last and the start of the next. */
export function FilmFrame({ item, art, width, height, small }: MountProps) {
  const edge = height * 0.135;
  const side = height - edge * 2 - 4;
  const left = (width - side) / 2;
  const gap = Math.max(3, width * 0.022);
  const beside = left - gap;
  const number = 1 + (item.id.length * 7) % 35;
  return (
    <View style={{ width, height }}>
      <FilmStrip width={width} height={height} edge={edge} frames={[[-side + beside, side], [left - 2, side + 4], [left + side + gap, beside - 1]]} />
      {/* The frames either side are nearly the same picture, as they are on film. */}
      {[0, width - beside + 3].map((at, i) => (
        <View key={at} style={{ position: 'absolute', left: at + (i ? 0 : 1), top: edge + 2, width: beside - 4, height: side, overflow: 'hidden', opacity: 0.5 }}>
          <Photo art={art} size={side} left={i ? 0 : beside - 4 - side} top={0} />
        </View>
      ))}
      <Photo art={art} size={side} left={left} top={edge + 2} />
      {small ? null : (
        <>
          <View style={[styles.edgePrint, { top: 0, left: left + 4 }]}><Words face={font.cinzel.bold} size={edge * 0.2} colour={GOLD} leading={1.1}>{`${number}`}</Words></View>
          <View style={[styles.edgePrint, { bottom: 0, left: left + 4 }]}><Words face={font.cinzel.bold} size={edge * 0.2} colour={GOLD} leading={1.1}>{`${number}A`}</Words></View>
        </>
      )}
    </View>
  );
}

/** The hob: served, on a white plate with a blue line round it, its name on kitchen tape. */
export function Plate({ item, art, width, height, small }: MountProps) {
  const id = useArtId('china');
  const size = width;
  const well = size * 0.67;
  const tapeW = size * 0.8;
  const tapeH = height * (small ? 0.18 : 0.13);
  return (
    <View style={{ width, height }}>
      <View style={[styles.under, { width: size - 6, height: size - 6, borderRadius: size / 2 }]} />
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0.1" y1="0" x2="0.9" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="0.55" stopColor={HOB.enamel} />
            <Stop offset="1" stopColor="#D8D3C3" />
          </LinearGradient>
          <RadialGradient id={`${id}w`} cx="50%" cy="50%" r="50%">
            <Stop offset="0.93" stopColor="#A9A290" stopOpacity={0.75} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={50} cy={50} r={49.4} fill={`url(#${id})`} stroke="#B9B3A2" strokeWidth={0.5} />
        <Circle cx={50} cy={50} r={47.2} fill="none" stroke={HOB.cobalt} strokeWidth={1.7} />
        <Circle cx={50} cy={50} r={44.9} fill="none" stroke={HOB.cobalt} strokeWidth={0.5} />
        <Circle cx={50} cy={50} r={37.4} fill={`url(#${id}w)`} />
        <Path d="M12 33A42 42 0 0 1 35 11" fill="none" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" opacity={0.9} />
      </Svg>
      <Photo art={art} size={well} left={(size - well) / 2} top={(size - well) / 2} round />
      <View style={{ position: 'absolute', left: (width - tapeW) / 2, bottom: 0, width: tapeW, height: tapeH, transform: [{ rotate: '-1.5deg' }] }}>
        <Svg width={tapeW + 4} height={tapeH + 5} style={StyleSheet.absoluteFill}>
          <Path d={tapePath(tapeW, tapeH, 3)} fill="#000000" opacity={0.26} transform="translate(1 2)" />
          <Path d={tapePath(tapeW, tapeH, 3)} fill={HOB.tape} />
        </Svg>
        <Name text={item.title} face={font.gochi.regular} colour={HOB.tapeInk} box={{ left: 6, top: 0, width: tapeW - 12, height: tapeH }} ratio={0.46} min={10} max={small ? 16 : 30} lines={small ? 1 : 2} />
      </View>
    </View>
  );
}

/** The tape shelf: the front of the card sleeve, with the tape's black end showing at the top. */
export function Sleeve({ item, art, width, height, small }: MountProps) {
  const id = useArtId('card');
  const look = tapeOf(item, false);
  const lip = Math.round(height * 0.035);
  const pad = width * 0.075;
  const side = width - pad * 2;
  const top = lip + pad;
  const foot = top + side;
  const stripe = Math.max(2, height * 0.014);
  const inks = [look.accent, mix(look.accent, '#FFFFFF', 0.4), SHELF.sticker];
  return (
    <View style={{ width, height }}>
      <Shade width={width} height={height} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#000000" stopOpacity={0.3} />
            <Stop offset="0.05" stopColor="#FFFFFF" stopOpacity={0.22} />
            <Stop offset="0.12" stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0.14} />
          </LinearGradient>
        </Defs>
        <Rect x={2} width={width - 4} height={lip + 3} fill={SHELF.shell} />
        <Path d={`M4 1.2H${width - 4}`} stroke={SHELF.shellLight} strokeWidth={1} />
        <Path d={`M0 ${lip}H${width * 0.38}Q${width * 0.5} ${lip * 2.1} ${width * 0.62} ${lip}H${width}V${height}H0Z`} fill={SHELF.card} />
        {/* Three stripes that go behind the picture and come out under it. */}
        {inks.map((ink, i) => (
          <Path key={i} d={`M0 ${foot - side * 0.3 + i * stripe * 1.7}L${width} ${foot - side * 0.72 + i * stripe * 1.7}`} stroke={ink} strokeWidth={stripe} />
        ))}
        <Rect x={pad - 3} y={top - 3} width={side + 6} height={side + 6} fill={SHELF.card} />
        <Rect y={height - (small ? 5 : 11)} width={width} height={small ? 5 : 11} fill={look.accent} />
        <Rect y={lip} width={width} height={height - lip} fill={`url(#${id})`} />
      </Svg>
      <Photo art={art} size={side} left={pad} top={top} />
      <Name text={item.title} face={font.marker.regular} colour={SHELF.marker} box={{ left: pad, top: foot + 2, width: side, height: height - foot - (small ? 8 : 30) }} ratio={0.62} min={9.5} max={small ? 17 : 34} align="left" />
      {small ? null : <View style={{ position: 'absolute', right: pad, bottom: 14 }}><Words face={font.archivo.bold} size={13} colour={SHELF.printed}>{look.length}</Words></View>}
    </View>
  );
}

/** The parcel pile: a manila tag on its string. */
export function GiftTag({ item, art, width, height, small }: MountProps) {
  const cut = width * 0.24;
  const hole = height * 0.075;
  const pad = width * 0.1;
  const side = width - pad * 2;
  const top = height * 0.15;
  const shape = `M${cut} 0.6H${width - cut}L${width - 0.6} ${cut * 0.72}V${height - 0.6}H0.6V${cut * 0.72}Z`;
  const inner = `M${cut + 2} 4H${width - cut - 2}L${width - 4} ${cut * 0.72 + 2}V${height - 4}H4V${cut * 0.72 + 2}Z`;
  const reel = Math.max(1.6, width * 0.014);
  return (
    <View style={{ width, height }}>
      <Svg width={width + 6} height={height + 8} style={styles.art}>
        <Path d={shape} fill="#1E1408" opacity={0.3} transform="translate(2 4)" />
        <Path d={shape} fill={PILE.manila} stroke={PILE.manilaDark} strokeWidth={0.8} />
        <Path d={inner} fill="none" stroke={PILE.red} strokeWidth={small ? 1 : 1.8} />
        <Circle cx={width / 2} cy={hole} r={width * 0.052} fill={PILE.red} />
        <Circle cx={width / 2} cy={hole} r={width * 0.025} fill="#4E331A" />
        {/* Doubled through the eyelet, both ends away over the top. */}
        <G fill="none" strokeLinecap="round">
          <Path d={`M${width / 2} ${hole}Q${width * 0.4} ${-height * 0.01} ${width * 0.2} 1.5M${width / 2} ${hole}Q${width * 0.6} ${height * 0.012} ${width * 0.72} 1.5`} stroke={PILE.stringDark} strokeWidth={reel + 1.4} />
          <Path d={`M${width / 2} ${hole}Q${width * 0.4} ${-height * 0.01} ${width * 0.2} 1.5M${width / 2} ${hole}Q${width * 0.6} ${height * 0.012} ${width * 0.72} 1.5`} stroke={PILE.string} strokeWidth={reel} />
        </G>
      </Svg>
      <Photo art={art} size={side} left={pad} top={top} />
      <Name text={item.title} face={font.gochi.regular} colour={PILE.marker} box={{ left: pad, top: top + side + 1, width: side, height: height - top - side - 7 }} ratio={0.46} min={10.5} max={small ? 18 : 36} />
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  under: { position: 'absolute', left: 3, top: 3, boxShadow: '3px 7px 12px rgba(40,28,14,0.36), 0px 2px 3px rgba(40,28,14,0.3)' },
  edgePrint: { position: 'absolute' },
});
