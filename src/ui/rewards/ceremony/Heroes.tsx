/** How each kind of thing arrives. All of them end up perfectly still. */
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';

import { badgeById, type Unlock } from '@/core/rewards';
import { font } from '@/theme/fonts';

import { Avatar } from '../../avatars';
import { Award, Badge, INKS, LevelObject } from '../art';
import { NameTape } from '../NameTape';
import { END, into, LAND, mix, out, over, ring, span, type Clock } from './time';

interface HeroProps {
  unlock: Unlock;
  size: number;
  clock: Clock;
}

const fill = StyleSheet.absoluteFill;

/** The place left for it, under it. Gone once covered, so no edge shows. */
function Place({ clock, children }: { clock: Clock; children: ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: clock.value < LAND ? span(clock.value, -60, 60) : 0 }));
  return <Animated.View style={[fill, style]}>{children}</Animated.View>;
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** Laid on its square by hand, then cancelled with today's date. */
function StampHero({ unlock, size, clock }: HeroProps) {
  const laid = useAnimatedStyle(() => {
    const x = span(clock.value, 80, LAND);
    return {
      opacity: span(clock.value, 60, 200),
      transform: [{ translateY: mix(-size * 0.7, 0, out(x)) }, { rotate: `${mix(-19, 0, out(x))}deg` }, { scale: mix(1.45, 1, into(x)) }],
    };
  });
  const HIT = LAND + 420;
  const struck = useAnimatedStyle(() => {
    const x = span(clock.value, HIT - 170, HIT);
    return { opacity: x > 0 ? mix(0.25, 0.86, x) : 0, transform: [{ scale: mix(2.5, 1, into(x)) }, { rotate: '-14deg' }] };
  });
  const [now] = useState(() => new Date(unlock.at ?? Date.now()));
  const mark = size * 0.62;
  return (
    <View style={{ width: size, height: size }}>
      <Place clock={clock}><Badge id={unlock.refId} tier={unlock.tier ?? 1} size={size} state="blind" /></Place>
      <Animated.View style={laid}><Badge id={unlock.refId} tier={unlock.tier ?? 1} size={size} /></Animated.View>
      <Animated.View style={[{ position: 'absolute', right: -mark * 0.42, bottom: -mark * 0.2 }, struck]}>
        <Svg width={mark} height={mark} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={46} fill="none" stroke={INKS.n} strokeWidth={3.4} strokeDasharray="60 1.4 38 0.8 90 2" />
          <Circle cx={50} cy={50} r={33} fill="none" stroke={INKS.n} strokeWidth={2} />
          <Path d="M7 38H93M7 62H93" stroke={INKS.n} strokeWidth={2} />
          <SvgText x={50} y={56.4} fontSize={18} fontFamily={font.mono.bold} fill={INKS.n} textAnchor="middle">{`${now.getDate()} ${MONTHS[now.getMonth()]}`}</SvgText>
          <SvgText x={50} y={33} fontSize={12} fontFamily={font.mono.bold} fill={INKS.n} textAnchor="middle">DONE</SvgText>
          <SvgText x={50} y={78} fontSize={12} fontFamily={font.mono.bold} fill={INKS.n} textAnchor="middle">{String(now.getFullYear())}</SvgText>
        </Svg>
      </Animated.View>
    </View>
  );
}

