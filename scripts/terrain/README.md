# The shapes of the fells

`build.mjs` turns Ordnance Survey's free height map into the data in `src/data/terrain/lakes`, which the Lake District skyline is drawn from. No packages beyond the app's own (`fflate`). Run from the project folder.

```
node scripts/terrain/download.mjs    once: fetches the zip into scripts/terrain/.cache
node scripts/terrain/build.mjs       writes src/data/terrain/lakes
npx jest src/data
```

**Downloading needs the owner's permission.** Say the file name and size first.

## The source

| | |
| --- | --- |
| Product | OS Terrain 50, ASCII grid, Great Britain |
| File | `terr50_gagg_gb.zip` |
| Listing | https://api.os.uk/downloads/v1/products/Terrain50/downloads |
| Size | 161,706,566 bytes |
| Downloaded | 30 December 2026, with the owner's permission |
| Version | OS data dated 2026-05-29 (in the tile names) |
| Licence | Open Government Licence v3: the address in the download's licence file redirects to it |

## The credit line

`licence.txt` in the download reads, in full: "ORDNANCE SURVEY DATA LICENCE. Your use of this data is subject to terms at www.ordnancesurvey.co.uk/opendata/licence. © Crown copyright and database right 2026."

The app should show:

> Contains OS data © Crown copyright and database right 2026.

That is the statement in the file, with the opening words Ordnance Survey asks for in its own guidance. Change the year when the data is downloaded again.

The zip is never committed. It is data only: nothing in it is run.

## What is built

For someone looking north, east, south or west:

- `<direction>.json`: the box holding all 214 fells and 3 km round them, cut into bands 1.5 km deep (nearest first), each the highest ground in every 100 m column (left to right); and each fell's band, column and summit height.
- `<direction>-outlines.json`: 65 heights across 2.5 km centred on each summit, the highest ground within 1.2 km either side of it in depth.

Heights in the ridges and outlines are metres divided by 4, one byte each, in base64. `index.ts` (from `loader.txt`) and `__tests__` (from `lakes.test.txt`) are written by the build.

A summit is the highest local top within 300 m of the fell's Wikidata point that is not nearer to another fell's. `build.mjs` prints every fell whose height there is more than 15 m from Wikidata's: read them.

## Where the height map and Wikidata disagree (30 December 2026)

A 50 m cell averages the ground, so this map reads a little low: across 212 fells the middle difference is 2 m below, and nine in ten are between 9 m below and 1 m above. A sharp top reads lower still. That alone is no reason to doubt Wikidata. Wikidata's heights in the list are all left as they are.

| Fell | Wikidata | Map at the summit | What we believe |
| --- | --- | --- | --- |
| Pike of Stickle | 709 | 691 | Wikidata. A sharp top. |
| Selside Pike | 655 | 654 | Wikidata's height is right and its point is wrong (420 m off). Placed by hand. |
| Lingmoor Fell | 469 | 464 | The same: point 350 m off. Placed by hand. |
| Grange Fell | 419 | 414 | The same: point 1 km off. Placed by hand. |
| Stone Arthur | 503 | 503 | Right. The search had climbed the ridge behind (530). Placed by hand. |
| High Hartsop Dodd | 519 | 514 | Right. The search had climbed the ridge behind (537). Placed by hand. |
| Outerside | 596 | 566 | **Wikidata is wrong**: the summit is about 568 m. The map and the Wikipedia table (568) agree, and Wikidata's own point is on that summit. Left as it is in the list; worth correcting at Wikidata. |
| Rosthwaite Fell | 612 | 605 | Both right, about different tops. Wikidata has the highest, Rosthwaite Cam; Wainwright's summit is Bessyboot, 551 m, which the skyline does not mark. |
| Seathwaite Fell | 632 | 628 | The same: the highest top, not Wainwright's (601 m). |
| Whiteside | 719 | 713 | The same: the east top. Wainwright's is the west (707 m). |

Eagle Crag (521 m) and Wansfell (483 m) have no height in Wikidata. Theirs come from this map, in `src/data/sample/fells.ts`, and may be a few metres low.

The five placed by hand are in `PLACED` in `build.mjs`. Their positions in the community list are still Wikidata's.
