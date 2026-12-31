# The lap of honour: how to add a card

Wrapped's story in direction A. Each card is one object from a home or a
clubhouse (a departure board, a scarf, a pile of beer mats) that tells one
stat by doing its job. This folder is the foundation and the first six cards;
this page is everything needed to add another.

The picture to copy is the prototype, `docs/mockups/wrapped/a-lap-of-honour.html`
(one `<section class="screen">` per card). The words and numbers are never the
prototype's: they come from the stat.

## What is here

| File | What it is |
| --- | --- |
| `LapStory.tsx` | Takes a `Wrapped` and plays it: cover, the story's cards, the finale. |
| `cards/index.ts` | Which card tells which stat (`CARDS`). |
| `cards/<Kind>.tsx` | One card each. |
| `Card.tsx` | The frame every card is built in: `Card`, `Room`, `Part`, `Art`, `Words`, `Over`, `Caption`, and the stage. |
| `motion.tsx` | The arrival clock, the ways of arriving, the poke. |
| `tokens.ts` | Colours, type faces, and fitting words to a width. |
| `bits.tsx` | Drawing that more than one card uses: gradients, a shadow without a blur, a nail, a luggage label. |
| `GroupStory.tsx`, `cards/group/index.ts`, `cards/group/<Kind>.tsx` | A group's story, and the cards only a group has. See "A group's cards". |
| `GroupShut.tsx` | What a group's address shows when there is no story to open at it. |
| `Marks.tsx` | The brass studs along the top. |
| `Cover.tsx`, `Mantel.tsx`, `NotYet.tsx` | The first card, the last one (with the picture to keep), and the screen for a year that is not ready. |
| `../Story.tsx` | The stage itself: taps, holds, the pull down, the clock, which cards are made ahead. Shared with nothing else, but not a card's business. |
| `../dev/CardProof.tsx`, `../dev/stress.ts` | One card alone at window size, for looking at and photographing. |

## Adding a card, start to finish

1. Write `cards/<Kind>.tsx`. Export the component and the colour the stage's
   marks and cross should be over it:

   ```tsx
   export const SCORES_INK = ink.onDark;

   export function Scores({ stat, place }: CardProps<'scores'>) {
     const stage = useStage(place);
     const clock = useArrive(place, 2600); // how long the whole arrival takes, in ms
     return <Board stage={stage} clock={clock} stat={stat} />;
   }

   const Board = memo(function Board({ stage, clock, stat }: { ... }) {
     return (
       <Card stage={stage} spoken={stat.spoken} ground="#1F2A2E" wall={<Room stage={stage}>...</Room>}>
         <Over y={stage.top + OVER} color="#E0BE6A">{stat.headline}</Over>
         ...
       </Card>
     );
   });
   ```

   The outer component only turns the place into a stage and a clock; the
   inner one is `memo`'d on those. A card is re-rendered when it comes on
   show, and that must cost nothing (see "Fast turns").

2. In `cards/index.ts`, add it to `CARDS`, with its ink and its foot (see "The foot
   of a card"). A kind of stat without a card does not compile.

3. Look at it (see "Looking at a card") at all four sizes, in its finished
   state and arriving, with the awkward data as well as the usual.

4. `npx tsc --noEmit` and `npx eslint src/ui/wrapped`.

## What a card is given

`CardProps<K>` is `{ stat, place, wrapped }`.

- `stat` is `StatOf<K>` from `@/core/wrapped`: `headline`, `line` and `spoken`
  are the engine's words, `data` its numbers. Use the words as they are (the
  engine is tested for them and must not be changed). `spoken` is what a
  screen reader says for the whole card: pass it to `Card`.
- `place` is the stage's `CardPlace`: `width`, `height`, `insets`, `active`
  (this card is the one on show), `reduced` (motion is turned down), `held`
  (a finger is holding the card still), `buttons` (Back and Next are
  showing along the bottom) and `front` (the stage's own number for the card
  in front: see "Fast turns"). A card passes it to `useStage` and
  `useArrive` and otherwise leaves it alone.
