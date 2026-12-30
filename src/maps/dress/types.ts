import type { Wording } from '@/core';

/**
 * A map's dress: everything that makes the map of a list belong to that
 * list's world. One component draws every map; the dress decides its paper,
 * its ink, what a pin is, how the title is mounted and what the words are.
 * Dresses are keyed by the list's form (see index.ts).
 */
export interface MapDress {
  id:
    | 'departure-board'
    | 'sticker-album'
    | 'beer-mats'
    | 'water-vials'
    | 'scratch-map'
    | 'stationery'
    // Cut from their forms' own cloth (tailored.ts).
    | 'end-credits'
    | 'the-hob'
    | 'scarf-rail'
    | 'bedside-books'
    | 'tape-shelf'
    | 'parcel-pile'
    | 'contour-map'
    | 'fell-skyline'
    | 'table-map'
    | 'water-map';
  statusBar: 'light' | 'dark';
  /** Behind everything, and what shows while the shapes load. */
  backdrop: string;

  sheet: {
    sea: string;
    /** The sea at the rim of the globe. */
    seaDeep: string;
    land: string;
    /** Land that is on nobody's list (Antarctica, Greenland). */
    landOther: string;
    coast: string;
    coastWidth: number;
    border: string;
    /** Dashes for borders, in points; none for a solid line. */
    borderDash?: [number, number];
    graticule: string;
    /**
     * Rings drawn round the coast under the land, widest first: bands of
     * colour for a depth chart, or alternating ink and sea for pen-drawn
     * water lines.
     */
    waterlines: { width: number; color: string }[];
    /** A soft shadow under the land, as if it were stuck on. */
    landShadow?: string;
    done: string;
    /** Tint for not-done regions when they are the ones being looked for. */
    todo: string;
    next: string;
    /** The second colour of the stripes that mark "next". */
    nextStripe: string;
    selected: string;
    /** The printed pattern on the surface around and under the sheet. */
    pattern: 'dots' | 'graph' | 'wood' | 'none';
    patternInk: string;
    /** Fine rules framing the sheet. */
    neatline: string;

    // What follows is optional: a dress that leaves one out is drawn as before.

    /**
     * Metal leaf over the land: bands of light that stay where the light is
     * while the map moves under them, so the leaf glints as it is dragged.
     * `colors` run across one band, `band` is its width in points on screen.
     */
    foil?: { colors: string[]; band: number };
    /**
     * Inks for regions that are done, in place of the one `done`: each region
     * keeps the same one of them for good (see `doneColour` in pins/art.ts).
     */
    donePalette?: string[];
    /** Regions on the shortlist, where the list keeps one: a wash, and a broken line round it. */
    shortlist?: { fill: string; edge: string };
    /** Leaf left clinging to the edge of a region that has been rubbed clear. */
    flecks?: string;
    /** Names of regions, lettered on them once there is room: ink for one not done, and for one done. */
    names?: { ink: string; done: string };
    /** A pin's own name, where the usual ink would not suit: its colours, how far under the pin, and whether in capitals. */
    pinName?: { ink: string; halo: string; drop: number; upper?: boolean };
    /** The names of the seas, where the coast's own colour would not show. */
    seaInk?: string;
  };

  /** The globe's extras. */
  globe: {
    /** Light around the rim. */
    rim: string;
    /** The light done countries give off as they come round. */
    glow: string;
    glowStrength: number;
    /** 0 flat disc … 1 strongly shaded ball. */
    shade: number;
    /** Strength of the highlight, as on a varnished globe. */
    gloss: number;
  };

  /** The ground of a town-scale map, drawn from the pins themselves. */
  town: {
    ground: string;
    grid: string;
    gridBold: string;
    river: string;
    riverEdge: string;
    riverLabel: string;
    district: string;
  };

  pin: 'tile' | 'shield' | 'mat' | 'droplet' | 'badge' | 'stud';
  /** `small` draws a pile as one neat numbered stud, for a sheet where the piles must not outshine the land. */
  cluster: { fill: string; ink: string; edge: string; shape: 'round' | 'square'; small?: boolean };

  /** The controls and cards around the map. */
  chrome: {
    ink: string;
    soft: string;
    card: string;
    edge: string;
    accent: string;
    accentInk: string;
    done: string;
    todo: string;
    next: string;
    /** Ink for words set directly on the backdrop (the header). */
    onBackdrop: string;
    radius: number;
  };

  type: {
    /** The list's title. */
    title: string;
    titleSize: number;
    titleUpper?: boolean;
    titleSpacing?: number;
    label: string;
    /** Buttons and headings on cards. */
    strong: string;
    mono: string;
    /** A handwritten note (dates and scores), where the world has one. */
    hand?: string;
    /** Lettering on the map itself (seas, rivers, districts), as a font file for Skia. */
    lettering: number | string;
    /** Numbers on clusters, as a font file for Skia. */
    count: number | string;
  };

  cartouche: 'sign' | 'sticker' | 'plate' | 'label' | 'card';
  card: 'flap' | 'sticker' | 'mat' | 'tag' | 'index';

  words(wording: Wording, kind: 'regions' | 'pins'): DressWords;
}

export interface DressWords {
  /** Under the title: "Countries · the world". */
  subtitle(title: string): string;
  /** "34 of 195 landed". */
  progress(done: number, total: number): string;
  /** Key and status labels. */
  done: string;
  todo: string;
  next: string;
  all: string;
  /** The randomiser. */
  pick: string;
  picked: string;
  again: string;
  makeNext: string;
  /** Said when the list is finished and there is nothing left to pick. */
  nothingLeft: string;
  /** While the shapes load. */
  loading: string;
}
