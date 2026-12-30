/**
 * Discover is a small shop: a pale blue boarded wall (the colour of the
 * Discover divider), wooden shelves with the lists standing on them, and a
 * haberdasher's cabinet with a drawer for every topic.
 */
export const shop = {
  wall: '#D3E1E6',
  groove: '#BDCFD6',
  /** Writing straight on the wall. */
  onWall: '#475A62',
  woodTop: '#DDB780',
  wood: '#B98750',
  woodDark: '#8D6136',
  cabinet: '#7B5230',
  drawer: '#C2925A',
  drawerLight: '#D3A76F',
  brass: '#C9A24B',
  brassDark: '#8E6C22',
  tag: '#FFFAEC',
  awning: '#6F97A5',
  awningLight: '#F7F1E2',
  outline: '#8BA3AD',
} as const;

/** How tall the space above a board is, and the board. */
export const SHELF = { object: 128, board: 20 } as const;
