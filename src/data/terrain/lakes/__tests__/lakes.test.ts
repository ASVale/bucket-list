// Copied here by scripts/terrain/build.mjs from scripts/terrain/lakes.test.txt.
import { collection } from '@/data/sample/fells';

import { BAND_M, COLUMN_M, decodeOutlines, decodeView, HEIGHT_STEP_M, OUTLINE_SAMPLES } from '..';
import eastOutlines from '../east-outlines.json';
import east from '../east.json';
import northOutlines from '../north-outlines.json';
import north from '../north.json';
import southOutlines from '../south-outlines.json';
import south from '../south.json';
import westOutlines from '../west-outlines.json';
import west from '../west.json';

const ids = collection.items.map((item) => item.id);
const files = [
  ['north', north, northOutlines],
  ['east', east, eastOutlines],
  ['south', south, southOutlines],
  ['west', west, westOutlines],
] as const;

describe.each(files)('looking %s', (direction, file, outlineFile) => {
  const view = decodeView(file);

  it('is the size it says', () => {
    expect(view.direction).toBe(direction);
    expect([COLUMN_M, BAND_M, HEIGHT_STEP_M]).toEqual([100, 1500, 4]);
    expect(view.ridges).toHaveLength(view.bands);
    expect(view.ridges.filter((ridge) => ridge.length !== view.columns)).toEqual([]);
  });

  it('places every fell, on ground at least as high as its summit', () => {
    expect(Object.keys(view.fells).sort()).toEqual([...ids].sort());
    const bad = ids.filter((id) => {
      const { band, column, heightM } = view.fells[id];
      const ground = view.ridges[band]?.[column];
      return !(heightM > 250 && heightM < 1000 && ground >= Math.round(heightM / HEIGHT_STEP_M) - 1);
    });
    expect(bad).toEqual([]);
  });

  it('has an outline for every fell, with its summit in the middle', () => {
    const outlines = decodeOutlines(outlineFile);
    expect(Object.keys(outlines).sort()).toEqual([...ids].sort());
    const bad = ids.filter((id) => {
      const outline = outlines[id];
      const summit = Math.round(view.fells[id].heightM / HEIGHT_STEP_M);
      return outline.length !== OUTLINE_SAMPLES || outline[(OUTLINE_SAMPLES - 1) / 2] < summit - 1;
    });
    expect(bad).toEqual([]);
  });

  it('is highest at Scafell Pike, about 978 m', () => {
    const highest = Math.max(...view.ridges.flatMap((ridge) => Array.from(ridge))) * HEIGHT_STEP_M;
    expect(Math.abs(highest - 978)).toBeLessThanOrEqual(15);
    expect(Math.abs(view.fells['scafell-pike'].heightM - 978)).toBeLessThanOrEqual(15);
  });
});

it('puts nearer fells in nearer bands', () => {
  const lookingNorth = decodeView(north).fells;
  expect(lookingNorth['old-man-of-coniston'].band).toBeLessThan(lookingNorth.skiddaw.band);
  const lookingEast = decodeView(east).fells;
  expect(lookingEast['great-gable'].band).toBeLessThan(lookingEast.helvellyn.band);
});
