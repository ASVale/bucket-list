import { collection } from '@/data/sample/swims';

import { REGIONS, regionOf } from '../regions';

const at = (id: string) => regionOf(collection.items.find((item) => item.id === id)!);

test('files each water under a part of the world', () => {
  expect(at('english-channel')).toBe('north-europe');
  expect(at('north-sea')).toBe('north-europe');
  expect(at('adriatic-sea')).toBe('med');
  expect(at('arabian-sea')).toBe('indian');
  expect(at('arctic-ocean')).toBe('arctic');
  expect(at('southern-ocean')).toBe('southern');
  expect(at('loch-ness')).toBe('lakes-europe');
  expect(at('dead-sea')).toBe('lakes-asia');
  expect(at('windermere')).toBe('own');
});

test('leaves nothing unfiled', () => {
  const known = new Set(REGIONS.map((region) => region.id));
  const filed = new Map<string, string[]>();
  for (const item of collection.items) {
    const region = regionOf(item);
    expect(known.has(region)).toBe(true);
    filed.set(region, [...(filed.get(region) ?? []), item.title]);
  }
  if (process.env.SHOW_REGIONS) for (const [region, titles] of filed) console.log(`${region} (${titles.length}): ${titles.join('; ')}`);
  for (const region of REGIONS) expect(filed.get(region.id)?.length ?? 0).toBeGreaterThan(0);
});