/** Held over the card, then pushed through it. */
function PinHero({ unlock, size, clock }: HeroProps) {
  const held = useAnimatedStyle(() => {
    const hover = out(span(clock.value, 60, LAND - 160));
    const push = into(span(clock.value, LAND - 110, LAND));
    const give = ring(span(clock.value, LAND, LAND + 420), 1.5);
    return {
      opacity: span(clock.value, 60, 200),
      transform: [
        { translateY: mix(mix(-size * 0.62, -size * 0.13, hover), 0, push) },
        { rotate: `${mix(mix(26, -5, hover), 0, push)}deg` },
        { scale: mix(mix(1.35, 1.2, hover), 1, push) - give * 0.07 },
      ],
    };
  });
  const shadow = useAnimatedStyle(() => {
    const push = into(span(clock.value, LAND - 110, LAND));
    return { opacity: span(clock.value, 100, 360) * (1 - push) * 0.24, transform: [{ scale: mix(0.8, 0.98, push) }, { translateY: size * 0.08 }] };
  });
  // Light crossing the enamel once it is on.
  const glint = useAnimatedStyle(() => {
    const x = span(clock.value, LAND + 260, LAND + 820);
    return { opacity: x > 0 && x < 1 ? 0.55 : 0, transform: [{ translateX: mix(-size * 0.7, size * 0.7, x) }, { rotate: '22deg' }] };
  });
  return (
    <View style={{ width: size, height: size }}>
      <Place clock={clock}><Badge id={unlock.refId} tier={unlock.tier ?? 1} size={size} state="blind" /></Place>
      <Animated.View style={[fill, { borderRadius: size / 2, backgroundColor: '#2A2412' }, shadow]} />
      <Animated.View style={held}><Badge id={unlock.refId} tier={unlock.tier ?? 1} size={size} /></Animated.View>
      <View pointerEvents="none" style={[styles.glintRoom, { width: size * 0.7, height: size * 0.7, left: size * 0.15, top: size * 0.15, borderRadius: size * 0.2 }]}>
        <Animated.View style={[{ width: size * 0.16, height: size * 1.2, top: -size * 0.25, left: size * 0.27, backgroundColor: '#FFFFFF' }, glint]} />
      </View>
    </View>
  );
}

/** Pinned at the top, and left swinging. */
function RosetteHero({ unlock, size, clock }: HeroProps) {
  const style = useAnimatedStyle(() => {
    const x = span(clock.value, 60, LAND);
    const swing = ring(span(clock.value, LAND, END - 100), 3);
    return {
      opacity: span(clock.value, 60, 180),
      transformOrigin: '50% 12%',
      transform: [{ translateY: mix(-size * 0.5, 0, out(x)) }, { scale: over(x, 1.2) * 0.4 + 0.6 }, { rotate: `${mix(-210, 0, out(x)) + swing * 13}deg` }],
    };
  });
  return (
    <View style={{ width: size, height: size }}>
      <Place clock={clock}><Badge id={unlock.refId} tier={unlock.tier ?? 1} size={size} state="blind" /></Place>
      <Animated.View style={style}><Badge id={unlock.refId} tier={unlock.tier ?? 1} size={size} /></Animated.View>
    </View>
  );
}

/** The bar goes up, then the cloth is let fall. */
function RibbonHero({ unlock, size, clock }: HeroProps) {
  const roll = useAnimatedStyle(() => {
    const x = over(span(clock.value, LAND - 220, LAND + 330), 0.9);
    return { height: Math.max(size * 0.15, size * mix(0.15, 1, x)) };
  });
  const bar = useAnimatedStyle(() => {
    const x = out(span(clock.value, 60, LAND - 260));
    const sway = ring(span(clock.value, LAND + 300, END), 2);
    return {
      opacity: span(clock.value, 60, 180),
      transformOrigin: '50% 0%',
      transform: [{ translateY: mix(-size * 0.4, 0, x) }, { scaleY: 1 + sway * 0.035 }, { rotate: `${sway * 2.2}deg` }],
    };
  });
  const coil = useAnimatedStyle(() => {
    const x = span(clock.value, LAND - 220, LAND + 260);
    return { opacity: x >= 1 ? 0 : 1, transform: [{ translateY: size * mix(0.1, 0.9, over(x, 0.9)) }, { scaleY: mix(1, 0.25, x) }] };
  });
  return (
    <View style={{ width: size, height: size }}>
      <Place clock={clock}><Badge id={unlock.refId} tier={unlock.tier ?? 1} size={size} state="blind" /></Place>
      <Animated.View style={bar}>
        <Animated.View style={[styles.clip, { width: size }, roll]}>
          {/* Its own full size, so that the cloth is uncovered rather than shrunk. */}
          <View style={{ width: size, height: size, flexShrink: 0 }}><Badge id={unlock.refId} tier={unlock.tier ?? 1} size={size} /></View>
        </Animated.View>
        <Animated.View style={[{ position: 'absolute', top: 0, left: size * 0.17, width: size * 0.66, height: size * 0.12, borderRadius: size * 0.06, backgroundColor: '#C9BFA6', borderWidth: 2, borderColor: '#A79C80' }, coil]} />
      </Animated.View>
    </View>
  );
}

