import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { FormId } from '@/core';
import { catalogue } from '@/forms/catalogue';
import { Grain } from '@/forms/shared/Grain';

import { ROOMS } from '../launcher/art/rooms';
import { colors } from '../tokens';

/** The colour of the place each style lives in, for anything drawn before its texture. One that is not here gives its backdrop. */
const PLACES: Partial<Record<FormId, string>> = {
  'cinema-tickets': '#4A0F18',
  'chalkboard-menu': '#9C5238',
  'departure-board': '#46535E',
  'sticker-album': '#E9E3D0',
  'beer-mats': '#5A3A22',
  'water-vials': '#DCEAE6',
  'date-due-slip': '#6E4A2C',
  'shadow-board': '#B98F58',
  'fridge-pad': '#BCD7CC',
  plain: colors.paper,
};

/** Whether light text is the one that reads on it. */
export const isDarkWorld = (formId: FormId): boolean =>
  !(formId in PLACES) ? catalogue[formId].statusBar === 'light' : !['sticker-album', 'water-vials', 'fridge-pad', 'shadow-board', 'plain'].includes(formId);

/** Where a style's object would be found: curtains, a café wall, a bar top. */
export const World = memo(function World({ formId }: { formId: FormId }) {
  return (
    <View pointerEvents="none" style={[styles.world, { backgroundColor: PLACES[formId] ?? ROOMS[formId]?.colour ?? catalogue[formId].backdrop }]} aria-hidden>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Texture formId={formId} />
      </Svg>
      <Grain opacity={0.2} frequency={0.8} blendMode="srcOver" style={styles.grain} />
    </View>
  );
});

