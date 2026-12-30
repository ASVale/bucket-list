import { allDresses, dressFor } from '../dress';
import { mix } from '../dress/tailored';

const CUT = ['end-credits', 'the-hob', 'scarf-rail', 'bedside-books', 'tape-shelf', 'parcel-pile', 'contour-map', 'fell-skyline', 'table-map', 'water-map', 'world-map'];
const hex = /^#[0-9A-F]{6}$/i;
const light = (colour: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));
  return (r * 0.299 + g * 0.587 + b * 0.114) / 255;
};

describe('the dresses cut from the new forms', () => {
  it('stirs one colour into another', () => {
    expect(mix('#000000', '#FFFFFF', 0)).toBe('#000000');
    expect(mix('#000000', '#FFFFFF', 1)).toBe('#FFFFFF');
    expect(mix('#102030', '#302010', 0.5)).toBe('#202020');
  });

  it.each(CUT)('gives %s a dress of its own', (formId) => {
    const dress = dressFor(formId);
    expect(dress.id).not.toBe('stationery');
    expect(allDresses).toContain(dress);
    // Every colour the sheet is drawn in is a whole colour.
    for (const colour of [dress.backdrop, dress.sheet.sea, dress.sheet.land, dress.sheet.coast, dress.sheet.done, dress.sheet.next, dress.chrome.card, dress.chrome.ink]) {
      expect(colour).toMatch(hex);
    }
    // What is written on the water can be read against it, and a card's words against the card.
    const onSea = dress.sheet.seaInk ?? dress.sheet.coast;
    expect(Math.abs(light(onSea) - light(dress.sheet.sea))).toBeGreaterThan(0.18);
    expect(Math.abs(light(dress.chrome.ink) - light(dress.chrome.card))).toBeGreaterThan(0.45);
    const words = dress.words({ noun: 'place', done: 'visited', todo: 'to visit' } as never, 'pins');
    expect(words.pick.length).toBeGreaterThan(3);
    expect(words.progress(3, 9)).toBe('3 of 9 visited');
  });

  it('still falls back to the stationery one for a form with none', () => {
    expect(dressFor('fridge-pad').id).toBe('stationery');
    expect(dressFor(null).id).toBe('stationery');
  });
});