- `wrapped` is the whole year, for the rare card that draws on more than its
  own stat (the opening board lists every list).

A card adds nothing of its own to what the engine found. Flavour copy around
the object is fine ("ALL RAN TO TIME"); a fact is not.

## Layout: the stage

Everything is placed in **stage points**: the prototype's own units, 393
across. `useStage(place)` gives:

- `u`: one point in pixels. You should not need it; `Part`, `Art` and `Words`
  do the multiplying.
- `top` and `bottom`: the first and last points a card may use. `top` is
  clear of the marks and the cross; `bottom` is clear of the home bar, or of
  the Back and Next buttons when they are showing. **Place things from
  `stage.top` down and from `stage.bottom` up**, never from 0 or from fixed
  prototype y's.
- `clear`: `bottom - top`. About 800 in a tall browser window, 750 on a
  current phone, 620 on a 320 x 568 one, and about 570 there with the buttons
  showing.
- `left`, `span`: how far the wall runs past the stage on the left, and how
  wide the wall is, in points. For anything that should cross the whole wall
  (a shelf, a skirting board, the wall itself): draw from `-stage.left` for
  `stage.span`.
- `h`: the stage's whole height in points.

**The four sizes.** On a phone the stage is the whole place: 393 points wide
whatever the phone, so a short phone is a short stage (`clear` falls), not a
narrow one. From 600 pixels wide (a tablet either way up, a desktop window)
the stage is a phone's shape at the full height, centred, with the card's
wall running on to both sides: so on a tablet everything is larger, and
nothing is stretched. A card gets this for nothing as long as its wall is
drawn with `Room` and anything that crosses the room uses `left` and `span`.

**Fitting a short phone.** Decide what gives. `squeeze(stage, fixed, flexible,
least)` answers how much the tall thing in a card must shrink (1 when it all
fits). Then either scale one `Part` (give it a `view`: see below) or close up
rows. Do not shrink captions below their token sizes and do not let anything
run under the marks.

### The pieces

- `<Card stage spoken ground wall grain?>`: the frame. `ground` is the wall's
  flat colour (shown for the one frame before the drawing, and behind the
  pull down), `wall` is the drawing behind everything, `grain` an optional
  paper grain (0 to 1).
- `<Room stage>`: an `Svg` the size of the whole place, in stage points.
  Use it for the wall. x runs from `-stage.left` to `stage.span - stage.left`.
- `<Part box={[x, y, w, h]} view? pivot? style? clip?>`: a box on the stage
  that moves as one thing. Everything that arrives, swings or is poked is a
  `Part`. Inside it, children are still placed in stage points (a `Part`
  does not move the origin for you to think about: `Art` and `Words` inside
  it take the same coordinates as outside). `pivot` is what its transforms
  turn about: `'top'`, `'bottom'`, `'centre'` or a point. `view` is a second
  box, in the drawing's own coordinates, that is fitted to `box`: the way to
  draw a whole object at the prototype's coordinates and shrink it as one,
  lettering included.
- `<Art box?>`: an `Svg` whose user space is stage points. With no `box` it
  fills its `Part`. Shapes only: no `<Text>` in SVG.
- `<Words x y face size color align? w? spacing? leading? lines? turn? opacity?>`:
  one piece of lettering, placed **by its baseline** at `(x, y)` (for
  `align="centre"`, x is the middle). It is a React Native `Text`, so it is
  real text to the platform, but it is hidden from screen readers (the card
  speaks through `spoken`) and does not grow with the system text size (it
  is lettering on an object, fitted to it). `spacing` is in points.
- `<Over y color>`: the small capitals over a card, at `stage.top + OVER`.
- `<Caption bottom lead rest? color soft>`: the sentence or two under the
  object, sat on `bottom`. `captionOf(spec).height` says how tall it will be
  so that the object can be fitted above it. `sentences(stat.line)` splits a
  line into its first sentence and the rest.

### Words that may be long

