# Films from Letterboxd

Pure TypeScript. Nothing here touches the network, the store or the screen. What is built, what is off and what needs Letterboxd's approval: `docs/letterboxd.md`.

`readExport` → `Leaf[]` → `filmsOf` → `mergeFilms` and `parseFeed` → `filmsFrom` → `mergeFilms`

| To do this | Go here |
|---|---|
| Read another file out of the export | `PARTS` in `export.ts` |
| Change what counts as the same film | `titleKey` and `filmKey` in `film.ts` |
| Change what a newer file may alter | `merge.ts` |
| Put a real feed's oddity in a test | Make one up in `__fixtures__/makeExport.ts`. Never copy a real member's |

## The export, and how sure we are

Checked 29 December 2026. **Not confirmed first-hand**: Letterboxd's help pages refuse automated reading, and no real export was tried. The names below agree across independent write-ups ([synopsia issue 3](https://github.com/malenitaa/synopsia/issues/3), [mycultbox guide](https://mycultbox.com/guides/letterboxd-export-import)).

| File | Columns |
|---|---|
| `watched.csv`, `watchlist.csv` | Date, Name, Year, Letterboxd URI |
| `ratings.csv` | the same, and Rating (0.5 to 5) |
| `diary.csv` | the same, and Rating, Rewatch (Yes or empty), Tags, Watched Date |
| `reviews.csv` | as the diary, and Review |

Columns are found by name, so more of them, or another order, does no harm. Any of the five may be missing. `deleted/`, `orphaned/`, `likes/`, `lists/`, the profile and comments are not read.

- `Date` in `watched.csv` is the day it was marked, not watched. It is never shown as a date watched.
- The address in the diary and reviews is the member's own page, so only the one in the other files is kept.

## The feed, as seen

One real feed (`https://letterboxd.com/<name>/rss/`) was read on 29 December 2026; its shape is in `feed.ts` and nothing of it was kept.

- Seen: RSS 2.0 without a DOCTYPE; `letterboxd:watchedDate`, `rewatch`, `filmTitle`, `filmYear`, `memberRating`, `memberLike`; `letterboxd-watch-…` and `letterboxd-list-…` ids; 404 for an unknown name; **no `Access-Control-Allow-Origin`, so a browser may not read it**.
- Not seen: a review in it (`letterboxd-review-…`), a film without a rating, a private profile, being turned away for asking too often, more than ten films (others say about fifty), and exactly which usernames are allowed.

## Same film

Title without case, accents, punctuation or a leading article, and the year. A film on the list without a year matches by title only when one film alone fits. Two different films with the same title and year count as one.

A newer file ticks, adds and corrects. It never un-ticks, never adds twice, and never replaces a note, rating or later date written here. `whole: false` (the feed) means "some of the diary", so counts are not taken from it.
