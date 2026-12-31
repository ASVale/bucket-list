import { measure, slotRect } from '../metrics';

describe('bigger words', () => {
  it.each([[320, 640], [393, 852], [820, 1180], [1180, 820]])('have bigger stickers to be on at %i by %i', (width, height) => {
    const [usual, bigger] = [1, 1.35].map((grown) => measure(width, height, { top: 24, bottom: 20 }, [20, 24, 24, 24], grown));
    expect(bigger.columns).toBeLessThan(usual.columns);
    expect(bigger.slotW).toBeGreaterThanOrEqual(usual.slotW * 1.3);
    const full = bigger.rows * bigger.columns;
    const last = slotRect(bigger, full - 1, full);
    expect(last.x + last.w).toBeLessThanOrEqual(width - bigger.margin + 0.5);
    expect(last.y + last.h).toBeLessThanOrEqual(bigger.dots.y);
  });
});
