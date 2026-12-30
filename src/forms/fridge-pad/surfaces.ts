import { Skia, TileMode } from '@shopify/react-native-skia';

import { grainShader } from '../shared/noiseTile';
import { sheetOf } from '../shared/sheets';
import { colour } from './palette';

/**
 * The door and the paper, each painted once with Skia, off screen, and kept as
 * an ordinary picture. Two sheets can then be on show at a time (one of them
 * in the air) without a live canvas between them.
 */

const DOOR = 1.5;
const PAPER = 2;

/** One flat colour whose strength is noise. */
function noise(density: number, hex: string, freqX: number, freqY: number, octaves: number, seed: number, gain: number, floor: number, tile?: { w: number; h: number }) {
  const [r, g, b] = Skia.Color(hex);
  const brush = Skia.Paint();
  brush.setShader(grainShader({ freqX, freqY, octaves, seed, tile }, density));
  brush.setColorFilter(
    Skia.ColorFilter.MakeMatrix([0, 0, 0, 0, r, 0, 0, 0, 0, g, 0, 0, 0, 0, b, gain, 0, 0, 0, -floor * gain]),
  );
  return brush;
}

function wash(from: [number, number], to: [number, number], colours: string[], stops: number[]) {
  const brush = Skia.Paint();
  brush.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: from[0], y: from[1] }, { x: to[0], y: to[1] },
      colours.map((one) => Skia.Color(one)), stops, TileMode.Clamp,
    ),
  );
  return brush;
}

/*
 * The enamel of the door, in three layers. It is as large as the screen, but all
 * of it is either smooth, so that a few pixels will do, or the same all over, so
 * that one square of it will do, laid edge to edge.
 */
const SMOOTH = 0.5;
export const PEEL = 256;

/** A cool light from the left. */
export const enamelSheet = (w: number, h: number) =>
  sheetOf(`fridge-pad/enamel-${w}-${h}`, w, h, (canvas) => {
    canvas.drawRect(Skia.XYWHRect(0, 0, w, h), wash([0, 0], [0, h], ['#C9E2D8', '#B9D6CA', '#A8C8BB'], [0, 0.45, 1]));
  }, { density: SMOOTH, opaque: true, rank: 0, stand: { colour: colour.door } });

/** The faint orange peel of sprayed paint. Its edges meet. */
export const peelSheet = () =>
  sheetOf('fridge-pad/2/peel', PEEL, PEEL, (canvas) => {
    const all = Skia.XYWHRect(0, 0, PEEL, PEEL);
    const tile = { w: PEEL * DOOR, h: PEEL * DOOR };
    canvas.drawRect(all, noise(DOOR, '#5D8879', 0.5, 0.5, 2, 5, 0.42, 0.42, tile));
    canvas.drawRect(all, noise(DOOR, '#FFFFFF', 0.5, 0.5, 2, 9, 0.5, 0.46, tile));
  }, { density: DOOR, rank: 0 });

/** The window, reflected: two soft bars leaning with the light. Then the shade at the edge. */
export const glareSheet = (w: number, h: number) =>
  sheetOf(`fridge-pad/glare-${w}-${h}`, w, h, (canvas) => {
    const all = Skia.XYWHRect(0, 0, w, h);
    canvas.drawRect(
      all,
      wash([0, 0], [w, h * 0.13], ['#FFFFFF00', '#FFFFFF8C', '#FFFFFF66', '#FFFFFF00', '#FFFFFF00', '#FFFFFF52', '#FFFFFF00'],
        [0.05, 0.12, 0.16, 0.25, 0.84, 0.93, 1]),
    );
    canvas.drawRect(all, wash([0, 0], [w, 0], ['#3E6B5C00', '#3E6B5C00', '#3E6B5C40'], [0, 0.9, 1]));
  }, { density: SMOOTH, rank: 0 });

/**
 * Pad paper, in two layers for the same reason. The sheet itself: a little cloud
 * in it, and a little shade where it bends from the binding.
 */
export const paperSheet = (w: number, h: number) =>
  sheetOf(`fridge-pad/2/paper-${w}-${h}`, w, h, (canvas) => {
    const all = Skia.XYWHRect(0, 0, w, h);
    const flat = Skia.Paint();
    flat.setColor(Skia.Color(colour.paper));
    canvas.drawRect(all, flat);
    canvas.drawRect(all, noise(SMOOTH, '#8A7048', 0.03, 0.022, 2, 3, 0.1, 0.44, { w: 256, h: 256 }));
    canvas.drawRect(all, wash([0, 0], [0, h], ['#5A48282B', '#5A482800', '#5A482800', '#5A482812'], [0, 0.05, 0.8, 1]));
    canvas.drawRect(all, wash([0, 0], [w, 0], ['#5A482800', '#5A482800', '#5A482814'], [0, 0.82, 1]));
  }, { density: SMOOTH, opaque: true, rank: 0, stand: { colour: colour.paper } });

/** And its pulp, with a few fibres: one square, laid edge to edge over it. */
export const PULP = 256;
export const pulpSheet = () =>
  sheetOf('fridge-pad/pulp', PULP, PULP, (canvas) => {
    const all = Skia.XYWHRect(0, 0, PULP, PULP);
    canvas.drawRect(all, noise(PAPER, '#7A6440', 0.8, 0.66, 3, 7, 0.36, 0.42));
    canvas.drawRect(all, noise(PAPER, '#FFFFFF', 0.8, 0.66, 3, 12, 1, 0.52));
  }, { density: PAPER });
