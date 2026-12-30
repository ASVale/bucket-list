import { positionOf } from '../places';

it('takes a place on earth, its edges included', () => {
  expect(positionOf({ lat: 51.5, lng: -0.1 })).toEqual({ lat: 51.5, lng: -0.1 });
  expect(positionOf({ lat: -90, lng: 180 })).toEqual({ lat: -90, lng: 180 });
  expect(positionOf({ lat: 0, lng: 0 })).toEqual({ lat: 0, lng: 0 });
});

it.each([
  [90.1, 0], [-91, 0], [0, 180.5], [0, -181], [NaN, 0], [0, Infinity], ['51', 0], [undefined, 0], [51, undefined], [null, null],
])('refuses %p, %p', (lat, lng) => expect(positionOf({ lat, lng })).toBeNull());
