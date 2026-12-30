# Ready-made community lists

These scripts build the lists in `src/data/community` from Wikidata, whose data is CC0: free to use without credit. We credit it anyway, in each file's `source`. Wikipedia is only used to check the result. Nothing is copied from it.

The rule is that a wrong or half-complete list is worse than no list. A list that fails a check is not written.

One stated exception to "facts from Wikidata only": which of Wainwright's seven books each fell is in comes from the "Wainwrights by book" section of Wikipedia's "List of Wainwrights" (read 30 December 2026), because Wikidata does not record it. It is kept in `src/data/sample/fells.ts`, not in the community list.

## Running it

Needs Node 22.18 or later and no packages. Run from the project folder.

```
node scripts/seed/run.mjs                    rebuild every list and the index
node scripts/seed/run.mjs munros             rebuild one list and the index
node scripts/seed/run.mjs --check            build and validate, write nothing
node scripts/seed/run.mjs --check --verify   also compare every name with Wikipedia
node scripts/seed/run.mjs --check --show     print every item with its Wikidata id
node scripts/seed/run.mjs --fresh            ignore answers cached in the last 7 days
```

`--verify` only adds notes. It never fails a list, so read what it prints. The flags combine. A run exits with 1 if any list failed, and leaves that list's old file alone.

Requests go one at a time, with a wait and a retry when the server says it is busy. Answers are kept in `scripts/seed/.cache/`, which git ignores.

## Refreshing

1. Run `--check --verify --fresh`. It can take several minutes.
2. If a count is wrong, find out why. A new winner or a new site means changing `expected` in `scripts/seed/lists` and the number in `src/data/community/__tests__/community.test.ts`. Both are typed by hand on purpose.
3. Run it without `--check`, and read the diff. Each item is on its own line.
4. Run `node src/ui/settings/about/generate.mjs`, which updates the credits page.
5. Run `npx jest src/data/community src/ui/settings`.

Lists that change:

| When | Lists |
| --- | --- |
| Every year | Best Picture (March), Pulitzer and Palme d'Or (May), Hugo (August), Booker (November) |
| Every July | World Heritage Sites |
| Every season | `f1-circuits-2026`: make a new list for a new season, so nobody's ticks change |
| Now and then | Pixar, Ghibli and Bond films, US national parks, Tube stations, marathon majors, Olympic cities |

## Files

- `lib.mjs`: polite cached requests, and `Thing`, which gathers all the rows about one item.
- `lists/*.mjs`: one definition per list.
- `run.mjs`: builds, checks and writes.
- `item-ids.json`: the item id given to each Wikidata id, for ever. People's ticks are stored against item ids, so **never edit or delete it**. Renaming an item does not change its id. An item that leaves a list is reported.

## Adding a list

1. Find a count you trust, from the body that owns the list where possible.
2. Try the query at https://query.wikidata.org.
3. Add a definition to a file in `lists/`. The ones there are the best examples.
4. Run `run.mjs <id> --check --verify --show` and read every item.
5. Add the count to the test, then run it without `--check`.

| Field | Meaning |
| --- | --- |
| `query` | SPARQL. The item is `?i`. `$LABELS` adds the label service. |
| `expected` | The exact number of items. |
| `item(g)` | Turns a `Thing` into `{ title, subtitle, group, facts, lat, lng }`. |
| `key(row)` | What makes two rows the same item, if not the Wikidata id. |
| `merge`, `pick`, `pickBy` | For several Wikidata items that are one thing, and which of them to use. |
| `keep(item)` | Drops items by rule. |
| `exclude` | Drops items by id, each with the reason. |
| `titles`, `corrections`, `amend` | Fix one title by id, a misspelt label wherever it appears, or any field of one item. |
| `placeAt` | Uses another item's coordinates, for a site with none of its own. |
| `coords: 'required'` | Fails the list if any item has no coordinates. |
| `order` | `'title'`, a list of groups, or a comparison. |
| `check` | The Wikipedia page, the sentence that states the count, and any extra checks. |

A fix that no longer matches anything is reported, so old ones can be removed.

## How a list is checked

1. The count must equal `expected`.
2. Every item needs a name, no two may look the same, and place lists need coordinates.
3. With `--verify`, every title must be on the Wikipedia page or linked from it, and usually every author or director too. Where the page states a count, it must agree. World Heritage lists also compare UNESCO's site numbers.
4. The Jest test checks the written files: ids, titles, coordinates, facts, sources, counts, and that the index loads no list until asked.

