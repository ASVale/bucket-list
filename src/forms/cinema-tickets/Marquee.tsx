import { BlurStyle, Skia, TileMode } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import type { Collection, Stats } from '@/core';
import { font } from '@/theme/fonts';
import { setName } from '@/ui/launcher/format';

import { ChromeButton } from '../shared/ChromeButton';
import { wordsFor } from '../words';
import type { FoyerLayout } from './layout';
import { colour } from './palette';
import { drawSheet, inkPaint, type Sheet } from './paper';
import { Paper, Print } from './PaperImage';

const PHASES = 3;
const INSET = 7;
const CHROME = 46;

/** Bulb centres, evenly spaced round the sign; a multiple of three. */
function bulbsAround(w: number, h: number) {
  const [iw, ih] = [w - INSET * 2, h - INSET * 2];
  const r = 6;
  const corner = (Math.PI / 2) * r;
  const [flatW, flatH] = [iw - r * 2, ih - r * 2];
  const total = 2 * (flatW + flatH) + 4 * corner;
  const count = Math.round(total / 12.5 / PHASES) * PHASES;
  const sides = [
    { length: flatW, x: r, y: 0, dx: 1, dy: 0 },
    { length: flatH, x: iw, y: r, dx: 0, dy: 1 },
    { length: flatW, x: iw - r, y: ih, dx: -1, dy: 0 },
    { length: flatH, x: 0, y: ih - r, dx: 0, dy: -1 },
  ];
  return Array.from({ length: count }, (_, index) => {
    let along = (index / count) * total;
    for (const side of sides) {
      if (along <= side.length) {
        return { x: INSET + side.x + side.dx * along, y: INSET + side.y + side.dy * along };
      }
      along -= side.length;
      if (along <= corner) {
        // Round the corner from this side's end, turning clockwise.
        const angle = along / r;
        const endX = side.x + side.dx * side.length;
        const endY = side.y + side.dy * side.length;
        const [inX, inY] = [-side.dy, side.dx];
        return {
          x: INSET + endX + side.dx * r * Math.sin(angle) + inX * r * (1 - Math.cos(angle)),
          y: INSET + endY + side.dy * r * Math.sin(angle) + inY * r * (1 - Math.cos(angle)),
        };
      }
      along -= corner;
    }
    return { x: INSET + r, y: INSET };
  });
}

function signSheet(w: number, h: number): Sheet {
  return drawSheet(`sign-${w}-${h}`, w, h, 18, (canvas) => {
    const board = Skia.RRectXY(Skia.XYWHRect(0, 0, w, h), 12, 12);
    const shadow = inkPaint('#0A0103', 0.7);
    shadow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 6, true));
    canvas.save();
    canvas.translate(2, 6);
    canvas.drawRRect(board, shadow);
    canvas.restore();

    const metal = Skia.Paint();
    metal.setAntiAlias(true);
    metal.setShader(
      Skia.Shader.MakeLinearGradient(
        { x: 0, y: 0 },
        { x: 0, y: h },
        ['#E9BE68', '#A06D22', '#6B4314'].map((c) => Skia.Color(c)),
        [0, 0.5, 1],
        TileMode.Clamp,
      ),
    );
    canvas.drawRRect(board, metal);
    canvas.drawRRect(
      Skia.RRectXY(Skia.XYWHRect(1.6, 1.6, w - 3.2, h - 3.2), 10.5, 10.5),
      inkPaint('#4B0D16'),
    );
    const face = Skia.RRectXY(Skia.XYWHRect(13.5, 13.5, w - 27, h - 27), 4, 4);
    canvas.drawRRect(face, inkPaint(colour.sign));
    const glow = Skia.Paint();
    glow.setShader(
      Skia.Shader.MakeRadialGradient(
        { x: w / 2, y: h / 2 },
        w * 0.45,
        [Skia.Color('rgba(255,170,70,0.2)'), Skia.Color('rgba(255,170,70,0)')],
        null,
        TileMode.Clamp,
      ),
    );
    canvas.drawRRect(face, glow);
    canvas.drawRRect(face, inkPaint(colour.brass, 0.7, 1));
    bulbsAround(w, h).forEach(({ x, y }) => {
      canvas.drawCircle(x, y + 0.5, 3.7, inkPaint('#23060A'));
      canvas.drawCircle(x, y, 2.9, inkPaint('#8F5A1C'));
      canvas.drawCircle(x - 0.8, y - 0.8, 0.9, inkPaint('#E7B667', 0.8));
    });
  }, { rank: 0, stand: { colour: '#4B0D16', radius: 12 } });
}

