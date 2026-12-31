# Measuring how fast the app is

A kit for timing the app the same way every time, so that "faster" is a number. It measures a **production web export** in the Chrome installed on this machine. It does not measure a phone: there has been no native build yet. `docs/performance.md` says what the last full run found and which results should carry over.

Nothing here sends anything anywhere, and nothing about a person is recorded: the app only sets the browser's own timing marks (`src/forms/shared/moments.ts`), which stay in the page.

## Running it

```bash
node scripts/perf/export.mjs after          # a production export in dist/perf/after (git-ignored), about a minute
node scripts/perf/measure.mjs after         # everything, at both speeds: about two hours
node scripts/perf/report.mjs scripts/perf/results/<date>-before.json scripts/perf/results/<date>-after.json
```

- The label (`after`) is any name. Results go to `scripts/perf/results/<date>-<label>.json`, with a table beside it (`.md`).
- `measure.mjs` serves the export itself on port 8477 (`--port` to change it). It never touches the dev server on 8081, and needs nothing else running.
- **Never wrap it in the shell's `timeout`.** That kills Chrome mid-run and looks like a page crash. The script has its own limits on every wait.
- To go faster, run the two speeds side by side, each on its own port. They share the results file safely:

  ```bash
  node scripts/perf/measure.mjs after --throttle 4 --port 8477
  node scripts/perf/measure.mjs after --throttle 1 --port 8478
  ```

- To measure one part again: `--only bundle,startup,open,scroll,act,heap`, with `--lists films,gifts` or `--forms tape-shelf,plain` to narrow it further. What was measured before under the same label is kept. `--resume` skips whatever the file already has (after a run was interrupted); `--fresh` empties the file once, as the run starts (so give it to one of two side-by-side runs, not both). `--runs 3` for a quicker, rougher look (the default is 5, and the figure kept is the median).
- In Git Bash, routes passed on a command line need `MSYS_NO_PATHCONV=1`. This kit takes ids, not routes, so it does not.
- A screenshot of each list as first opened is saved in `dist/perf/shots/<label>/`: look at them, because a form that failed to draw is very fast.
- To compare two builds fairly, measure them **at the same time** (four runs, four ports): whatever else the machine is doing then slows both alike. Figures taken an hour apart on a busy machine differ by more than most changes are worth.

To see where the time goes, not only how much there is:

```bash
node scripts/perf/export.mjs maps --source-maps
MSYS_NO_PATHCONV=1 node scripts/perf/profile.mjs maps /list/gifts                 # loading a page
MSYS_NO_PATHCONV=1 node scripts/perf/profile.mjs maps /list/films --press "^Roll the credits on .*: watched$" --need ticked,sheet-in
```

It prints the processor time by file or package and by function (`--top 30` for more, `--throttle 4` to slow it).

And for the artwork a form has painted, which is most of the wait for the forms that have any:

```bash
node scripts/perf/sheets.mjs after --throttle 4          # every list: each sheet, its size and what it cost
node scripts/perf/sheets.mjs before --lists gifts,tv      # an export made with --baseline paints without the graphics card, as a phone does
```

## Before and after from the same code

`node scripts/perf/export.mjs before --baseline` builds the app with the speed-ups of 30 December 2026 switched off (`src/forms/shared/baseline.ts` lists them), so a "before" can always be made from today's code and measured beside today's "after". That is how the figures in `docs/performance.md` were taken. New speed work that wants the same treatment can guard itself with the same switch.

One later change at a time can be left out by name, the same way: `node scripts/perf/export.mjs noparts --without parts` (the names are in the code beside what they guard, `without('img')`, `without('parts')`, `without('warm')`). Export one build with and one without and measure the two side by side.

## A first visit is colder than a second run

The first time a graphics card is asked for a kind of drawing it builds a small program for it, and Chrome keeps those for as long as the browser is open. `measure.mjs` opens one browser for all its runs, so only the first run of the first list pays for them: its "first open" figures are nearer a second visit than a first. For what somebody's first ever visit costs:

```bash
node scripts/perf/sheets.mjs after --cold --throttle 4 --dwell 3000   # a new browser for every list; three seconds on the home screen first
node scripts/perf/sheets.mjs after --cold --programs --json out.json  # and the text of every program the card was asked to build
```

It prints, for each list, the longest the page was held up, how many programs were built and how long the page stood waiting for them, and which sheets held it for over 100 ms in one go.

## Do two builds look the same?

```bash
node scripts/perf/look.mjs before after --scrolled     # every list in both, at 300%, counted pixel by pixel
```

Pictures and a picture of what differs go to `dist/perf/shots/`. A change for speed should say "the same" here.

## What is measured