/** Stood on its plinth under a dust sheet, which is whisked away. */
function AwardHero({ unlock, size, clock }: HeroProps) {
  const set = useAnimatedStyle(() => {
    const x = span(clock.value, 40, 420);
    const knock = ring(span(clock.value, 420, 760), 1.5);
    return { opacity: span(clock.value, 40, 160), transform: [{ translateY: mix(-size * 0.45, 0, into(x)) + knock * -5 }] };
  });
  const OFF = LAND + 260;
  const sheet = useAnimatedStyle(() => {
    const tug = span(clock.value, LAND, OFF);
    const off = into(span(clock.value, OFF, OFF + 420));
    return {
      opacity: 1 - span(clock.value, OFF + 260, OFF + 420),
      transform: [{ translateX: tug * 5 + off * size * 0.95 }, { translateY: tug * -7 - off * size * 0.72 }, { rotate: `${tug * 2 + off * 38}deg` }, { scaleY: 1 + off * 0.2 }],
    };
  });
  return (
    <Animated.View style={[{ width: size, height: size }, set]}>
      <Award id={unlock.refId} size={size} />
      <Animated.View style={[fill, sheet]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Path d="M50 1Q62 1 68 10Q86 14 88 38Q90 66 95 84Q87 89 80 83Q71 91 62 84Q52 91 42 84Q33 91 23 84Q14 89 5 84Q11 62 12 38Q14 14 32 10Q38 1 50 1Z" fill="#EDE6D6" />
          <Path d="M32 11Q26 40 23 84M44 6Q41 44 42 84M58 6Q61 46 62 84M68 11Q76 44 80 83" fill="none" stroke="#CFC5AE" strokeWidth={1.8} />
          <Path d="M50 1Q62 1 68 10Q60 16 50 15Q39 16 32 10Q38 1 50 1Z" fill="#F8F3E8" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

/** The picture turns over: what it was kept in, then what it is kept in now. */
function LevelHero({ unlock, size, clock }: HeroProps) {
  const level = Number(unlock.refId);
  const TURN = LAND - 60;
  const old = useAnimatedStyle(() => {
    const x = span(clock.value, TURN - 170, TURN);
    return { opacity: clock.value < TURN ? span(clock.value, 60, 200) : 0, transform: [{ perspective: 900 }, { rotateY: `${into(x) * 90}deg` }, { scale: mix(1, 1.06, x) }] };
  });
  const fresh = useAnimatedStyle(() => {
    const x = span(clock.value, TURN, TURN + 380);
    return { opacity: clock.value >= TURN ? 1 : 0, transform: [{ perspective: 900 }, { rotateY: `${mix(-90, 0, over(x, 1.4))}deg` }, { scale: mix(1.08, 1, out(x)) }] };
  });
  const print = (n: number) => (
    <View style={[styles.print, { width: size, height: size }]}><LevelObject level={n} size={size - 28} /></View>
  );
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[fill, old]}>{print(Math.max(1, level - 1 - unlock.covers.length))}</Animated.View>
      <Animated.View style={[fill, fresh]}>{print(level)}</Animated.View>
    </View>
  );
}

/** Laid flat and sewn down: the needle goes along with the thread behind it. */
function TitleHero({ unlock, size, clock }: HeroProps) {
  const lay = useAnimatedStyle(() => {
    const x = span(clock.value, 60, LAND - 120);
    return { opacity: span(clock.value, 60, 200), transform: [{ translateY: mix(-46, 0, over(x, 1.1)) }, { rotate: `${mix(-13, 0, out(x))}deg` }] };
  });
  const from = LAND;
  const to = LAND + 720;
  const width = Math.min(290, size * 1.5);
  const thread = useAnimatedStyle(() => ({ width: width * out(span(clock.value, from, to)) }));
  const needle = useAnimatedStyle(() => {
    const x = out(span(clock.value, from, to));
    const stitch = Math.sin(x * Math.PI * 13);
    const away = span(clock.value, to, to + 260);
    return {
      opacity: span(clock.value, from - 140, from) * (1 - away),
      transform: [{ translateX: width * x - 8 + away * 34 }, { translateY: stitch * 6 * (1 - away) - away * 26 }, { rotate: `${stitch * 9 - away * 24}deg` }],
    };
  });
  const line = `M2 5${Array.from({ length: Math.floor(width / 13) }, (_, i) => `M${i * 13 + 2} ${i % 2 ? 4 : 6}L${i * 13 + 9} ${i % 2 ? 6 : 4.4}`).join('')}`;
  return (
    <View style={[styles.centre, { width: Math.max(size, width), height: size * 0.72 }]}>
      <Animated.View style={[styles.cloth, { width }, lay]}>
        <View style={styles.row}><NameTape id={unlock.refId} size={25} /></View>
        <Animated.View style={[styles.clip, styles.thread, thread]}>
          <Svg width={width} height={10}><Path d={line} stroke="#C93A3F" strokeWidth={2.4} strokeLinecap="round" /></Svg>
        </Animated.View>
        <Animated.View style={[styles.needle, needle]}>
          <Svg width={54} height={14}><Path d="M2 7L12 4.6L52 7L12 9.4Z" fill="#8D979D" /><Path d="M7 7H13" stroke="#FFFDF8" strokeWidth={1.4} strokeLinecap="round" /></Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** The bare block, and a roller of ink across it. */
function AvatarHero({ unlock, size, clock }: HeroProps) {
  const from = LAND - 260;
  const to = LAND + 420;
  const place = useAnimatedStyle(() => ({ opacity: span(clock.value, 40, 200), transform: [{ scale: mix(0.9, 1, over(span(clock.value, 40, 340))) }] }));
  const inked = useAnimatedStyle(() => ({ width: size * span(clock.value, from, to) }));
  const roller = useAnimatedStyle(() => {
    const x = span(clock.value, from, to);
    const away = span(clock.value, to, to + 240);
    return {
      opacity: span(clock.value, from - 160, from) * (1 - away),
      transform: [{ translateX: mix(-24, size - 24, x) + away * 40 }, { translateY: Math.sin(x * 9) * 2 }, { rotate: `${away * 14}deg` }],
    };
  });
  const settled = useAnimatedStyle(() => ({ transform: [{ scale: 1 + ring(span(clock.value, to, to + 420), 1.5) * -0.04 }] }));
  const face = size * 0.94;
  return (
    <Animated.View style={[{ width: size, height: size }, place]}>
      <Animated.View style={[fill, settled]}>
        <View style={{ margin: size * 0.03 }}><Avatar id={unlock.refId} size={face} locked ring /></View>
        <Animated.View style={[styles.clip, { position: 'absolute', left: 0, top: 0, height: size }, inked]}>
          <View style={{ width: size, height: size, flexShrink: 0, padding: size * 0.03 }}><Avatar id={unlock.refId} size={face} ring /></View>
        </Animated.View>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', top: -size * 0.05, left: 0 }, roller]}>
        <Svg width={48} height={size * 1.42} viewBox={`0 0 48 ${size * 1.42}`}>
          <Path d={`M24 ${size * 1.08}V${size * 1.2}`} stroke="#8D979D" strokeWidth={6} />
          <Path d={`M24 ${size * 1.18}V${size * 1.36}`} stroke="#A0522D" strokeWidth={15} strokeLinecap="round" />
          <Path d={`M8 4H40V${size * 1.08}H8Z`} fill="#2A2C33" />
          <Path d={`M14 6V${size * 1.06}`} stroke="#5D616D" strokeWidth={4} />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

/** The envelope a surprise has been in, up to the moment its seal is broken. */
export function Envelope({ size, clock }: { size: number; clock: Clock }) {
  const whole = useAnimatedStyle(() => {
    const come = over(span(clock.value, -1250, -900), 1.2);
    const shake = Math.sin(span(clock.value, -820, -420) * Math.PI * 8) * (clock.value > -820 && clock.value < -420 ? 1 : 0);
    const go = into(span(clock.value, -130, 120));
    return { opacity: span(clock.value, -1250, -1130) * (1 - span(clock.value, -20, 120)), transform: [{ scale: mix(0.7, 1, come) }, { rotate: `${shake * 3.4}deg` }, { translateY: go * size * 0.8 }] };
  });
  const flap = useAnimatedStyle(() => {
    const x = out(span(clock.value, -340, -110));
    return { transformOrigin: '50% 0%', transform: [{ scaleY: mix(1, -0.86, x) }] };
  });
  const half = (side: -1 | 1) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks -- called twice, always, in the same order
    useAnimatedStyle(() => {
      const x = span(clock.value, -400, -40);
      return { opacity: 1 - into(x), transform: [{ translateX: side * out(x) * 38 }, { translateY: into(x) * 90 }, { rotate: `${side * x * 60}deg` }] };
    });
  const [left, right] = [half(-1), half(1)];
  const h = size * 0.68;
  const seal = size * 0.3;
  return (
    <Animated.View style={[{ width: size, height: h }, whole]}>
      <Svg width={size} height={h} viewBox="0 0 100 68">
        <Path d="M1 1H99V67H1Z" fill="#CDB687" />
        <Path d="M1 67L42 32H58L99 67Z" fill="#EBDDB9" />
        <Path d="M1 1L46 37L1 67ZM99 1L54 37L99 67Z" fill="#DCC99B" />
      </Svg>
      <Animated.View style={[fill, flap]}>
        <Svg width={size} height={h} viewBox="0 0 100 68"><Path d="M1 1H99L54 40Q50 43 46 40Z" fill="#EFE2C1" stroke="#C6AE7C" strokeWidth={0.8} /></Svg>
      </Animated.View>
      {[left, right].map((style, i) => (
        <Animated.View key={i} style={[{ position: 'absolute', left: (size - seal) / 2, top: h * 0.56 - seal / 2 }, style]}>
          <Svg width={seal} height={seal} viewBox="0 0 40 40">
            <Path d={i === 0 ? 'M20 1Q12 1 9 5Q2 7 3 14Q-1 20 3 26Q3 34 10 35Q14 40 20 39L17 30L22 22L18 13Z' : 'M20 1Q28 0 31 5Q38 6 37 14Q41 20 37 26Q38 34 30 35Q26 40 20 39L17 30L22 22L18 13Z'} fill={i === 0 ? '#B4303B' : '#A32833'} />
          </Svg>
        </Animated.View>
      ))}
    </Animated.View>
  );
}

export function Hero(props: HeroProps) {
  switch (props.unlock.kind) {
    case 'badge':
      switch (badgeById(props.unlock.refId)?.shape) {
        case 'rosette':
          return <RosetteHero {...props} />;
        case 'ribbon':
          return <RibbonHero {...props} />;
        case 'enamel-pin':
          return <PinHero {...props} />;
        default:
          return <StampHero {...props} />;
      }
    case 'award':
      return <AwardHero {...props} />;
    case 'level':
      return <LevelHero {...props} />;
    case 'title':
      return <TitleHero {...props} />;
    case 'avatar':
      return <AvatarHero {...props} />;
  }
}

const styles = StyleSheet.create({
  centre: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', justifyContent: 'center' },
  clip: { overflow: 'hidden' },
  glintRoom: { position: 'absolute', overflow: 'hidden' },
  print: { backgroundColor: '#F3ECD9', alignItems: 'center', justifyContent: 'center', borderWidth: 7, borderColor: '#FFFFFF', boxShadow: '2px 5px 12px rgba(50,40,20,0.3)' },
  cloth: { backgroundColor: '#3B5470', paddingTop: 26, paddingBottom: 30, borderRadius: 3, boxShadow: '2px 5px 12px rgba(50,40,20,0.3)' },
  thread: { position: 'absolute', left: 0, bottom: 13, height: 10 },
  needle: { position: 'absolute', left: 0, bottom: 11 },
});