What `--verify` cannot show: that a runtime or coordinate is right. When Wikidata holds values that disagree, the fact is left out and a note is printed.

### Counts for yearly prizes

The pages do not state a total, so these are worked out from the years. Add one a year, or two for a shared prize.

| List | Sum, to the end of 2026 |
| --- | --- |
| Best Picture | 98 ceremonies |
| Palme d'Or | 72 years from 1955, less 1968 and 2020, plus 9 shared: 79 |
| Booker | 58 years from 1969, plus 3 shared (1974, 1992, 2019): 61 |
| Pulitzer | 109 years from 1918, less 10 with no award, plus 1 shared (2023): 100 |
| Hugo | 74 years from 1953, less 1954 and 1957, plus 3 shared (1966, 1993, 2010): 75 |

### Notes that are expected

- Titles we shortened or reworded, such as "Condominio theatres of Central Italy", are not on the page in those words.
- Spain: Wikipedia gives Paseo del Prado the number 1500. Wikidata has 1618.
- France: the page gives no number for the Nord-Pas de Calais Mining Basin.
- Pulitzer: the page has fuller names for Josephine Johnson and H. L. Davis.
- Films with several cuts have no agreed runtime.
- Two Munros, Meall nan Ceapraichean and Meall nan Eun, have no agreed height, so theirs is left out.
- Two Wainwrights, Eagle Crag and Wansfell, have no height on record. The app fills them from Ordnance Survey's map; see `scripts/terrain/README.md`, which also lists where Wikidata's heights and positions for the fells are wrong.
- Wikidata marks 1 of the 214 Wainwrights, so `lists/outdoors.mjs` names them all by id. Which book each is in is not recorded, and prominence is for under half.

## Wikidata problems, and what we do

| Problem | What we do |
| --- | --- |
| **Ranks.** `wdt:` hides values that are not "best rank", so one preferred value hides the others. `p:`/`ps:` shows deprecated ones too. | Use `wdt:` for simple facts. Use `p:`/`ps:` for awards and memberships. The UN query leaves out deprecated rows. The award queries do not (it made them time out), so their count and names are the check. |
| **Missing labels.** Many names are now only under `mul` (all languages), and show as "Q123". | The label service asks for `en-gb,en,mul`. The test rejects any title that is a bare id. |
| **Duplicates.** One item has a row for every combination of values. Some things have two items. | `Thing` groups the rows. `merge` or `exclude` handles the rest. |
| **Several "instance of" values.** Hatch End was classed as a Tube station, and Wimbledon was not. | Compare names, not just the count: two mistakes can cancel out. Fix with `exclude` or a `UNION`. |
| **Too narrow a class.** Aries and Cancer are classed only as zodiac constellations. | Add them by id in the query. |
| **Former members.** Old constellations, cancelled races. | Ask for something only current ones have, or `keep`. |
| **Date precision.** A film has many release dates, and some are only a year. | Use the earliest year. Use the award's own year where the list is of awards. |
| **Units.** Runtimes and heights come in mixed units. | Ask for the normalised value (`psn:`), in seconds and metres. |
| **Awards recorded only on the person.** The Pulitzer for "Night Watch" did not name the book. | Add the book by id in the query. |
| **Half-recorded awards.** Some prizes have only a few winners. | Drop the list. |
| **Sites in several countries.** Their coordinates may be abroad or missing. | `placeAt` uses a part of the site in this country. |
| **Slow queries.** `P131*` and large `VALUES` with ranks time out. | Use simple patterns, one `UNION` per award, and filter in JavaScript. |

The query saved in each file leaves out the label service, and shows what was asked. Fixes made afterwards are in the definition.

## Lists we tried and dropped

| List | Why |
| --- | --- |
| Mercury Prize albums | About 3 winners recorded. |
| Women's Prize for Fiction | 8 records, mostly wrong. |
| UK cities | 92 candidates for 76 cities, with no clean way to tell them apart. |
| Ceremonial counties of England | 52 results, mixed with historic counties. |
| Disney animated features | 67 against 65, not explained. |
| Beatles albums | Editions and compilations mixed in. |
| Gilbert and Sullivan operas | The query found nothing. |
| UK and EU protected cheeses | The query timed out. |
| New Seven Wonders | Membership is not recorded reliably. |
| IBA cocktails | 106 against 102. Several retired drinks are still marked as current, and about ten current ones are missing. |