Everything is at 393 × 852 points and three pixels to a point (an iPhone 15), **x4** with the processor slowed four times (Chrome's `Emulation.setCPUThrottlingRate`, roughly a mid-range phone) and **x1** as this machine is. The browser has already been let in as a guest, so `/` is the home screen with the fourteen sample lists.

| Part | What happens | Figures |
|---|---|---|
| `bundle` | The export folder is weighed. | Scripts, fonts and the drawing engine (wasm): files, bytes on disk, bytes as a host would send them (gzip). |
| `startup` | `/` is loaded in a new browser profile (**cold**: nothing fetched before), then twice more; the third is **warm** (the browser only keeps compiled code from the second visit). Also cold on Chrome's "fast 4G" at x4. | First paint (the opening card in `public/index.html`); **home screen content** (the lists are in the page and the card has gone); **first moment a tap is answered** (no task over 50 ms running or about to); bytes sent before that, by kind; longest task; blocked time. |
| `open` | From the settled home screen, a list's object is pressed. **First**: new profile. **Restarted**: after three seconds on the list, the page is loaded again, so the code is in the browser's cache and whatever the app keeps on the device is there, but nothing is in memory: the nearest a browser gets to opening the app again on a phone. **Second**: back to home and in again. | **On screen**: the form's code and fonts are in, it has been drawn, and everything it asked to have painted (`sheets.ts`) is painted. **Can be used**: the first moment after that with no long task running. Tap answered, longest task, blocked time, bytes sent for it. |
| `scroll` | `/dev/<formId>?fixture=long` (200 items) is opened and its largest scroller is scrolled 6,000 points and back at 2,000 points a second, with wheel events. | Frame times: median, 95th percentile, worst, frames over 16.7 ms (counted from 18, since a steady frame reads 16.6 to 16.8) and over 33 ms. How long the 200 items took to open, and how many elements are on the page. |
| `act` | On `/list/<id>`, three seconds after it has settled: the other tab is pressed, and back; the list is turned over, back, and over again; something is pulled out (the forms that use `PullOut`); something is ticked. | For each press: **answered** (the first frame after the press was dealt with; Chrome reports nothing under 16 ms, so 16 means "16 or less"), longest task, blocked time. For a tick: when it was written down, when the rating sheet could be used, and the sheet's cost beyond the 550 ms the host waits on purpose. |
| `heap` | Every list is opened once from home, then memory is collected. | JavaScript heap, elements on the page, the drawing engine's memory. |

Blocked time is "total blocking time": for every task over 50 ms, the part over 50, added up.

**On screen and first screen.** "On screen" (`shown` in the json) ends at the last moment anything was being painted before the page went quiet. A form that paints something ahead while the list lies still (the front of a thing that can be pulled out, two and a half seconds after it comes to rest) has that counted too, though nobody is waiting for it. `firstScreen` is the first moment after the form is in at which nothing is waiting to be painted: what was asked for with the first screen. The two are the same for a form that paints everything at once. Results from before the morning of 30 December 2026 have only `shown`.

## The opens of 30 December want taking again on a quiet machine

The morning figures of 30 December 2026 (`results/2026-12-30-morning-now.json` and `-morning-before.json`) were taken while a game held the processor at 100% and a quarter of the graphics card. The factor between the two files is sound, because they ran side by side; the times themselves are too high, and "restarted" most of all, because artwork is saved by the browser's helper threads and they were starved (the recipes list had 4 of its 46 pictures saved after three seconds, and reopened in 3 to 6 s where at nine that morning it had reopened in under one). That evening the cause was found (a PNG is made on the page's own thread, which a list that always moves seldom leaves idle) and saved artwork became lossless WebP (mostly lossy since 31 December): see `docs/performance.md`. Still to be taken on a quiet machine: these opens, and the **first-visit time after the saved-artwork change** (under load, 4x slow-down, processor saturated by other programs, 30 Dec 2026 evening, it showed no clear change but was not proven). With nothing else running:

```bash
node scripts/perf/export.mjs quiet-before --baseline && node scripts/perf/export.mjs quiet-now
# at the same time, in two terminals:
node scripts/perf/measure.mjs quiet-before --only startup,open --throttle 4 --port 8477 --fresh
node scripts/perf/measure.mjs quiet-now    --only startup,open --throttle 4 --port 8478 --fresh
node scripts/perf/report.mjs scripts/perf/results/<date>-quiet-before.json scripts/perf/results/<date>-quiet-now.json
```

About fifty minutes. Add `--throttle 1` runs on ports 8487 and 8488 for full speed. Look at Task Manager first: anything over a few per cent of the processor will show in the figures.

## What it cannot tell you

- **Not a phone.** A slowed desktop processor is a stand-in, and a browser draws differently from iOS. Module loading, font loading and Skia on a phone are other code entirely.
- **Not the network.** The export is served from this machine, so only the "fast 4G" start-up says anything about bytes costing time.
- **Scrolling is by wheel**, not by finger. It shows what the page's own thread can keep up with; a browser scrolls on another thread, so real scrolling can look smoother than these figures and a phone can look worse.
- **Other work on the machine shows up in the numbers.** Check the spread (`min` and `max` in the json) before believing a small difference. It shows most in "restarted": how much artwork was saved in the three seconds before the app is closed depends on the browser's helper threads getting a turn.
- A form whose wording has changed cannot be pressed: the measure is listed under "Could not be measured" with the pattern that found nothing. The words are in `lib/lists.mjs`.

## Files

- `export.mjs`: the export. `EXPO_PUBLIC_PERF_PAGES=1` leaves the `/dev/<formId>` fixture pages in and switches on the timing marks and the per-sheet costs (`src/forms/shared/moments.ts`); nothing shipped should be built with it. `--baseline` sets `EXPO_PUBLIC_PERF_BASELINE=1` as well; `--source-maps` is for `profile.mjs`.
- `measure.mjs`: the run. `lib/page.mjs` is what goes into the page and how presses are watched; `lib/serve.mjs` the static host (gzip, hashed files kept for a year); `lib/lists.mjs` the lists, forms and control words; `lib/stats.mjs` the sums.
- `report.mjs`: tables from results files.
- `profile.mjs`: where the processor time went, for one page or one press.
- `sheets.mjs`: what each list had painted, sheet by sheet.
- `look.mjs`: whether two builds look the same.
- `results/`: what was found, by date and label.
