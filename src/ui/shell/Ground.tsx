import { LinearGradient } from 'expo-linear-gradient';
import { memo, useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';

import type { FormId } from '@/core';

import { ROOMS } from '../launcher/art/rooms';
import { colors } from '../tokens';

interface Weave {
  /** The size of one repeat. */
  w: number;
  h: number;
  /** Drawn as it is, one repeat after another. */
  draw: ReactNode;
}

/** What each form stands in front of: the same room, carried on past its edges. One that is not here has its room in `ROOMS`. */
const WEAVES: Partial<Record<FormId | 'medals', Weave | null>> = {
  // It paints its own foyer from wall to wall.
  'cinema-tickets': null,
  // The kitchen's panelling, board beside board.
  'chalkboard-menu': {
    w: 232, h: 460,
    draw: (
      <>
        <Path d="M0 0H76V460H0Z" fill="#77502D" fillOpacity={0.55} />
        <Path d="M154 0H232V460H154Z" fill="#5C391C" fillOpacity={0.5} />
        <Path d="M76 0V460M154 0V460M231 0V460" stroke="#2B1606" strokeOpacity={0.7} strokeWidth={2.4} />
        <Path d="M78 0V460M156 0V460M1 0V460" stroke="#C08A55" strokeOpacity={0.28} strokeWidth={1.2} />
        <Path
          d="M18 0C24 90 12 180 20 260S26 380 18 460M46 0C40 120 54 200 47 300S42 400 46 460M98 0C104 70 92 160 100 240S104 390 98 460M128 0C122 100 134 190 126 290S130 400 128 460M176 0C182 110 170 200 178 300S180 400 176 460M208 0C202 80 214 170 206 270S210 390 208 460"
          fill="none" stroke="#2B1606" strokeOpacity={0.2} strokeWidth={1.4}
        />
        <Path d="M112 196C105 210 105 226 112 240C119 226 119 210 112 196ZM112 206C109 213 109 223 112 230" fill="none" stroke="#2B1606" strokeOpacity={0.34} strokeWidth={1.4} />
      </>
    ),
  },
  // The slatted wall of a terminal.
  'departure-board': {
    w: 120, h: 18,
    draw: (
      <>
        <Path d="M0 0H120V11H0Z" fill="#1B1B1E" />
        <Path d="M0 0.6H120" stroke="#3A3A40" strokeWidth={1.2} />
        <Path d="M0 11H120V18H0Z" fill="#070708" />
      </>
    ),
  },
  // Drawers of the card catalogue.
  'date-due-slip': {
    w: 98, h: 74,
    draw: (
      <>
        <Rect x={4} y={4} width={90} height={66} rx={2.5} fill="#CDBB91" stroke="#9A8455" strokeOpacity={0.6} strokeWidth={1.2} />
        <Path d="M6 68V6H92" fill="none" stroke="#F1E6C8" strokeOpacity={0.75} strokeWidth={1.2} />
        <Rect x={27} y={15} width={44} height={18} rx={1.5} fill="#EFE4C6" stroke="#8C7038" strokeOpacity={0.75} strokeWidth={1.6} />
        <Path d="M33 22H60M33 27H52" stroke="#8C7038" strokeOpacity={0.4} strokeWidth={1.2} />
        <Path d="M40 48Q40 58 49 58T58 48" fill="none" stroke="#7E632C" strokeOpacity={0.75} strokeWidth={3} strokeLinecap="round" />
      </>
    ),
  },
  // The end papers of the album: shields, row on row.
  'sticker-album': {
    w: 56, h: 72,
    draw: (
      <>
        <Path d="M16 8H40V24Q40 34 28 39Q16 34 16 24Z" fill="#DDD6C1" fillOpacity={0.75} />
        <Path d="M28 8V39Q16 34 16 24V8Z" fill="#CFC6AC" fillOpacity={0.6} />
        <Path d="M-12 44H12V60Q12 70 0 75Q-12 70 -12 60ZM44 44H68V60Q68 70 56 75Q44 70 44 60Z" fill="none" stroke="#CFC6AC" strokeOpacity={0.9} strokeWidth={1.4} />
      </>
    ),
  },
  /** An album of anything but football has medals in it, not shields. */
  medals: {
    w: 56, h: 72,
    draw: (
      <>
        <Path d="M28 9A15 15 0 0 1 28 39A15 15 0 0 1 28 9Z" fill="#DDD6C1" fillOpacity={0.75} />
        <Path d="M28 14A10 10 0 0 1 28 34A10 10 0 0 1 28 14Z" fill="#CFC6AC" fillOpacity={0.6} />
        <Path d="M0 45A15 15 0 0 1 0 75A15 15 0 0 1 0 45ZM56 45A15 15 0 0 1 56 75A15 15 0 0 1 56 45Z" fill="none" stroke="#CFC6AC" strokeOpacity={0.9} strokeWidth={1.4} />
      </>
    ),
  },
  // More of the pub's boards, running the way the table's do.
  'beer-mats': {
    w: 520, h: 216,
    draw: (
      <>
        <Path d="M0 0H520V72H0Z" fill="#4A2D18" fillOpacity={0.8} />
        <Path d="M0 144H520V216H0Z" fill="#643F24" fillOpacity={0.7} />
        <Path d="M0 72H520M0 144H520M0 215H520" stroke="#1F0F05" strokeOpacity={0.8} strokeWidth={2.6} />
        <Path d="M0 74H520M0 146H520M0 1H520" stroke="#B07B4C" strokeOpacity={0.22} strokeWidth={1.2} />
        <Path d="M170 0V72M390 72V144M80 144V216" stroke="#1F0F05" strokeOpacity={0.6} strokeWidth={2} />
        <Path
          d="M0 18C90 10 180 28 270 18S440 12 520 18M0 50C120 58 200 42 310 50S450 56 520 50M0 92C100 100 210 84 300 94S450 98 520 92M0 124C80 116 190 130 290 122S440 118 520 124M0 164C110 172 220 156 320 166S460 170 520 164M0 196C90 188 210 202 300 194S450 190 520 196"
          fill="none" stroke="#1F0F05" strokeOpacity={0.24} strokeWidth={1.5}
        />
      </>
    ),
  },
  // Water, as a chart draws it.
  'water-vials': {
    w: 120, h: 52,
    draw: (
      <Path
        d="M0 13C15 3 25 3 40 13S65 23 80 13S105 3 120 13M0 39C15 31 25 31 40 39S65 47 80 39S105 31 120 39"
        fill="none" stroke="#6FA3A3" strokeOpacity={0.34} strokeWidth={1.3}
      />
    ),
  },
  // The rest of the pegboard.
  'shadow-board': {
    w: 22, h: 22,
    draw: (
      <>
        <Circle cx={11} cy={11.7} r={2.7} fill="#F0CF98" fillOpacity={0.7} />
        <Circle cx={11} cy={11} r={2.5} fill="#5B3D1A" fillOpacity={0.85} />
      </>
    ),
  },
  // The fridge door needs no pattern: see its handle, below.
  'fridge-pad': null,
  plain: { w: 20, h: 20, draw: <Path d="M20 0V20H0" fill="none" stroke="#DAD4C5" strokeWidth={0.8} /> },
};

/**
 * The room a form stands in, drawn from edge to edge of the space beside the
 * rail, and darker towards the corners so that the eye goes to the middle.
 */
export const Ground = memo(function Ground({ formId, dark, medals = false }: { formId: FormId; dark: boolean; medals?: boolean }) {
  // Its own id each time: in a browser, a hidden screen's pattern draws nothing.
  const id = `ground${useId().replace(/\W/g, '')}`;
  const weave = medals ? WEAVES.medals : formId in WEAVES ? WEAVES[formId] : ROOMS[formId];
  const shade = dark ? '0,0,0' : formId === 'fridge-pad' || formId === 'water-vials' || formId === 'the-hob' ? '20,60,56' : '70,50,20';
  const deep = dark ? 0.46 : 0.17;
  return (
    <View pointerEvents="none" style={styles.fill}>
      {weave ? (
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <Pattern id={id} width={weave.w} height={weave.h} patternUnits="userSpaceOnUse">{weave.draw}</Pattern>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      ) : null}
      {formId === 'fridge-pad' ? <FridgeDoor /> : null}
      <LinearGradient
        colors={[`rgba(${shade},${deep})`, `rgba(${shade},0)`, `rgba(${shade},0)`, `rgba(${shade},${deep})`]}
        locations={[0, 0.2, 0.8, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[`rgba(${shade},0)`, `rgba(${shade},0)`, `rgba(${shade},${deep})`]}
        locations={[0, 0.62, 1]} style={StyleSheet.absoluteFill}
      />
    </View>
  );
});

/** Enamel, with the light down one side of it, the seal round the edge and the handle. */
function FridgeDoor() {
  return (
    <>
      <LinearGradient
        colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.5)', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0)']}
        locations={[0, 0.1, 0.17, 0.4]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.12 }} style={StyleSheet.absoluteFill}
      />
      <View style={styles.seal} />
      <LinearGradient colors={['#FFFFFF', '#B9C6C3', '#8FA09C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.handle} />
    </>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  seal: {
    position: 'absolute', left: 12, right: 12, top: 12, bottom: 12, borderRadius: 26, borderWidth: 2,
    borderColor: 'rgba(60,110,98,0.28)', boxShadow: 'inset 1px 2px 0px rgba(255,255,255,0.5)',
  },
  handle: {
    position: 'absolute', right: 32, top: '48%', height: '32%', width: 18, borderRadius: 9,
    borderWidth: 1, borderColor: colors.pencil, boxShadow: '5px 8px 12px rgba(20,60,56,0.35)',
  },
});
