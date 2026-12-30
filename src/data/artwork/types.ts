/** The folders in assets/licensed, and what each is printed on. */
export type ArtworkKind = 'crests' | 'pub-signs';

/** Item key to the bundled file, as `require` gives it. */
export type ArtworkIndex = Record<ArtworkKind, Record<string, number>>;