Nothing is measured on the device. `tokens.ts` knows every face's widths
(`metrics.ts`, generated by `scripts/wrapped/faceMetrics.mjs`; run it again
if a face is added to `face`):

- `sizeToFit(text, face, width, size, least)`: the size at which one line fits.
- `wrapToFit(text, face, { width, size, least, lines, single? })`: breaks into
  at most `lines` lines at the largest size that manages it, evens the lines
  out, never leaves a last word of a letter or two by itself, and ends with
  an ellipsis only when even `least` will not do.

Every name a person typed (a list, a thing, a place) goes through one of them.

## Colour and type

`tokens.ts` holds the prototype's palette (`brass`, `stuff`, `ink`) and its
faces (`face.poster`, `face.display`, `face.italic`, `face.hand`, `face.mono`,
`face.engraved`, `face.book`, `face.form`, ...). Each is a `font.<family>.<weight>`
name from `@/theme/fonts`: never set `fontWeight` with them, and add a new
face to `face` so that `lapFonts` loads it before the first card shows (the
route waits for `lapFonts`). A colour used by one card can live in that card.

`bits.tsx` has the gradients several cards share. SVG ids are per drawing on
a phone but shared by the whole page in a browser, so: put the `<Defs>` in
each `Art` that uses them, use the shared names for the shared ones
(`lapGold`, `lapStud`, `lapTube`, `lapCard`, `lapKnit`, `lapWeave`) and prefix
a card's own with its kind (`nextWall`, `typeRoof`).

No real brand marks, crests or cover art: everything is drawn. People are
drawn only where the object would have a figure anyway (the weather house).

## Motion

One clock per card: `useArrive(place, ms)` is the milliseconds since the card
came on show, stopping at `ms`. It runs once; it waits while a finger holds
the card; turned away from, it goes back to the start; with motion turned
down it is at `ms` from the first frame. Everything in a card's arrival is
read off that clock, so the reduced-motion state is always the finished card
and costs nothing to get right.

- `<Arrive clock kind at box pivot? turn?>`: a `Part` that arrives at `at`
  ms in one of the prototype's ways: `rise` and `fade` (words), `drop`
  (something put on a shelf), `land` (a mat, a slip), `sway` (hangs and
  settles: pivot at the top), `thump` (a rubber stamp), `slap` (a label).
- `span(now, at, ms)` and `easeOut(k)`, in worklets, for anything else:
  `useAnimatedStyle(() => ({ opacity: span(clock.value, 900, 300) }))`.
- `<Unroll box open grow>`: shows more of what is in it as `open` goes 0 to 1
  (a scarf being knitted, a pile growing) without changing any layout.
- The object should arrive by doing its job: the board's flaps turn to the
  number, the scarf is knitted month by month, the dater stamps the weeks.
  The caption comes last.

**The poke.** One thing on each card answers a touch.

```tsx
const swing = usePoke('swing'); // or 'wob', 'hop'
<Part box={box} pivot="top" style={swing.style}>...</Part>
<Poke box={hit} onPoke={swing.poke} />
```

A tap inside a `Poke`'s box is the card's own and does not turn the page; a
hold or a pull that starts there still does what it does everywhere. Give it
the object's box: however large that is, `Poke` keeps only the middle of it
(132 points each way), and once poked it lets the next tap through to turn
the page. Nor does it answer within 48 points of either side of the screen
(`EDGE` in `Story.tsx`), where people tap to go on. So nobody tapping onwards
is held up. To play part of the arrival again on a poke, see `again` in
`Opening.tsx`. With motion turned down a poke is felt (a haptic) and nothing
moves.

**Reduced motion** needs nothing more than the above, with one rule: a card
must be whole and readable with its clock at `ms` and nothing moving.

## Fast turns

A tap must show the next card in the same frame. Three things make that so.

