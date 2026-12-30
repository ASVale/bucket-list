/**
 * Names lettered on the water: [name, latitude, longitude, the least width of
 * map in degrees of longitude at which the name is worth showing, the most].
 * Positions are open water, chosen by eye; they label, they do not survey.
 */
export const SEAS: readonly (readonly [name: string, lat: number, lng: number, min: number, max: number])[] = [
  ['Atlantic Ocean', 30, -42, 60, 400],
  ['South Atlantic', -28, -14, 90, 400],
  ['Pacific Ocean', 8, -150, 90, 400],
  ['South Pacific', -38, -120, 120, 400],
  ['Indian Ocean', -24, 78, 60, 400],
  ['Arctic Ocean', 79, -2, 120, 400],
  ['Southern Ocean', -61, 30, 120, 400],
  ['North Sea', 56.2, 3.2, 4, 60],
  ['Irish Sea', 53.75, -5.0, 2, 25],
  ['English Channel', 50.15, -1.6, 2, 30],
  ['Celtic Sea', 50.4, -7.6, 4, 40],
  ['Atlantic Ocean', 54.5, -13.5, 8, 60],
  ['Bay of Biscay', 45.6, -4.6, 8, 60],
  ['Norwegian Sea', 66.5, 2.5, 12, 80],
  ['Baltic Sea', 56.2, 18.6, 8, 60],
  ['Mediterranean Sea', 35.2, 18.2, 14, 90],
  ['Black Sea', 43.2, 34.2, 10, 80],
  ['Red Sea', 20.5, 38.4, 14, 80],
  ['Caribbean Sea', 15, -75, 14, 90],
  ['Gulf of Mexico', 25, -90, 14, 90],
  ['Tasman Sea', -38, 160, 14, 90],
  ['Sea of Japan', 40, 135, 10, 70],
  ['Arabian Sea', 15, 64, 20, 100],
  ['Bay of Bengal', 14, 89, 20, 100],
  ['The Minch', 58.0, -6.0, 2, 14],
  ['Moray Firth', 57.85, -3.3, 2, 12],
  ['The Wash', 53.0, 0.35, 1, 8],
  ['Bristol Channel', 51.35, -4.0, 1.5, 12],
  ['Cardigan Bay', 52.4, -4.6, 1.5, 12],
];
