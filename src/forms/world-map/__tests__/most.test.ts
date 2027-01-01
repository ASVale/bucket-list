import { mostOf } from '../most';

const cluster = Array.from({ length: 20 }, (_, n) => ({ x: 100 + (n % 5) * 2, y: 100 + Math.floor(n / 5) * 2 }));

test('a few a long way off are left out of where the map opens', () => {
  expect(mostOf([...cluster, { x: 900, y: 400 }, { x: 10, y: 700 }])).toEqual({ x0: 100, y0: 100, x1: 108, y1: 106 });
});

test('things spread evenly, or only a handful, are all shown', () => {
  expect(mostOf(cluster)).toBeNull();
  expect(mostOf([...cluster.slice(0, 5), { x: 900, y: 400 }])).toBeNull();
});

test('a whole world of them asks for more before it is narrowed', () => {
  const some = [...cluster, { x: 112, y: 112 }];
  expect(mostOf([...some, { x: 125, y: 100 }], 4)).toBeNull();
  expect(mostOf([...some, { x: 900, y: 100 }], 4)).not.toBeNull();
});