The stage makes the next card and the one before ahead of time and keeps
them fully drawn. On a phone they lie under the one on show (not see-through:
what cannot be seen at all is not painted). A browser would paint the pile
again whenever its order changed, so there every card is on a sheet of its
own, the ones to come wait one width to the right, and a turn slides one sheet
across (`Layer` in `Story.tsx`). A browser also makes the rest of the story, a
card at a time while nothing else is going on, laid out but hidden: somebody
tapping quickly is not left waiting for a card to be made. A phone keeps only
the neighbours, for its memory.

And a turn is one number changing: `front`, a Reanimated shared value in
`Story.tsx`. Which card is in front, where the ring sits on the marks, the
colour of the cross, and every card's clock (`useArrive`) hang on that
number directly, so on a phone they change on the thread that felt the tap
and in a browser in the same task as it. React is told afterwards, once the
frame has been drawn, as a transition: `place.active`, the label for screen
readers, which cards are kept ready. So **`place.active` arrives late, by a
frame or several**. Never start something that must be seen with the turn
from it, or from an effect: read the clock.

And in a browser **the page is still once a card has arrived**. A page that
draws in every frame is always one frame behind itself: a turn's own frame is
finished in time and then waits for the one before it to be shown. The ring
round the marks used to move in every frame, and that alone cost every turn
about 15 ms. In a browser it now moves eight times a second, by less than a
point (`TICK` in `Story.tsx`; on a phone it runs smoothly on the UI thread).
So a card must not have anything that moves for ever.

For that to hold, a card must:

- have **everything mounted from the first render**: the flaps, the rows, the
  stamps are all there and only revealed. Nothing is created, measured or
  given new text when the card becomes active or while it arrives. (Text that
  changes is a row of ready strips moved by a transform: see `Reel` in
  `Opening.tsx`.)
- do nothing in React when `place.active` changes except what `useArrive`
  does. Keep the drawing in a `memo`'d inner component that does not take
  `place`.
- animate only transforms and opacity, through Reanimated. No layout
  animation, no animated gradient, no SVG filter or blur anywhere (`Shade`
  and `Pool` in `bits.tsx` are the shadows), no large animated SVG props.
- come to rest: no loop, no idle sway, no clock that runs on after the last
  thing has landed.
- fill its place with something opaque (`Card` does), since the cards under
  it are drawn too.
- arrive with `useEnter` or `Arrive` where it can. They hand back the very
  same style while a thing waits and once it has landed, so in a browser
  nothing is written for it; a style made afresh in every frame is written in
  every frame, changed or not.

**Measuring it.** In what people will get, a production build:

```
node scripts/perf/export.mjs mine
node scripts/wrapped/measureTap.mjs --build mine
```

It serves the build itself, goes in as a guest and plays the year of the
example lists (made the guest's own in that browser: as shipped, what came
with an example counts for nobody). The made-up people are only in
development, so for a card that year does not choose, with the web dev server
running:

```
node scripts/wrapped/measureTap.mjs anotherPerson
```

Both use headless Chrome at 393 x 852 with the processor slowed four times,
tap through every card and print, for each: the time from the finger lifting
to the frame that carries the next card (`swap`), to the first picture on
screen that shows it (`shown`), how long that frame took, the longest frame
during the arrival, and the same for going back. The target is `shown` within
two frames (33 ms). `--rate 1` measures without the slowdown, `--no-back`
skips going back. The times come in whole frames and move by one from run to
run: take the median of five, and measure the build from before your change at
the same time, on another `--port`, so that whatever else the machine is doing
slows both alike.

What it came to on 31 December 2026 (production build, 4x slowdown, median of
five or more taps on every one of the 46 cards, each tapped to once the one
before had arrived; the machine 58 to 89% busy):

| | Before | Now |
| --- | --- | --- |
| The middle card | 43 | 30 |
| Quickest and slowest card | 26 to 50 | 19 to 34 |
| Taps shown within 33 ms | 19 of 270 | 214 of 270 |

A tap while a card is still arriving finds the page drawing in every frame,
and is often a frame later (up to 45 ms). If a new card is over the target, look
first for something on the card *before* it that never comes to rest; then for
too much in its own first frame, where the cure is fewer animated parts (one
stepped strip to a row, never a view to a letter), not a later start.