function Texture({ formId }: { formId: FormId }) {
  // Pattern ids are shared by the whole page on web, so each names its form.
  const fill = `url(#world-${formId})`;
  const pattern = { id: `world-${formId}`, patternUnits: 'userSpaceOnUse' } as const;
  switch (formId) {
    case 'cinema-tickets':
      return (
        <>
          <Defs>
            <LinearGradient id="world-fold" x1="0" x2="1" y1="0" y2="0">
              <Stop offset="0" stopColor="#1E060A" stopOpacity={0.85} />
              <Stop offset="0.35" stopColor="#8E2233" stopOpacity={0.75} />
              <Stop offset="0.55" stopColor="#A93044" stopOpacity={0.6} />
              <Stop offset="1" stopColor="#1E060A" stopOpacity={0.85} />
            </LinearGradient>
            <Pattern {...pattern} width={46} height={400}>
              <Rect width={46} height={400} fill="url(#world-fold)" />
            </Pattern>
            <LinearGradient id="world-house-lights" x1="0" x2="0" y1="0" y2="1">
              <Stop offset="0" stopColor="#12040A" stopOpacity={0.55} />
              <Stop offset="0.45" stopColor="#12040A" stopOpacity={0} />
              <Stop offset="1" stopColor="#12040A" stopOpacity={0.6} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={fill} />
          <Rect width="100%" height="100%" fill="url(#world-house-lights)" />
        </>
      );
    case 'chalkboard-menu':
      return (
        <>
          <Defs>
            <Pattern {...pattern} width={64} height={40}>
              <Rect width={64} height={40} fill="#6F3826" />
              <Rect x={1} y={1} width={61} height={17} rx={1.5} fill="#A65B40" />
              <Rect x={-31} y={21} width={61} height={17} rx={1.5} fill="#98503A" />
              <Rect x={33} y={21} width={61} height={17} rx={1.5} fill="#AE6549" />
            </Pattern>
          </Defs>
          <Rect width="100%" height="100%" fill={fill} />
        </>
      );
    case 'departure-board':
      return (
        <>
          <Defs>
            <Pattern {...pattern} width={92} height={400}>
              <Rect width={92} height={400} fill="#4C5A66" />
              <Rect width={2} height={400} fill="#2F3A43" />
              <Rect x={2} width={1.5} height={400} fill="#6C7B87" />
            </Pattern>
            <LinearGradient id="world-skylight" x1="0" x2="0" y1="0" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.2} />
              <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="1" stopColor="#10161B" stopOpacity={0.4} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={fill} />
          <Rect width="100%" height="100%" fill="url(#world-skylight)" />
        </>
      );
    case 'sticker-album':
      return (
        <>
          <Defs>
            <Pattern {...pattern} width={13} height={13}>
              <Circle cx={6.5} cy={6.5} r={1.5} fill="#C9C0A4" />
            </Pattern>
          </Defs>
          <Rect width="100%" height="100%" fill={fill} />
        </>
      );
    case 'beer-mats':
      return (
        <>
          <Defs>
            <Pattern {...pattern} width={420} height={74}>
              <Rect width={420} height={74} fill="#5E3D24" />
              <Path
                d="M0 14Q110 6 210 15T420 14M0 27Q90 36 200 26T420 27M0 45Q130 38 230 47T420 45M0 60Q80 66 210 58T420 60"
                fill="none"
                stroke="#3F2613"
                strokeWidth={1.4}
                opacity={0.5}
              />
              <Path d="M150 34Q176 24 202 34Q176 45 150 34Z" fill="none" stroke="#3F2613" strokeWidth={1.4} opacity={0.5} />
              <Rect y={72} width={420} height={2} fill="#2B180B" />
              <Rect width={420} height={1.2} fill="#8A5E3A" opacity={0.8} />
            </Pattern>
            <RadialGradient id="world-bar-light" cx="50%" cy="35%" r="75%">
              <Stop offset="0" stopColor="#FFD79A" stopOpacity={0.2} />
              <Stop offset="1" stopColor="#1A0D04" stopOpacity={0.45} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={fill} />
          <Rect width="100%" height="100%" fill="url(#world-bar-light)" />
        </>
      );
    case 'date-due-slip':
      return (
        <>
          <Defs>
            {/* The issue desk: narrow oak boards. */}
            <Pattern {...pattern} width={380} height={58}>
              <Rect width={380} height={58} fill="#75502F" />
              <Path
                d="M0 12Q90 6 190 13T380 12M0 24Q120 30 210 22T380 24M0 39Q70 34 200 41T380 39M0 49Q140 53 240 47T380 49"
                fill="none"
                stroke="#50321A"
                strokeWidth={1.1}
                opacity={0.5}
              />
              <Rect y={56.5} width={380} height={1.5} fill="#3A220F" />
              <Rect width={380} height={1} fill="#9C7347" opacity={0.7} />
            </Pattern>
            <RadialGradient id="world-reading-lamp" cx="42%" cy="30%" r="80%">
              <Stop offset="0" stopColor="#FFE3A6" stopOpacity={0.3} />
              <Stop offset="1" stopColor="#1F1004" stopOpacity={0.45} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={fill} />
          <Rect width="100%" height="100%" fill="url(#world-reading-lamp)" />
        </>
      );
    case 'water-vials':
      return (
        <>
          <Defs>
            <Pattern {...pattern} width={26} height={26}>
              <Line x1={0} y1={0.5} x2={26} y2={0.5} stroke="#B9D3CC" strokeWidth={0.9} />
              <Line x1={0.5} y1={0} x2={0.5} y2={26} stroke="#C8DDD7" strokeWidth={0.9} />
            </Pattern>
          </Defs>
          <Rect width="100%" height="100%" fill={fill} />
        </>
      );
    case 'fridge-pad':
      return (
        <>
          <Defs>
            <LinearGradient id="world-enamel" x1="0" x2="1" y1="0" y2="0.2">
              <Stop offset="0.06" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="0.14" stopColor="#FFFFFF" stopOpacity={0.55} />
              <Stop offset="0.27" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="0.84" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="0.93" stopColor="#FFFFFF" stopOpacity={0.32} />
              <Stop offset="1" stopColor="#5D8879" stopOpacity={0.25} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#world-enamel)" />
        </>
      );
    case 'shadow-board':
      return (
        <>
          <Defs>
            <Pattern {...pattern} width={22} height={22}>
              <Circle cx={11} cy={11.8} r={3} fill="#E3C08A" />
              <Circle cx={11} cy={11} r={2.8} fill="#4A3118" />
            </Pattern>
            <RadialGradient id="world-work-lamp" cx="70%" cy="12%" r="90%">
              <Stop offset="0" stopColor="#FFEBC0" stopOpacity={0.45} />
              <Stop offset="1" stopColor="#3A220C" stopOpacity={0.35} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={fill} />
          <Rect width="100%" height="100%" fill="url(#world-work-lamp)" />
        </>
      );
    case 'plain':
      return (
        <>
          <Defs>
            <Pattern {...pattern} width={20} height={20}>
              <Path d="M20 0V20H0" fill="none" stroke="#DAD4C5" strokeWidth={0.8} />
            </Pattern>
          </Defs>
          <Rect width="100%" height="100%" fill={fill} />
        </>
      );
    // The rest have theirs drawn once, for here and for the room round a list: that, lit from above.
    default: {
      const room = ROOMS[formId];
      const lamp = `world-lamp-${formId}`;
      return (
        <>
          <Defs>
            {room ? <Pattern {...pattern} width={room.w} height={room.h}>{room.draw}</Pattern> : null}
            <RadialGradient id={lamp} cx="50%" cy="25%" r="90%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.16} />
              <Stop offset="1" stopColor="#000000" stopOpacity={0.24} />
            </RadialGradient>
          </Defs>
          {room ? <Rect width="100%" height="100%" fill={fill} /> : null}
          <Rect width="100%" height="100%" fill={`url(#${lamp})`} />
        </>
      );
    }
  }
}

const styles = StyleSheet.create({
  world: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  grain: { opacity: 0.4 },
});
