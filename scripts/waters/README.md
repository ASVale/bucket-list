# The waters of the world

`build.mjs` makes the named waters for the wild swims map from [Natural Earth](https://www.naturalearthdata.com), which is in the public domain: free to use without credit. The app credits it anyway.

As in `scripts/seed`, a wrong or half-complete list is worse than none. If a check fails, nothing is written.

## Running it

Needs Node 22 or later and the packages the app already has (`d3-geo`, `topojson-client`). It takes about 20 seconds.

```
node scripts/waters/build.mjs            build and write
node scripts/waters/build.mjs --check    build and check, write nothing
node scripts/waters/build.mjs --show     also print every water
node scripts/waters/build.mjs --fresh    download the source files again
npx jest src/maps/data/waters src/data/sample
```

The same source files always give the same output.

## Sources

Natural Earth 5.1.2, fetched 30 December 2026 from its official repository, `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/`. Kept in `.cache/`, which git ignores. A file of another size stops the build.

| File | Bytes | Holds |
| --- | --- | --- |
| `ne_10m_geography_marine_polys.geojson` | 1,692,635 | 306 sea shapes, 295 named |
| `ne_10m_lakes.geojson` | 5,043,554 | 1,355 lakes |
| `ne_10m_lakes_europe.geojson` | 1,008,063 | 767 smaller European lakes |

The 1:50 million sea file has 118 shapes and lacks the Kattegat, Skagerrak, Ligurian Sea, Alboran Sea, Sea of Azov and Sea of Marmara, so the 1:10 million one is used.

## Files

- `pick.mjs`: what is taken, left out and renamed, by hand, with the reasons.
- `shapes.mjs`: joining, thinning and packing.
- `water-ids.json`: the id given to each Natural Earth `ne_id`, for ever. Ticks are stored against ids, so **never edit or delete it**. Renaming a water does not change its id.

It writes `waters.json` (names, kinds, label points, bounds, areas), `seas.topo.json` and `lakes.topo.json` to `src/maps/data/waters`.

## What is in it

Every named sea shape, except those below. Every natural lake whose shape is 1,000 km² or more, except those below. Then a hand-picked list of smaller lakes and of reservoirs (`CHOSEN`), because people know them or may swim there.

Left out:

| What | Why |
| --- | --- |
| Rivers | A river there is a centre line with no area, so it cannot be filled in. The lines also change name along the way (Donau, Danube; Rhein, Rhine, Rhin), so one swim could not claim one river. Stretches of river are added by hand, as places. |
| The mouths of the Amazon, Columbia, Saint Lawrence and Yangtze | Sea shapes under a river's name. |
| Bab-el-Mandeb, Drake Passage, Kara Strait, La Pérouse Strait, Luzon Strait, Maputo Bay, Scotia Sea, St Helena Bay, Strait of Gibraltar, Yucatán Channel | Only slivers by the shore carry the name. The water itself is in the shapes next to them. |
| 11 sea shapes with no name | The largest are the inlets of south-east Alaska and the Danish straits south of the Kattegat. They stay blank on the map. |
| 14 salt pans, 13 in Australia and Lake Eyasi; Lake Poopó | Dry in most years, or dried up. |

Not in Natural Earth at all: the Celtic Sea (inside its North Atlantic Ocean), the Moray Firth and Thames Estuary (inside its North Sea), Cardigan Bay (inside its Irish Sea), Windermere, Ullswater, Bala, Llyn Padarn and Lake Bled.

## Mistakes found in the source

| Source | Is |
| --- | --- |
| "Lago di Como" in the world file (1159116693) | Lake Maggiore. Como is taken from the Europe file. |
| "Lago di Bracciano" in the world file (1159118119) | Lake Bolsena over again. Both are taken from the Europe file. |
| "Kaliningrad", a lagoon | The Curonian Lagoon |
| Two lakes with no name (1159116675, 1159118183) | Lake Ohrid and Lake Prespa, known by where they are |
| Lakes Saimaa, Päijänne and Pyhäjärvi | Whole chains of lakes drawn as one, so no area is given |

So the test looks for the well-known waters by place as well as by name.

## How the shapes are made

1. Rings are wound clockwise, as `d3-geo` needs. Backwards, a shape fills the world.
2. Long edges get points along them, and neighbours are given each other's corners, so a shared border is the same line on both sides.
3. The two halves of a shape cut at the antimeridian, or at a pole, are joined.
4. Small islands and scraps are dropped. The map draws the land on top.
5. Lines are thinned on the sphere (1 to 7 km for seas, from 90 m for lakes). If a ring then crosses itself or changes size by 5%, its lines are done again more finely.
6. The label goes to the point furthest from any shore.

Areas are of these shapes, to two figures. They are not surveys.
