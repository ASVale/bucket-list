import { layoutFoyer, slotFor } from '../layout';

// Portrait phones, with the insets iOS reports for each.
const PHONES: [string, number, number, number, number][] = [
  ['smallest supported', 320, 568, 20, 0],
  ['iPhone SE', 375, 667, 20, 0],
  ['iPhone 13 mini', 375, 812, 50, 34],
  ['iPhone 16', 393, 852, 59, 34],
  ['iPhone 16 Pro Max', 440, 956, 62, 34],
  ['web, no insets', 430, 932, 0, 0],
];

describe.each(PHONES)('foyer on %s', (_, width, height, top, bottom) => {
  const layout = layoutFoyer(width, height, { top, bottom, left: 0, right: 0 });
  const { ticket, strip, pile, dock, marquee, tonight, labelH, hemY } = layout;

  it('stacks its sections without overlap', () => {
    const edges = [
      top,
      marquee.y,
      marquee.y + marquee.h,
      tonight.labelY,
      tonight.labelY + labelH,
      tonight.slotY,
      ticket.y,
      ticket.y + ticket.h,
      strip.labelY,
      strip.labelY + labelH,
      strip.y,
      strip.y + strip.h,
      hemY,
      pile.labelY,
      pile.y,
      pile.y + pile.h,
      dock.y,
      dock.y + dock.h,
      height - bottom,
    ];
    edges.slice(1).forEach((edge, index) => expect(edge).toBeGreaterThanOrEqual(edges[index]));
  });

  it('shows six to eight stubs, all inside the pile area', () => {
    expect(pile.capacity).toBeGreaterThanOrEqual(6);
    expect(pile.capacity).toBeLessThanOrEqual(8);
    for (let ordinal = 0; ordinal < pile.capacity; ordinal++) {
      for (const jitter of [0, 0x3fffffff, 123456789, 987654321]) {
        const slot = slotFor(ordinal, jitter, layout);
        const half = (ticket.stubW * pile.scale) / 2;
        expect(slot.y - half).toBeGreaterThanOrEqual(pile.y - 1);
        expect(slot.y + half).toBeLessThanOrEqual(dock.y + 6);
      }
    }
  });

  it('gives larger words their room and still has a pile', () => {
    const larger = layoutFoyer(width, height, { top, bottom, left: 0, right: 0 }, undefined, 1.35);
    expect(larger.dock.buttonH).toBeGreaterThan(dock.buttonH);
    expect(larger.labelH).toBeGreaterThan(labelH);
    expect(larger.pile.y + larger.pile.h).toBeLessThanOrEqual(larger.dock.y);
    expect(larger.pile.capacity).toBeGreaterThanOrEqual(2);
    // Shrunk to lie in the pile, a stub is still printed as much larger as the rest.
    expect(larger.pile.scale).toBeGreaterThan(0.6);
    expect(larger.pile.words * larger.pile.scale).toBeCloseTo(1.35 * pile.scale);
    expect(larger.ticket.stubW).toBeGreaterThanOrEqual(44);
  });

  it('keeps the stub a comfortable touch target', () => {
    expect(ticket.stubW).toBeGreaterThanOrEqual(44);
  });
});
