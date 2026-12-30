# Avatars

Thirty-two animals, each with a hobby, drawn in code. Ids, names and unlock rules come from `src/core/rewards/catalogue/avatars.ts`; this folder only draws them. See them all at `/dev/avatars` (`?view=pegs` for 40 pt, `?view=posters` for 240 pt, `?only=id,id` for a few).

## Using one

```tsx
import { Avatar, preloadAvatars } from '@/ui/avatars';

<Avatar id={profile.avatarId} size={40} />
<Avatar id="heron-with-binoculars" size={96} ring />              // card-white sticker border
<Avatar id={id} size={64} ring={colors.highlighter} />            // the chosen one in a picker
<Avatar id={id} size={64} locked />                               // not earned yet
```

- `id`: a catalogue id. `null`, `undefined` or anything unknown shows the default avatar.
- `size`: outer diameter in points, ring included. Made for 24 to 320.
- `ring`: `true` or a colour. The roundel shrinks to make room; the outer size does not change.
- `locked`: the uninked block. Its label is "An avatar not yet unlocked", never the name. Put `ruleText(avatar.rule)` beside it.
- It is already one image to a screen reader, named from the catalogue ("Fox in wellies"). Do not add another label. It is not pressable: wrap it.
- The roundel appears at once in the avatar's own colour; the drawing is fetched the first time that avatar is shown. A screen about to show many (a picker, a list of people) should call `preloadAvatars()` or `preloadAvatars(ids)` as it mounts. `paperOf(id)` gives the roundel colour without fetching anything.
- Never import from `art/` directly: that puts the drawing in the start-up bundle.

## The style

**Cloakroom-peg labels, printed by hand.** Each is a small relief print (lino or rubber stamp) on a roundel punched from coloured sugar paper:

- **Flat shapes, no outlines.** Form comes from colour against paper, so a drawing still reads at 28 pt. Where two shapes of the same ink meet (a raven's wing on a raven), the line between them is *cut*: drawn in the paper's colour, as a lino tool would leave it.
- **One shelf of ink** (`inks.ts`): a warm black, bare-paper cream and eighteen colours. A drawing uses three or four of them and never writes a hex value.
- **One eye** (`Eye`): a round black dot with a single glint top right, on a pale disc for dark faces and birds. Shut (`Shut`) it is one arc: up for pleased, down for dozing or hoping.
- **One line** (`Stroke`): round-ended, never hair-thin.
- **A second plate that sat a hair off** (`Plate`): stripes, checks, labels and book spines are nudged 0.8 right and 0.6 up, so they do not quite meet their edges. Never put anything in it that has to join up.
- **Speckle** from 128 pt up: flecks of bare paper in the ink and of ink on the paper, turned a different way for each avatar. Two paths, no filters.
- **The roundel colour is part of the character**: brick for the city pigeon, baize for the mouse and its die, earth for the mole. Light and dark roundels are mixed so a grid looks like a set, not a row of swatches.

**Sizes.** Below 64 pt a drawing is given `fine={false}` and leaves out whiskers, glints, writing and anything else that would turn to grit. From 128 pt the speckle goes on.

**Locked.** The same drawing with every tin of ink holding one colour (`uninked`), so it comes out as a single raised shape on a lino-grey block; from 64 pt it gets a lit edge, a shadowed edge and the gouge marks round the rim. A drawing is told `bare` so it can leave out scenery that would swallow the shape (the mole's pool of torchlight).

## Adding or redrawing one

1. The id, name and rule go in the catalogue first.
2. Draw `art/<Name>.tsx`: a default export taking `ArtProps` (`c` the inks, `fine`, `bare`), returning shapes on a 100 × 100 block. Keep what matters inside a circle of radius 46 about the centre; the roundel crops the rest. Aim for under 3 KB of source. No animation, filters, gradients, masks or clip paths.
3. Add a line to `registry.ts` with its paper. The test fails until the catalogue and the registry agree.
4. Look at it at 28, 40 and 240 pt, inked and locked, on `/dev/avatars?only=<id>`. If it cannot be named without its label, redraw it.

## Performance

A drawing is 25 to 45 SVG nodes and about 2 KB of source (60 KB for all thirty-two, each its own lazy chunk). Nothing animates. `Avatar` and each drawing are memoised; ink sets are shared, not rebuilt. A locked avatar from 64 pt up draws its shape three times.
