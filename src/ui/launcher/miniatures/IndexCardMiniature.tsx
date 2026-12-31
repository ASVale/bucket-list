import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { roughBox } from '../../sketch/paths';
import { Sketch } from '../../sketch/Sketch';
import { colors } from '../../tokens';
import { cardLook } from '../cardLook';
import { Doodle } from '../Doodle';
import { useLettering } from '../art/Words';
import { BLANK, progressLine, setName, shortProgress } from '../format';
import type { MiniatureProps } from '../types';

const LINE = 24;
/** Where the writing starts on each cut of paper. */
const TOP = { card: 11, pad: 22, sticky: 13, tag: 26 } as const;

/**
 * Any list without a dressed form: an index card, a page off a pad, a sticky
 * note or a parcel tag, with a doodle of what it is about. Held down, it lies
 * flat under the finger.
 */
export function IndexCardMiniature(props: MiniatureProps) {
  const k = useLettering();
  const { collection, stats, next, todo, compact, width, height, press } = props;
  const { cut, stock, doodle, tilt } = cardLook(collection);
  const angle = compact ? tilt : tilt * 0.75;
  const pad = compact ? 9 : 14;
  const top = compact && cut === 'tag' ? 20 : TOP[cut];
  const doodleSize = compact ? 22 : 34;
  const textW = width - pad * 2 - (compact ? 0 : doodleSize + 4);
  const name = setName(collection.title, {
    width: textW, ratio: 0.55, leading: 1.15, min: compact ? 11.5 : 13, max: (compact ? 16 : 21) * k, lines: 3, height: height - top - 38 * k,
  });

  const paper = useAnimatedStyle(() => ({
    transform: [{ rotate: `${angle * (1 - press.get())}deg` }, { translateY: press.get() * 3 }],
  }));

  // As many of the next few as there are lines for.
  const room = height - top - name.lines * name.size * 1.15 - 34 * k;
  const lines = Math.max(0, Math.min(3, Math.floor(room / (LINE * k))));
  const items = (todo ?? (next ? [next] : [])).slice(0, lines);

  return (
    <Animated.View
      style={[
        { width, height, paddingHorizontal: pad, paddingTop: top },
        cut === 'tag' ? null : [styles.paper, { backgroundColor: stock }],
        cut === 'sticky' && styles.sticky,
        cut === 'pad' && styles.pad,
        paper,
      ]}>
      {cut === 'tag' ? <TagShape width={width} height={height} stock={stock} /> : null}
      {cut === 'pad' ? <Wire width={width} /> : null}
      {cut === 'sticky' ? <View style={styles.gum} /> : null}

      <Text allowFontScaling={false}
        style={[styles.title, { fontSize: name.size, lineHeight: name.size * 1.15, width: textW }]}
        numberOfLines={3}>
        {name.text}
      </Text>
      {cut === 'card' ? <View style={[styles.red, { marginHorizontal: -pad }]} /> : null}
      <Text maxFontSizeMultiplier={PAINTED} style={[styles.progress, compact && styles.smallProgress]} numberOfLines={1}>
        {compact ? shortProgress(stats) : progressLine(stats, collection.wording)}
      </Text>

      {compact
        ? null
        : Array.from({ length: lines }, (_, index) => (
            <Line key={index} item={items[index]} first={index === 0} ruled={cut !== 'sticky' && cut !== 'tag'} />
          ))}

      <View
        style={
          compact
            ? { position: 'absolute', right: 6, bottom: 5 }
            : { position: 'absolute', right: 11, top: top - 1 }
        }>
        <Doodle name={doodle} size={doodleSize} color={cut === 'tag' ? '#7A5A2C' : colors.pencil} />
      </View>
    </Animated.View>
  );
}

