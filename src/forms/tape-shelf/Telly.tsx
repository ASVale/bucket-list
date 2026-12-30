import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';

import { SheetImage } from '../shared/SheetImage';
import { useCabinet } from './cabinet';
import { blueSheet, tellySheet, tubeSheet } from './draw/furniture';
import type { Box } from './metrics';

/** The set itself, where there is room for it, with what the machine is putting on the screen. */
export const Telly = memo(function Telly({ box, screen, next, todo, done, looking }: {
  box: Box;
  screen: Box;
  next: ItemView | null;
  todo: number;
  done: number;
  /** The lucky dip is going. */
  looking: boolean;
}) {
  const { words } = useCabinet();
  const size = Math.max(13, Math.round(screen.w * 0.062));
  const line = { fontSize: size, lineHeight: Math.round(size * 1.12) };
  const mode = looking ? 'SEARCH' : next ? 'PLAY' : 'STOP';
  return (
    <View pointerEvents="none" aria-hidden style={{ position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h }}>
      <SheetImage sheet={tellySheet({ w: box.w, h: box.h, screen })} />
      <SheetImage sheet={blueSheet(screen.w, screen.h)} x={screen.x} y={screen.y} />
      <View style={[styles.screen, { left: screen.x, top: screen.y, width: screen.w, height: screen.h, padding: size * 0.95 }]}>
        <View style={styles.row}>
          <View style={styles.mode}>
            <Text allowFontScaling={false} style={[styles.text, line]}>{mode}</Text>
            <Svg width={size * 1.1} height={size * 0.62} viewBox="0 0 22 12">
              <Path d={looking ? 'M0 0l10 6L0 12Z M11 0l10 6L11 12Z' : next ? 'M3 0l10 6L3 12Z' : 'M3 1h10v10H3Z'} fill="#F4F6FF" />
            </Svg>
          </View>
          <Text allowFontScaling={false} style={[styles.text, line]}>SP</Text>
        </View>
        <View style={styles.middle}>
          <Text allowFontScaling={false} style={[styles.text, line, styles.dim]}>{looking ? 'ONE MOMENT' : next ? 'NEXT' : 'NO TAPE'}</Text>
          <Text allowFontScaling={false} numberOfLines={3} style={[styles.text, { fontSize: size * 1.75, lineHeight: size * 1.6 }]}>
            {(looking ? '. . .' : next ? next.title : `${done} ${words.done}`).toUpperCase()}
          </Text>
        </View>
        <View style={styles.row}>
          <Text allowFontScaling={false} style={[styles.text, line]}>{`${todo} ${words.todo}`.toUpperCase()}</Text>
          <Text allowFontScaling={false} style={[styles.text, line]}>{`${done} ${words.done}`.toUpperCase()}</Text>
        </View>
      </View>
      <SheetImage sheet={tubeSheet(screen.w, screen.h)} x={screen.x} y={screen.y} />
    </View>
  );
});

const styles = StyleSheet.create({
  screen: { position: 'absolute', justifyContent: 'space-between' },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  mode: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  middle: { gap: 1 },
  // White that has bled a little to the right, as it does off tape.
  text: { fontFamily: font.vcr.regular, color: '#F4F6FF', textShadowColor: 'rgba(255,120,150,0.55)', textShadowOffset: { width: 1.2, height: 0 }, textShadowRadius: 1.6 },
  dim: { opacity: 0.72 },
});