function litSheet(w: number, h: number, phase: number): Sheet {
  return drawSheet(`lit-${w}-${h}-${phase}`, w, h, 18, (canvas) => {
    const halo = inkPaint('#FFB03A', 0.75);
    halo.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 4, true));
    bulbsAround(w, h).forEach(({ x, y }, index) => {
      if (index % PHASES !== phase) return;
      canvas.drawCircle(x, y, 5.5, halo);
      canvas.drawCircle(x, y, 3.1, inkPaint(colour.bulb));
      canvas.drawCircle(x - 0.3, y - 0.3, 1.7, inkPaint('#FFF6D8'));
    });
  });
}

function Lights({ sheet, phase, chase }: { sheet: Sheet; phase: number; chase: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    // Each third of the bulbs dims in turn; none ever goes fully dark.
    const away = Math.abs(((chase.value - phase + PHASES * 1.5) % PHASES) - PHASES / 2);
    return { opacity: 1 - 0.72 * Math.max(0, 1 - away) };
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Paper sheet={sheet} />
    </Animated.View>
  );
}

export interface MarqueeProps {
  layout: FoyerLayout;
  collection: Collection;
  stats: Stats;
  onBack: () => void;
  onAdd: () => void;
  onFlip: () => void;
}

export function Marquee({ layout, collection, stats, onBack, onAdd, onFlip }: MarqueeProps) {
  const { marquee, left, column, text } = layout;
  // Two buttons on the right: add, and turn over.
  const w = column - CHROME * 2 - 40;
  const h = marquee.h;
  const still = useReducedMotion();
  const chase = useSharedValue(0);

  useEffect(() => {
    // Half-way between two phases every bulb is close to fully lit.
    chase.value = still
      ? 0.5
      : withRepeat(withTiming(PHASES, { duration: 2700, easing: Easing.linear }), -1, false);
  }, [chase, still]);

  const roomy = h / text > 74.4;
  const large = column >= 600;
  // Two lines and the count have to stand clear of the bulbs above and below.
  const name = setName(collection.title, {
    width: w - 44, height: h - (roomy ? 47 : 35) * text, ratio: 0.52, leading: 1.03, min: 11.5, max: (large ? 42 : roomy ? 29 : 21) * text, lines: 2,
  });
  const count =
    stats.total === 0
      ? wordsFor(collection, 'cinema-tickets').home ? 'Nothing on the bill' : 'Nothing on the list'
      : `${stats.done} ${collection.wording.done} · ${stats.todo} to go`;

  return (
    <View style={{ position: 'absolute', left, top: marquee.y, width: column, height: h }}>
      <ChromeButton
        kind="back"
        onPress={onBack}
        color={colour.cream}
        background="rgba(26,5,8,0.72)"
        style={{ position: 'absolute', left: 3, top: h / 2 - 20 }}
      />
      <View style={{ position: 'absolute', left: CHROME, width: w, height: h }}>
        <Paper sheet={signSheet(w, h)} />
        {[0, 1, 2].map((phase) => (
          <Lights key={phase} sheet={litSheet(w, h, phase)} phase={phase} chase={chase} />
        ))}
        <View style={styles.words}>
          <Print
            accessibilityRole="header"
            numberOfLines={2}
            style={[styles.title, { fontSize: name.size, lineHeight: name.size * 1.03 }]}>
            {name.text}
          </Print>
          <Print grows numberOfLines={1} style={[styles.count, { fontSize: large ? 14 : roomy ? 11.5 : 9.5, lineHeight: large ? 18 : roomy ? 15 : 12 }]}>
            {count}
          </Print>
        </View>
      </View>
      <ChromeButton
        kind="add"
        onPress={onAdd}
        color={colour.cream}
        background="rgba(26,5,8,0.72)"
        style={{ position: 'absolute', right: 43, top: h / 2 - 20 }}
      />
      <ChromeButton
        kind="flip"
        onPress={onFlip}
        color={colour.cream}
        background="rgba(26,5,8,0.72)"
        style={{ position: 'absolute', right: 3, top: h / 2 - 20 }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  words: {
    ...StyleSheet.absoluteFill,
    paddingHorizontal: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: colour.cream,
    fontFamily: font.barlow.bold,
    letterSpacing: 1,
    textAlign: 'center',
    textTransform: 'uppercase',
    textShadowColor: 'rgba(255,178,74,0.55)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 9,
  },
  count: { color: colour.bulb, fontFamily: font.mono.medium },
});