One long frame is left: the finale starts making its picture just after it
is turned to, which on a slowed processor holds the page for most of a second.

## Looking at a card

`/dev/wrapped` (development only) is the proof sheet; it lists the kinds
still pending and links to each built card for each made-up person.

```
/dev/wrapped?card=streak&who=richYear             finished, at window size
/dev/wrapped?card=streak&who=richYear&motion=1    arrives after a moment; R or a tap at the foot plays it again
/dev/wrapped?card=streak&who=richYear&buttons=1   laid out for when Back and Next are showing
/dev/wrapped?card=streak&who=richYear&try=45      the stat bent to an awkward shape
/dev/wrapped?card=cover&who=richYear              also finale, bare
/dev/wrapped?card=notyet&try=12                   the screen for a year that is not ready
/wrapped?who=richYear                             the whole story (sign in as a guest first)
```

`who` is a fixture id from `src/core/wrapped/__fixtures__/people.ts`
(`richYear`, `anotherPerson`, `thinYear`, `oneTick`, `emptyYear`, ...). The
stat is looked for among everything the engine made for that person, chosen
for their story or not. `try` names are in `../dev/stress.ts`: add your
kind's awkward shapes there (the longest, the shortest, the emptiest).

To photograph (never wrap a browser script in the shell's `timeout`):

```
MSYS_NO_PATHCONV=1 node scripts/browser/shoot.mjs "http://localhost:8097/dev/wrapped?card=streak&who=richYear" --size 393x852 --out <png> --wait 2500
```

at 393x852, 320x568, 820x1180 and 1180x820; and with `&motion=1`,
`--frames 12 --every 250` to see the arrival.

## What each card does with more or less than the prototype had

| Card | Short | Long |
| --- | --- | --- |
| `opening` (departure board) | One list: a one-row board hung lower, the figure has one flap. | One flap per digit, shrinking to fit four. Rows close up to fit 13 lists on a tall phone; past what fits, the last row becomes "AND n MORE" with their total. A long list name is cut at a word, up to 21 flaps. |
| `months` (scarf) | A month with nothing is a thin undyed ridge, so the scarf still has twelve. A few things make a shorter scarf (260 points where there is room for it), not a scrap. | The scarf is as long as the room allows and the stripes share it; month names keep a least spacing and are joined to their stripe by a leader. No busiest month (a steady year, or a tie): the label is woven mid-scarf with the headline instead. |
| `weekday` (beer mats) | A day with nothing is a ring left by a glass and a faint 0. | The big mat shrinks first, then the mats thin (down to 3.4 points each), then one mat stands for several things and the towel says so. Weekend and weekday headlines set as two lines and both days' top mats are red. |
| `streak` (date slip) | Three weeks: three stamps on a slip with room for more. | Up to 12 weeks: two columns, whole dates. Up to 24: three columns, day and month. More: four narrow columns stamped a row at a time (a whole year fits). The pencilled "a week off" appears only when there is a free box after the run. |
| `type` (weather house) | One family only: the second door stays shut and has no plaque. | The name takes two lines at up to 29 points, shrinks to 22, then takes a third line; the engine's own names all fit in two. The carried thing and the sign over each door follow the family, any of the four. |
| `next` (by the door) | One thing: on the slate; the scarf, keys and book are the hallway's own and stay, plain. No year: the mat says NEXT. | Up to five: slate, scarf label, book tag, a card on the right of the shelf, one on the left. Food and drink goes on the slate, a ground on the scarf, a book on the book (title in gilt on the spine) when those are in use. Titles take two lines on a label, three on the slate, shrink, then are cut with an ellipsis. |
| `furthest-apart` (gilt chart) | A walk apart: the chart zooms in, the scale bar says how far, and land is a plain sheet once no coast is near. | Up to the far side of the world: the map is centred halfway along, so a straight thread is always the true shortest way. Name slips shrink, then are cut; the sentence takes three lines before it loses a word. |
| `water-share` (measuring glass) | Under an eighth: a lens on a stand shows the bottom of the glass with marks fine enough to read, to a hundredth of a percent. | The whole of it fills to 100 and a corked flask stands where the lens was. More new waters than the index card holds: the last line counts the rest. |
| `summits` (pile of fells) | Two tops: two broad fells. Only the highest is named; the others share the metres left and carry no name. | Past two dozen, one fell stands for several and a note says so; a highest too thin to letter is named beside the pile. The compared hill is sketched once for every time it goes in. |
| `continents` (suitcase) | One section: one sticker in the middle. Not reached: a chalked outline. | Up to twelve stickers in rows of up to four; those reached are kept first. A section that is no continent gets a plain globe with its name. |
| `divisions` (pennants) | One division: one string, hung mid-wall. | As many strings as fit, those with something new first, the rest counted in a note. Past 38 grounds one pennant stands for several, and a note says so. A long name shrinks to 11, then is cut. |
| `screen-time` (picture house) | Three films: three cans. | The time shrinks to its rail; a long title takes two rows, then is cut. Past a dozen films two piles; past two dozen a can stands for several, and a note says so. |
| `pages` (books on a sill) | Two books: a low pile beside the flowers. | The pile is to its own scale and never higher than the room. Past thirty, one book stands for several, and a note says so. A long title takes up to three lines on a thick spine; on one too thin for lettering the tag carries it. |
| `time-of-day` (alarm clock) | A few things: a few dots of paint at their hours. An early year is the same table at first light. | From ten in one hour the dots become bars, all to one scale. A year that ran past midnight just goes past the top. Long titles take two lines on a card, shrink, then are cut. |
| `seasons` (window) | A season with nothing keeps its pane and a 0. | The count is lettering on the rail, with room for four figures. Only the panes shrink on a short phone. |
| `comeback` (boots under the stairs) | Four weeks: large chalk marks. | One stroke for every day, always, smaller together up to a whole year. The boots shrink before the chalk. A long title takes three lines, then is cut. |
| `first-last` (shelf) | A month with nothing is the thinnest volume, with a 0. No count of the months: twelve plain volumes. A year still running leaves room before the Z. | A month with nearly everything takes the width the others can spare. A long title takes two lines down its spine, shrinks, then is cut. |
| `milestone` (stone by the lane) | 10 is cut as large as the stone allows. | 10,000 is cut to the same width. A headline with no count in front is cut as words. A long title takes more lines and the ground comes up to hold them. |
| `pace` (dashboard) | Three a year: the dial goes to 5. | The dial picks a scale that puts the needle past the middle, always from nought. The odometer turns through seventy years in the time it takes for one. A long list name shrinks until the whole headline is on the sign, then is cut. |
| `roll-call` (gallery) | One thing: one great frame, the whole wall and the rope. Two: one over the other, labels beside them. | Three to five share the wall in rows, a lamp each; the rope goes when there is no height for it. A small label drops the list's name before it cuts a long title. The painting goes by the kind of list, never the thing. |
| `top-list` (scoreboard) | Two lists: a short board hung lower, spare plates in the grass. | A row for every list while a row can be read, then "and 9 more". A three-figure total shrinks its plates and loses the word MORE. A long name shrinks, then is cut. |
| `new-lists` (greenhouse) | One list: one great pot, its seed packet, and the shelf's own cans and twine. | Up to nine pots on up to three shelves, then a tray that says how many more. A plant has a leaf for each thing done, sixteen at most; the line, not the plant, gives counts. |
| `finished` (jigsaw) | One list: one large jigsaw, and a slip naming the last thing done. | Two one over the other, up to six in pairs, then a box that says how many more. Two lists of a sort get different pictures. The number of pieces is only the jigsaw's. |
| `notes` (pencil) | A few words: a long pencil, a few shavings, a scribble in the margin for each note. | The pencil wears to a stub that can still be held; its wear is a picture, not a measure. Scribbles stop at the foot of the page. The headline takes three lines. |
| `own-words` (letter) | A few words: written large on a small card. | The writing shrinks to 14 points on a card as tall as there is room for. A longer note ends in an ellipsis and the card says where the rest is. |
| `pictures` (darkroom) | Two: two large prints, one under the other (side by side where six is the most). | Nine prints, six on a short phone with the Back and Next buttons; past that the last sheet says how many more. Nothing on them is the person's own. |
| `together` (mugs) | One companion: two large mugs, a tag for each of two lists; past two the second tag says how many more. | Up to three companions in one row, seven with a shelf above, each tag a count. Past seven the last mug says how many more. A long name takes two lines, then is cut. |
| `unlocks` (biscuit tin) | One: a small tin with one large case, and larger lettering on the lid. | Up to sixteen, twelve on a short phone with the Back and Next buttons, then a case that says how many more. Names go when they would make the cases too small to see. |
| `fullest-day` (fridge door) | Two things: a short list on the pad, two things under magnets, bare door below. | The pad lists nine, then "and three more"; up to five things hang on the door, by the kind of list. A long title takes both halves of its line, shrinks, then is cut. |
| `scores` (pub chalkboard) | One at the top: its name alone, larger. Best and worst close together: both dots still sit where they belong on the line. | Up to three names share the top score; past that two and "and twelve more". A long name takes three lines, then is cut. The ring shrinks before the lettering. |
| `best` (first prize) | Only one thing rated: the same card; the caption says only its score. | A long title takes three lines on the prize card, shrinks, then is cut. What is on the plate goes by the kind of list, never the thing; a list of no known kind gets a sponge cake. |
| `revisited` (sticker album) | One: one large sticker, a mark for each time. | Up to nine stickers, then a note of how many more. A clear favourite gets the large space. A long name takes two lines, then is cut. |
| `cuisines` (spice rack) | One to three: one shelf of large jars, spoons and chillies hung below. All level: every jar filled to the same line. | Up to twelve jars on three shelves; past that the last jar says how many more and is filled by all of them together. A long name takes two lines, shrinks, then is cut. |
| `year-span` (tape measure) | Ten years: a number for every year. | A thousand: a number for every hundred. The tape is always to scale. A long title takes four lines on its ticket, then is cut. On a short phone the shears are put away. |
| `records` (honours board) | Two or three: tall lines under a carved wreath, on a shorter board. | Up to ten lines; the wreath goes first, then the lines close up. A long name takes two lines while there is height, then is cut. |

The cover shrinks its shelf of things together on a short phone and loses
"tap to begin" when the Back and Next buttons are showing.

## A group's cards

`GroupStory` takes a `GroupWrapped` and plays it as `LapStory` plays one
person's. Eighteen kinds of stat (`SharedKind`) are as true of a group's lists
as of one person's, and the cards above draw them: such a card is handed the
group's story as its `wrapped`, typed `Told`, which is only what the two have in
common. Do not reach past `Told` in a card a group can be shown.

The kinds only a group has are in `cards/group`, with a registry of their own
made the same way:

1. Write `cards/group/<Kind>.tsx`. It is a function of `GroupCardProps<'kind'>`:
   `stat`, `place`, and `story`, the whole `GroupWrapped`.
2. In `cards/group/index.ts`, add it to `GROUP_CARDS` with its ink. A group's
   kind without a card does not compile.
3. Look at it: `/dev/wrapped?group=richGroup&card=<kind>`, with `motion=1`,
   `buttons=1` and `try=` as for the others. The groups are `emptyGroup`,
   `groupOfOne`, `oneDidItAll`, `thinGroup` and `richGroup`; awkward shapes go
   in `dev/stressGroup.ts` (`crowd(n)` gives up to twelve members with awkward
   names, `resaid` says the engine's words again for the data you bent).
4. `/dev/wrapped?group=richGroup` lists the whole of that story, and
   `/group/x/wrapped?who=richGroup&at=3` plays it from its fourth card.

`cards/group/GroupRollCall.tsx` is the one to copy from: it shares its drawing
with the solo card (`Gallery` in `cards/RollCall.tsx`).

What holds for all of them:

- Nobody is shown up. A member who ticked nothing is not drawn, counted, dimmed
  or left a gap for. Nothing is sorted by who did most, and nothing is sized so
  that it reads as a table: keep the order the data came in.
- Names are the engine's, already as short as tells people apart. The one with
  the id of the reader is not marked in the data, but the engine's words say
  "you" for them. Fit every name (`wrapToFit`, `sizeToFit`): one letter, forty
  letters, two people with one first name.
- `by: null` and `unnamed` are ticks by somebody who has left. They count, and
  nobody is credited. Do not letter "someone who left".
- When fewer than two members ticked anything the engine's words name nobody
  (`story.voices < 2`). Name nobody on the object either.

| Card | Short | Long |
| --- | --- | --- |
| `group-opening` (visitors' book) | One thing: the word is written where the figure goes. A group of one: one key. | A figure of five digits is written smaller. A long group name takes three lines. A key for every member who has joined, ten to a row, two rows. |
| `tally` (jar of marbles) | A few large marbles on the floor of the jar. | One marble for each thing up to 260, smaller as there are more; past that one stands for several and the jar says so. Up to twenty drawers. Ticks by somebody who left are clear marbles with no drawer. |
| `corners` (allotment) | Two or three: plots the width of the ground. | Pairs up to eight, threes up to twelve, then a board that says how many more. Every plot is as full as the next: the count is lettered, not drawn. |
| `group-roll-call` (gallery) | As `roll-call`. | As `roll-call`, with who ticked it after the day; "ticked by" goes before the name does. |
| `same-day` (terrace) | One lit house to each of you who ticked that day, two at the least; hills and a moon over a short row. | Two, three and four rows, to twenty houses, the most a group can hold; a long name shrinks on its sign, then is cut. |
| `openers` (key cabinet) | Nobody named: the two keys carry the things and their days. | A double-barrelled name breaks after its hyphen on the fob. |
| `begun` (paper boats) | One list: one large boat. | Six boats, the sixth lettered "and 4 more"; a long list takes three lines on its sail. |
| `relay` (paper chain) | Three weeks: three large links. | To ten links in one swag, then two, three and four swags; 52 links in four. On a short phone a long run has the table cleared from under it. Twenty names take five lines. |
| `reach` (tin cans) | Near together: fields and a village between, not a sea. | A place takes three lines on its board, then is cut. Too little hill over the words: no wall and no sheep. |
| `group-milestone` (cake) | 10: the figure as tall as the cake allows. Little wall over it: no paper fans. | 10,000: the figure as wide as the cake. A title takes three lines on its flag, then is cut. |
| `group-next` (sign-up sheet) | One row: a short sheet with the hall clock over it. | Five rows; a title takes two or three lines, then is cut. |

## The foot of a card

With motion turned down or a screen reader on, Back and Next lie over the foot of
every card. Each entry in the registries says whether its wall is `dark` or
`light` there (`foot`), which is often not what it is at the top (`ink`), and
the buttons take their colours from that (`FEET` in `Story.tsx`).

## The sample

`/me/sample` is a made-up year on these same cards, so a card needs nothing for
it. `LapStory` is given `sample`, and hangs a "Sample" card from the studs over
every card (`Sample.tsx`, through the stage's `hung`): the cards are told of a
deeper top inset, so whatever keeps to `stage.top` is clear of it. The finale
then has one way on in place of save and send.

## The story around the cards

`lapCards(wrapped)` is the cover, one card per stat in `wrapped.story`, and
the finale. A thin year is the same with the engine's shorter story. An empty
year is one card (the `next` card when the lists have something waiting, else
a bare sign) with no finale.

The finale is `Mantel.tsx`, drawn through the stage's `renderOver` (it has
buttons of its own, so it sits over the stage instead of in it) on a plain
wall of `MANTEL_WALL`. An over-layer is made ahead like a card, kept under
the cards until its card is on show, and its root must be
`pointerEvents="box-none"` so that a tap beside its buttons still turns back.
