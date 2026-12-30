/**
 * The tidal Thames through London, Teddington Lock to Woolwich, as a centre
 * line with the river's width at each point: [latitude, longitude, width in
 * metres], going downstream.
 *
 * Source and accuracy
 * - Points marked `B` are the mid-river positions of bridges, tunnels and
 *   locks, from the coordinates given in Wikipedia's "List of crossings of
 *   the River Thames" (read 28 Dec 2026; given there to the nearest second of
 *   arc, about 30 m). Coordinates are facts, not copyrightable expression; no
 *   map data (OpenStreetMap or Ordnance Survey) was copied.
 * - The points between them place the bends (Syon, Barnes, Fulham, Wapping,
 *   Limehouse, the Isle of Dogs, Blackwall) from general knowledge of the
 *   river and are good to roughly 100–150 m. Two (after Barnes Bridge and at
 *   Wapping) were set so that the sample pubs' own approximate coordinates
 *   fall on their true bank.
 * - Widths are round figures: about 75 m at Teddington, 250 m at Westminster,
 *   450 m at the Barrier.
 *
 * Good enough to draw a recognisable river with the right pubs on the right
 * bank (checked in `__tests__/rivers.test.ts`); not a navigational chart.
 */
export const THAMES_LONDON: readonly (readonly [lat: number, lng: number, width: number])[] = [
  [51.4306, -0.3217, 75], // B Teddington Lock
  [51.4375, -0.3262, 75],
  [51.4445, -0.3262, 80], // Eel Pie Island
  [51.4472, -0.315, 80], // between Ham House and Marble Hill
  [51.45, -0.3085, 80],
  [51.454, -0.3068, 80],
  [51.4572, -0.3072, 85], // B Richmond Bridge
  [51.46, -0.3136, 90], // B Richmond Railway Bridge
  [51.4606, -0.3144, 90], // B Twickenham Bridge
  [51.4622, -0.3172, 90], // B Richmond Lock
  [51.466, -0.32, 95],
  [51.4705, -0.319, 100], // Isleworth
  [51.4755, -0.3105, 110], // Syon reach
  [51.481, -0.301, 120],
  [51.485, -0.294, 130],
  [51.4869, -0.2875, 130], // B Kew Bridge
  [51.4839, -0.2794, 135], // B Kew Railway Bridge
  [51.479, -0.2735, 140],
  [51.4731, -0.2697, 140], // B Chiswick Bridge
  [51.4718, -0.262, 140], // Mortlake
  [51.4728, -0.2539, 140], // B Barnes Railway Bridge
  [51.4755, -0.2546, 140],
  [51.482, -0.25, 150], // Corney Reach
  [51.4868, -0.2485, 160],
  [51.4875, -0.2455, 160], // Chiswick Eyot
  [51.4888, -0.24, 170],
  [51.4893, -0.2344, 180],
  [51.4889, -0.2297, 180], // B Hammersmith Bridge
  [51.4862, -0.2262, 180],
  [51.481, -0.225, 180],
  [51.475, -0.2243, 190], // off Craven Cottage
  [51.47, -0.2195, 200],
  [51.4667, -0.2133, 200], // B Putney Bridge
  [51.4645, -0.204, 200],
  [51.4635, -0.196, 210],
  [51.465, -0.1881, 210], // B Wandsworth Bridge
  [51.469, -0.1835, 210],
  [51.4733, -0.18, 210], // B Battersea Railway Bridge
  [51.4811, -0.1725, 210], // B Battersea Bridge
  [51.4825, -0.1667, 215], // B Albert Bridge
  [51.4847, -0.15, 220], // B Chelsea Bridge
  [51.485, -0.138, 225],
  [51.4875, -0.1269, 230], // B Vauxhall Bridge
  [51.4947, -0.1239, 240], // B Lambeth Bridge
  [51.5008, -0.1219, 250], // B Westminster Bridge
  [51.5061, -0.12, 250], // B Hungerford Bridge
  [51.5086, -0.1169, 250], // B Waterloo Bridge
  [51.5096, -0.11, 250],
  [51.5097, -0.1044, 245], // B Blackfriars Bridge
  [51.5096, -0.0985, 240], // B Millennium Bridge
  [51.5089, -0.0944, 240], // B Southwark Bridge
  [51.5081, -0.0878, 240], // B London Bridge
  [51.507, -0.081, 245],
  [51.5056, -0.0753, 250], // B Tower Bridge
  [51.5037, -0.068, 255],
  [51.5024, -0.059, 250], // between Wapping Old Stairs and Rotherhithe
  [51.503, -0.0535, 250],
  [51.5064, -0.0486, 270], // B Rotherhithe Tunnel
  [51.507, -0.043, 270],
  [51.508, -0.0345, 270], // Limehouse
  [51.507, -0.0305, 290],
  [51.5052, -0.0312, 300], // Limehouse Reach
  [51.5, -0.0298, 310],
  [51.4945, -0.0282, 320],
  [51.4905, -0.0262, 320],
  [51.487, -0.0235, 320], // Deptford
  [51.4855, -0.019, 320],
  [51.4851, -0.0095, 330], // B Greenwich foot tunnel
  [51.4857, -0.0048, 330],
  [51.4885, -0.0025, 340],
  [51.495, -0.004, 360], // Blackwall Reach
  [51.5, -0.0042, 370],
  [51.5045, -0.003, 380], // B Blackwall Tunnel
  [51.5062, 0.0008, 380],
  [51.5066, 0.0055, 380], // Blackwall Point
  [51.5035, 0.0125, 400], // Bugsby's Reach
  [51.5, 0.024, 420],
  [51.4978, 0.0367, 450], // B Thames Barrier
  [51.4961, 0.0619, 480], // B Woolwich Ferry
];
