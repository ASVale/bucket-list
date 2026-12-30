import { LEVELS, levelFor } from '../levels';
import {
  finishPoints,
  FULL_TICKS_A_DAY,
  POINTS,
  SCORING_PICKS_A_DAY,
  SMALLEST_LIST,
  tickPoints,
} from '../points';

describe('points', () => {
  it('pays the first ticks of a day in full and the rest at a lower rate, never nothing', () => {
    expect(tickPoints(1)).toBe(POINTS.tick);
    expect(tickPoints(FULL_TICKS_A_DAY)).toBe(POINTS.tick);
    expect(tickPoints(FULL_TICKS_A_DAY + 1)).toBe(POINTS.tickInBulk);
    expect(tickPoints(500)).toBeGreaterThan(0);
  });

  it('pays for finishing by size, within limits', () => {
    expect(finishPoints(SMALLEST_LIST - 1)).toBe(0);
    expect(finishPoints(10)).toBe(45);
    expect(finishPoints(92)).toBe(209);
    expect(finishPoints(5000)).toBe(300);
  });

  it('caps repeatable things at a few a day', () => {
    expect(SCORING_PICKS_A_DAY).toBe(3);
  });
});

describe('levels', () => {
  it('has thirty, each with its own name and line, and rising points', () => {
    expect(LEVELS).toHaveLength(30);
    expect(new Set(LEVELS.map(({ name }) => name)).size).toBe(30);
    LEVELS.forEach((level, i) => {
      expect(level.level).toBe(i + 1);
      expect(level.line).toMatch(/[.?!]$/);
      if (i > 0) expect(level.points).toBeGreaterThan(LEVELS[i - 1].points);
    });
  });

  it('starts at level 1 with nothing', () => {
    expect(levelFor(0)).toMatchObject({ level: 1, into: 0, span: 25, fraction: 0 });
    expect(levelFor(-5).level).toBe(1);
    expect(levelFor(NaN).level).toBe(1);
  });

  it('changes exactly on every threshold', () => {
    for (const { level, points } of LEVELS) {
      expect(levelFor(points).level).toBe(level);
      if (points > 0) expect(levelFor(points - 1).level).toBe(level - 1);
    }
  });

  it('reports progress to the next', () => {
    const level = levelFor(150);
    expect(level).toMatchObject({ level: 3, into: 50, span: 125, fraction: 0.4 });
    expect(level.next?.level).toBe(4);
  });

  it('stops at the top', () => {
    expect(levelFor(1e9)).toMatchObject({ level: 30, next: null, span: 0, fraction: 1 });
  });
});
