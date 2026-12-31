import { memo, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { PLAIN } from '@/ui/a11y/textScale';

import { useLarger } from '../shell/larger';
import type { ErrandLook, Lettering } from './errandLook';
import type { DueMark } from './errandPicks';

const AnimatedPath = Animated.createAnimatedComponent(Path);
export const BOX = 'M4 4.6Q12 3.6 21 4.2Q20.4 12 21.2 20.4Q12 21.4 3.6 20.6Q4.4 12 4 4.6Z';
const TICK = 'M6.5 12.5L11 17.8Q15 9 23.5 2';
const TICK_LENGTH = 32;
export const GOING_MS = 300;

/** What is kept free on the left of a row, and between its box and its words, on each sort of paper. */
export const ROW_ROOM: Record<ErrandLook['cut'], { left: number; right: number; gap: number }> = {
  pad: { left: 14, right: 16, gap: 24 },
  board: { left: 12, right: 0, gap: 12 },
  parcel: { left: 0, right: 0, gap: 12 },
  tag: { left: 0, right: 0, gap: 12 },
  sheet: { left: 0, right: 0, gap: 12 },
  strip: { left: 0, right: 0, gap: 12 },
};

export const letters = ({ family, size, colour, caps, track }: Lettering, leading = 1.3) => ({
  fontFamily: family,
  fontSize: size,
  lineHeight: Math.round(size * leading * 2) / 2,
  letterSpacing: track,
  color: colour,
  textTransform: caps ? ('uppercase' as const) : ('none' as const),
  // Handwriting leans out past the end of its last letter.
  paddingRight: 3,
});

export interface TickRowProps {
  id: string;
  title: string;
  look: ErrandLook;
  due: DueMark | null;
  note: string | null;
  done: boolean;
  /** Seen to be done, and now closing up to make room for the next. */
  going: boolean;
  /** It was not there when the list was first drawn: it comes in from the side. */
  born: boolean;
  onPress: (id: string) => void;
}

/** One thing to do. Press it anywhere and it is ticked; again and it is not. */
export const TickRow = memo(function TickRow({ id, title, look, due, note, done, going, born, onPress }: TickRowProps) {
  const reduced = useReducedMotion();
  const { big, lines } = useLarger();
  const [height, setHeight] = useState(0);
  const [oneLine, setOneLine] = useState(true);
  const drawn = useSharedValue(done ? 1 : 0);
  const here = useSharedValue(born && !reduced ? 0 : 1);
  const closed = useSharedValue(0);

  useEffect(() => {
    const to = done ? 1 : 0;
    drawn.set(reduced ? to : withTiming(to, { duration: done ? 300 : 160, easing: Easing.out(Easing.quad) }));
  }, [done, drawn, reduced]);
  useEffect(() => {
    if (here.get() === 0) here.set(withDelay(30, withSpring(1, { damping: 17, stiffness: 170 })));
  }, [here]);
  useEffect(() => {
    closed.set(going && !reduced ? withTiming(1, { duration: GOING_MS, easing: Easing.inOut(Easing.quad) }) : going ? 1 : 0);
  }, [going, closed, reduced]);

  const tick = useAnimatedProps(() => ({ strokeDashoffset: TICK_LENGTH * (1 - drawn.get()), opacity: drawn.get() > 0.02 ? 1 : 0 }));
  const strike = useAnimatedStyle(() => ({ transform: [{ scaleX: drawn.get() }] }));
  const row = useAnimatedStyle(() => ({
    opacity: (1 - closed.get()) * here.get() * (1 - drawn.get() * 0.38),
    transform: [{ translateX: (1 - here.get()) * 26 }],
  }));
  const room = useAnimatedStyle(() => (closed.get() > 0 && height > 0 ? { height: height * (1 - closed.get()) } : { height: 'auto' as const }));

  const { left, right, gap } = ROW_ROOM[look.cut];
  const board = look.cut === 'board';
  const side = due?.text ?? note;
  const said = [title, note, due?.text].filter(Boolean).join(', ');
  const beside = side ? (
    <View
      style={
        board
          ? [styles.stub, big && styles.stubUnder, due?.kind === 'late' && styles.stubLate, due?.kind === 'today' && styles.stubToday]
          : [due?.kind === 'late' && styles.late, due?.kind === 'today' && styles.today]
      }>
      <Text
        maxFontSizeMultiplier={PLAIN}
        numberOfLines={lines(1)}
        style={[letters(look.note), due?.kind === 'late' && styles.onRed, due?.kind === 'today' && styles.onYellow]}>
        {side}
      </Text>
    </View>
  ) : null;

  return (
    <Animated.View style={[styles.room, room]}>
      <Animated.View onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)} style={[board && styles.own, row]}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={said}
          aria-checked={done}
          onPress={() => onPress(id)}
          style={({ pressed }) => [
            styles.row,
            { paddingLeft: left, paddingRight: right, columnGap: gap },
            board ? styles.slat : { borderTopWidth: look.cut === 'parcel' ? 1.3 : 1, borderTopColor: look.rule ?? 'transparent' },
            pressed && styles.pressed,
          ]}>
          <Svg width={24} height={24} viewBox="0 0 25 25" style={styles.box}>
            <Path d={BOX} fill="none" stroke={look.row.colour} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
            <AnimatedPath
              animatedProps={tick}
              d={TICK} fill="none" stroke={look.tick} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={TICK_LENGTH}
            />
          </Svg>
          <View style={[styles.words, board && styles.slatWords]}>
            <View style={styles.name}>
              <Text
                maxFontSizeMultiplier={PLAIN}
                numberOfLines={lines(2)}
                onLayout={({ nativeEvent }) => setOneLine(nativeEvent.layout.height < look.row.size * 1.9 * (big ? 2 : 1))}
                style={[letters(look.row), done && !oneLine && styles.struck]}>
                {title}
              </Text>
              {oneLine ? <Animated.View style={[styles.strike, { backgroundColor: look.row.colour }, strike]} /> : null}
            </View>
            {big && beside ? <View style={styles.under}>{beside}</View> : null}
          </View>
          {big ? null : beside}
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  room: { overflow: 'visible' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 46 },
  pressed: { opacity: 0.7 },
  box: { flexShrink: 0, overflow: 'visible' },
  words: { flex: 1, minWidth: 0, paddingVertical: 5 },
  name: { alignSelf: 'flex-start', maxWidth: '100%' },
  strike: { position: 'absolute', left: -2, right: -2, top: '55%', height: 1.8, transformOrigin: 'left' },
  struck: { textDecorationLine: 'line-through' },
  under: { alignSelf: 'flex-start', marginTop: 3 },
  // Each job on the board has a slat of its own.
  own: { paddingTop: 7 },
  slat: { backgroundColor: '#F4EACB', borderRadius: 2, boxShadow: '0px 2px 4px rgba(50,30,5,0.35)' },
  slatWords: { paddingRight: 8 },
  stub: {
    alignSelf: 'stretch',
    minWidth: 72,
    paddingHorizontal: 7,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EBDDB4',
    borderLeftWidth: 1,
    borderLeftColor: '#A98E58',
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
  },
  stubUnder: { alignSelf: 'flex-start', borderLeftWidth: 0, paddingVertical: 2 },
  stubLate: { backgroundColor: '#B8262C' },
  stubToday: { backgroundColor: '#F0B02E' },
  late: { backgroundColor: '#B8262C', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 2 },
  today: { backgroundColor: '#FFE14D', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 2, boxShadow: '0px 0px 0px 1px #D9B92B' },
  onRed: { color: '#FFFFFF' },
  onYellow: { color: '#1B1B1B' },
});
