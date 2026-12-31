import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { worldSpot } from '../art/shapes';
import { useLettering, Words } from '../art/Words';
import { PosterRail, ScratchWorld, Snap } from '../art/World';
import { progressLine, setName, shortProgress, shortTitle } from '../format';
import type { MiniatureProps } from '../types';

/**
 * Countries: the scratch-off poster on its two rails, every country been to
 * rubbed down to its colour, and a photograph pinned where the last one was.
 * Held down, the photograph swings on its pin.
 */
export function WorldMapMiniature({ collection, stats, next, latest, done = [], compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const rail = compact ? 6 : 8;
  const inset = compact ? 5 : 6;
  const head = (compact ? 23 : 29) * k;
  const [paperW, paperH] = [width - inset * 2, height - rail * 2];
  const mapW = paperW - 10;
  const mapH = paperH - head - 6;
  // All of the land where there is room; otherwise the middle of it, which most people start with.
  const h = Math.min(312, (mapH / mapW) * 690);
  const crop = { x: 18, y: Math.max(8, 150 - h / 2 - (h < 300 ? 12 : 0)), w: 690, h };
  const unit = mapW / crop.w;
  const count = compact ? shortProgress(stats) : progressLine(stats, collection.wording);
  const name = setName(collection.title, { width: paperW - 24 - count.length * (compact ? 6.2 : 6.7) * k, ratio: 0.8, min: compact ? 9 : 11, max: (compact ? 14 : 18) * k, lines: 1 });
  const snap = compact ? 25 : 34;
  const at = latest?.lat !== undefined && latest.lng !== undefined ? worldSpot(latest.lat, latest.lng) : null;
  const pin = at ? { x: (at.x - crop.x) * unit, y: (at.y - crop.y) * unit } : null;
  // Out to sea from where it was taken, so that it hides as little as it can.
  const hang = pin && { left: Math.max(2, Math.min(mapW - snap - 2, pin.x < mapW * 0.42 ? pin.x - snap * 1.5 : pin.x - snap * 1.9)), top: Math.max(-4, Math.min(mapH - snap * 1.25, pin.y + 2)) };
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: `${-6 + press.get() * 13}deg` }] }));
  return (
    <View style={{ width, height, transform: [{ rotate: '0.8deg' }] }}>
      <View style={[styles.paper, { left: inset, top: rail - 1, width: paperW, height: paperH + 2 }]}>
        <Svg width={paperW} height={paperH + 2} style={StyleSheet.absoluteFill}>
          <Path d={`M4.5 0V${paperH + 2}M${paperW - 4.5} 0V${paperH + 2}`} stroke="#E8CF86" strokeOpacity={0.5} strokeWidth={0.7} />
          <Path d={`M0 0H${paperW}V9Q${paperW / 2} 3 0 9Z`} fill="#000000" opacity={0.2} />
        </Svg>
        <View style={[styles.head, { height: head, paddingHorizontal: compact ? 9 : 12 }]}>
          <Words face={font.jost.bold} size={name.size} set colour="#F1DC9A" track={name.size * 0.13} caps>{name.text}</Words>
          <Words face={font.mono.medium} size={compact ? 10 : 11} colour="#C3CCE0">{count}</Words>
        </View>
        <View style={{ marginLeft: 5, width: mapW, height: mapH }}>
          <View style={styles.map}><ScratchWorld width={mapW} height={mapH} crop={crop} done={done} next={next} /></View>
          {hang && pin ? (
            <>
              <Svg width={mapW} height={mapH} style={styles.over}>
                <Path d={`M${hang.left + snap / 2} ${hang.top + 2}L${pin.x} ${pin.y}`} stroke="#F4ECD2" strokeWidth={0.8} strokeDasharray="2 1.6" />
                <Path d={`M${pin.x - 1.8} ${pin.y}a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0`} fill="#FFFFFF" stroke="#14213D" strokeWidth={0.6} />
              </Svg>
              <Animated.View style={[styles.snap, { left: hang.left, top: hang.top, width: snap, height: snap * 1.18 }, swing]}><Snap size={snap} /></Animated.View>
            </>
          ) : null}
          {compact || !next ? null : (
            <View style={styles.next}>
              <Words face={font.jost.bold} size={12} colour="#FFE14D">{`Next: ${shortTitle(next)}`}</Words>
            </View>
          )}
        </View>
      </View>
      <View style={styles.top}><PosterRail width={width} height={rail} /></View>
      <View style={styles.foot}><PosterRail width={width} height={rail} /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { position: 'absolute', backgroundColor: '#14213D', boxShadow: '4px 9px 14px rgba(20,24,40,0.34)' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  map: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  over: { position: 'absolute', overflow: 'visible' },
  snap: { position: 'absolute', transformOrigin: '50% 3px' },
  next: { position: 'absolute', left: 6, bottom: 2, backgroundColor: 'rgba(20,33,61,0.86)', paddingHorizontal: 4, borderRadius: 1 },
  top: { position: 'absolute', left: 0, top: 0 },
  foot: { position: 'absolute', left: 0, bottom: 0 },
});