/** One of the next few: a pencilled box and its name, the first highlighted. */
function Line({ item, first, ruled }: { item?: ItemView; first: boolean; ruled: boolean }) {
  const k = useLettering();
  return (
    <View style={[styles.line, { height: LINE * k }, ruled && styles.ruled]}>
      {item ? (
        <>
          <Svg width={13} height={13} style={styles.box}>
            <Path d={roughBox(13, 13, item.id.length)} stroke={colors.pencil} strokeWidth={1} fill="none" />
          </Svg>
          <View style={styles.words}>
            {first ? <Sketch mark="swipe" color={colors.highlighter} seed={2} style={styles.swipe} /> : null}
            <Text maxFontSizeMultiplier={PAINTED} style={styles.item} numberOfLines={1}>
              {item.title}
            </Text>
          </View>
        </>
      ) : (
        <Text maxFontSizeMultiplier={PAINTED} style={styles.item}>{BLANK}</Text>
      )}
    </View>
  );
}

/** The wire binding along the top of a pad. */
function Wire({ width }: { width: number }) {
  const loops = Math.max(5, Math.floor((width - 16) / 13));
  const step = (width - 16) / (loops - 1);
  let holes = '';
  let wire = '';
  for (let i = 0; i < loops; i++) {
    const x = 8 + step * i;
    holes += `M${x - 2.2} 9a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0`;
    wire += `M${x} 9Q${x + 3.5} 2 ${x} -3Q${x - 3} -4 ${x - 2.4} 2`;
  }
  return (
    <Svg width={width} height={18} style={styles.wire}>
      <Path d={holes} fill="#8E887A" />
      <Path d={wire} fill="none" stroke="#5F5B52" strokeWidth={1.5} strokeLinecap="round" />
    </Svg>
  );
}

/** A manila parcel tag: cut corners, a reinforced hole, a loop of string. */
function TagShape({ width: w, height: h, stock }: { width: number; height: number; stock: string }) {
  const c = Math.min(22, w * 0.17);
  const d = `M${c} 0H${w - c}L${w} ${c}V${h - 4}Q${w} ${h} ${w - 4} ${h}H4Q0 ${h} 0 ${h - 4}V${c}Z`;
  return (
    <Svg width={w + 12} height={h + 16} style={styles.shape}>
      <Path d={d} fill="#3C2814" opacity={0.09} transform="translate(4 9)" />
      <Path d={d} fill="#3C2814" opacity={0.14} transform="translate(2 4)" />
      <Path d={d} fill={stock} />
      <Circle cx={w / 2} cy={11} r={6.5} fill="#C98F4E" />
      <Circle cx={w / 2} cy={11} r={3} fill={colors.paper} />
      <Path
        d={`M${w / 2} 11Q${w / 2 + 10} -4 ${w / 2 + 24} -5Q${w / 2 + 36} -4 ${w / 2 + 30} 3`}
        fill="none"
        stroke="#9A7B4A"
        strokeWidth={1.6}
        strokeLinecap="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  paper: { borderRadius: 4, boxShadow: '3px 7px 12px rgba(50,40,20,0.25)' },
  // Stuck down along the top, lifting at the foot.
  sticky: { borderRadius: 1, borderBottomRightRadius: 16, boxShadow: '4px 11px 12px rgba(50,40,20,0.27)' },
  gum: { position: 'absolute', left: 0, right: 0, top: 0, height: 9, backgroundColor: 'rgba(60,40,0,0.05)' },
  pad: { borderTopLeftRadius: 5, borderTopRightRadius: 5, boxShadow: '1px 2px 0px #E2DED4, 3px 8px 13px rgba(50,40,20,0.27)' },
  wire: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  shape: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  title: { fontFamily: font.inter.bold, letterSpacing: -0.4, color: colors.ink },
  red: { height: 1.5, backgroundColor: colors.margin, marginTop: 6 },
  progress: { fontFamily: font.mono.medium, fontSize: 11.5, lineHeight: 24, color: '#5E594F' },
  smallProgress: { fontSize: 11, lineHeight: 20 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ruled: { borderTopWidth: 1, borderTopColor: 'rgba(90,80,60,0.16)' },
  box: { flexShrink: 0 },
  words: { flexShrink: 1, paddingHorizontal: 3 },
  swipe: { top: 1, bottom: 1 },
  item: { fontFamily: font.inter.medium, fontSize: 13.5, lineHeight: 19, color: colors.ink },
});
