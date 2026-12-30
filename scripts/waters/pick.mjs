/**
 * Which waters are taken from Natural Earth, and what they are called.
 * Everything here is typed by hand and keyed by Natural Earth's own `ne_id`
 * where a name would not do. An entry that no longer matches fails the build.
 */

/** Natural Earth's classes, gathered into the few kinds the app shows. */
export const KINDS = {
  ocean: 'ocean',
  sea: 'sea',
  gulf: 'gulf-or-bay',
  bay: 'gulf-or-bay',
  inlet: 'gulf-or-bay',
  strait: 'strait',
  channel: 'strait',
  sound: 'sound-or-fjord',
  fjord: 'sound-or-fjord',
  lagoon: 'lagoon',
  reef: 'reef',
  Lake: 'lake',
  'Alkaline Lake': 'lake',
  Reservoir: 'reservoir',
};

/** Kinds put right, by title. */
export const KIND_FIXES = {
  // Natural Earth has it as a fjord; it is the strait between Denmark and Norway.
  Skagerrak: 'strait',
  // Cut off from the sea by a spit of land, like those it does call lagoons.
  'Laguna Madre': 'lagoon',
  'Mirim Lagoon': 'lagoon',
  Syvash: 'lagoon',
  'Vistula Lagoon': 'lagoon',
  // Natural lakes that a dam holds a little higher, which it counts as reservoirs.
  'Lac Saint-Jean': 'lake',
  'Lake Chelan': 'lake',
  'Lake Hawea': 'lake',
  'Lake Manapouri': 'lake',
  'Lake Mjøsa': 'lake',
  'Lake Pukaki': 'lake',
  'Lake Te Anau': 'lake',
  'Lake Waikaremoana': 'lake',
  'Lough Mask': 'lake',
};

/** Sea shapes left out, each with the reason. Keyed by Natural Earth's `name`. */
export const SEA_LEFT_OUT = {
  // A stretch of river mouth under the river's name: ticking it would claim the river.
  'Amazon River': 'river',
  'Columbia River': 'river',
  'Saint Lawrence River': 'river',
  'Yangtze River': 'river',
  // Only slivers along the shore carry the name; the water itself is in the neighbouring shapes.
  'Bab el Mandeb': 'scrap',
  'Baia de Maputo': 'scrap',
  'Drake Passage': 'scrap',
  'Karskiye Strait': 'scrap',
  'La Pérouse Strait': 'scrap',
  'Luzon Strait': 'scrap',
  'Scotia Sea': 'scrap',
  'St. Helena Bay': 'scrap',
  'Strait of Gibraltar': 'scrap',
  'Yucatan Channel': 'scrap',
};

/** Seas are named by `name_en`, except these, by `name`. */
export const SEA_TITLES = {
  'North Atlantic Ocean': 'North Atlantic Ocean',
  'South Atlantic Ocean': 'South Atlantic Ocean',
  'North Pacific Ocean': 'North Pacific Ocean',
  'South Pacific Ocean': 'South Pacific Ocean',
  'Cook Inlet': 'Cook Inlet',
  'Hangzhou Bay': 'Hangzhou Bay',
  'Straits of Florida': 'Straits of Florida',
  'Strait of Singapore': 'Strait of Singapore',
  'Uummannaq Fjord': 'Uummannaq Fjord',
  'Garabogaz Bay': 'Garabogaz Bay',
  // The lagoon north of Kaliningrad, at 21.1 E 55.3 N, is the Curonian Lagoon.
  'Kaliningrad': 'Curonian Lagoon',
};

/** Every natural lake at least this big is taken. */
export const LAKE_MIN_KM2 = 1000;

/** Big ones that are not: named salt pans that are dry in most years, and one lake that has dried up. */
export const LAKES_LEFT_OUT = [
  'Lake Amadeus', 'Lake Barlee', 'Lake Carey', 'Lake Carnegie', 'Lake Disappointment', 'Lake Everard',
  'Lake Eyasi', 'Lake Eyre North', 'Lake Eyre South', 'Lake Frome', 'Lake Gairdner', 'Lake Mackay',
  'Lake Moore', 'Lake Torrens', 'Lago Poopó',
];

/** Parts of a lake that Natural Earth draws as shapes of their own: joined to their lake, or left out where the lake's own shape already has them. */
export const LAKE_PARTS = {
  'McLeod Bay': 'Great Slave Lake',
  'Georgian Bay': 'already in Lake Huron',
  'North Channel': 'already in Lake Huron',
  'Saginaw Bay': 'already in Lake Huron',
  'Whitefish Bay': 'already in Lake Superior',
};

/** English titles for lakes over the size, where Natural Earth's `name` is not one. */
export const LAKE_TITLES = {
  'Alakol': 'Lake Alakol',
  'Aydar Ko‘l': 'Lake Aydar',
  'Bosten Hu': 'Bosten Lake',
  'Danau Toba': 'Lake Toba',
  'Har Us Nuur': 'Khar-Us Lake',
  'Hongze Hu': 'Hongze Lake',
  'Hulun Nuur': 'Hulun Lake',
  'Inarijrvi': 'Lake Inari',
  'Khyargas Nuur': 'Khyargas Lake',
  'Khövsgöl Nuur': 'Lake Khövsgöl',
  'Lac Mai-Ndombe': 'Lake Mai-Ndombe',
  'Lac Moeru': 'Lake Mweru',
  "Lac-à-l'Eau-Claire": "Lac à l'Eau Claire",
  'Lago Argentino': 'Lake Argentino',
  'Lago Buenos Aires': 'General Carrera Lake',
  'Lago San Martín': "O'Higgins Lake",
  'Lago Titicaca': 'Lake Titicaca',
  'Lago Viedma': 'Lake Viedma',
  'Lago de Chapala': 'Lake Chapala',
  'Lago de Managua': 'Lake Managua',
  'Lago de Nicaragua': 'Lake Nicaragua',
  'Lagoa Mirim': 'Mirim Lagoon',
  'Mälaren': 'Lake Mälaren',
  'Nam Co': 'Namtso',
  'Napaktulik': 'Napaktulik Lake',
  'Ozero Khantayskoye': 'Lake Khantayskoye',
  'Pielinen': 'Lake Pielinen',
  'Poyang Hu': 'Poyang Lake',
  'Pyhäjärvi': 'Lake Pyhäjärvi',
  'Päijänne': 'Lake Päijänne',
  'Pääjärvi': 'Lake Pyaozero',
  'Qinghai Hu': 'Qinghai Lake',
  'Sarygamysh Köli': 'Sarygamysh Lake',
  'Siling Co': 'Siling Lake',
  'Tai Hu': 'Lake Tai',
  'Tengiz Köli': 'Lake Tengiz',
  'Uvs Nuur': 'Uvs Lake',
  'Vänern': 'Lake Vänern',
  'Vättern': 'Lake Vättern',
};

/** Over the size and already an English name, or known by its own name in English. Listed so that a new one is looked at. */
export const LAKE_NAMES_KEPT = [
  'IJsselmeer', 'Issyk-Kul', 'Lac la Martre', 'Lac la Ronge', 'Laguna Madre', 'Mar Chiquita',
  'North Aral Sea', 'South Aral Sea', 'Syvash', 'Tonlé Sap',
];

/**
 * Shapes that are a chain of joined lakes, or are drawn at another size than
 * the lake's own. Their area is not the lake's, so no area is given.
 */
export const NO_AREA = ['Lake Saimaa', 'Lake Päijänne', 'Lake Pyhäjärvi', 'Contwoyto Lake', 'Lac Saint-Jean'];

/**
 * Smaller lakes, and reservoirs of any size, taken because people know them or
 * may well swim there: [ne_id, or several that are one water; title].
 * Natural Earth's own name is in `lakes` unless a comment says otherwise.
 */
export const CHOSEN = {
  // The world file, ne_10m_lakes.
  world: [
    // Britain and Ireland: all it holds.
    [1159115833, 'Loch Ness'], [1159117421, 'Loch Lochy'], [1159114155, 'Lough Neagh'], [1159117343, 'Lough Derg'],
    [1159117387, 'Lough Ree'], [1159117405, 'Lough Allen'], [1159117847, 'Upper Lough Erne'],
    // The rest of Europe.
    [1159114143, 'Lake Geneva'], [1159114259, 'Lake Constance'], [1159116699, 'Lake Garda'],
    // Called "Lago di Como" there, but it is where Lake Maggiore is, at Maggiore's size. Como itself is in the Europe file.
    [1159116693, 'Lake Maggiore'],
    // No name there. Known by where they are: 20.73 E 41.03 N, and 21.0 E 40.88 N.
    [1159116675, 'Lake Ohrid'], [1159118183, 'Lake Prespa'],
    [1159114609, 'Lake Balaton'], [1159115429, 'Lake Skadar'], [1159117823, 'Müritz'],
    [1159117837, 'Lake Schwerin'], [1159123435, 'Lake Mjøsa'], [1159122235, 'Tyrifjorden'], [1159116249, 'Lake Siljan'],
    [1159114391, 'Lake Hjälmaren'], [1159116271, 'Torneträsk'], [1159113451, 'Lake Pskov'],
    [[1159126681, 1159126693], 'Vistula Lagoon'], [1159124965, 'Rybinsk Reservoir'],
    // Asia and the Middle East.
    [[1159126747, 1159126865], 'Dead Sea'], [1159114879, 'Sea of Galilee'], [1159106685, 'Lake Beyşehir'],
    [1159106675, 'Lake Eğirdir'], [1159115641, 'Lake Biwa'], [1159119059, 'Lake Taal'], [1159117069, 'Laguna de Bay'],
    [1159125639, 'Qiandao Lake'], [1159115773, 'Pangong Lake'], [1159114553, 'Lake Manasarovar'], [1159114885, 'Yamdrok Lake'],
    [1159125163, 'Bratsk Reservoir'],
    // Africa.
    [1159125055, 'Lake Kariba'], [1159125149, 'Lake Volta'], [1159125095, 'Lake Nasser'], [1159125323, 'Lake Cahora Bassa'],
    [1159124975, 'Kainji Reservoir'], [1159117553, 'Lake Bunyonyi'], [1159114585, 'Lake Manyara'],
    // North and Central America.
    [1159106907, 'Lake Tahoe'], [1159107675, 'Lake Winnipesaukee'], [1159107195, 'Yellowstone Lake'], [1159107217, 'Flathead Lake'],
    [1159124141, 'Lake Chelan'], [1159107335, 'Lake Pend Oreille'], [1159109051, 'Moosehead Lake'], [1159106997, 'Cayuga Lake'],
    [1159106989, 'Seneca Lake'], [1159108581, 'Jackson Lake'], [1159123979, 'Lake Powell'], [1159123963, 'Lake Mead'],
    [1159126453, 'Salton Sea'], [1159107689, 'Lake Simcoe'], [1159108871, 'Kluane Lake'], [1159123839, 'Lac Saint-Jean'],
    [1159123939, 'Manicouagan Reservoir'], [1159107241, 'Lake Izabal'], [1159123579, 'Gatun Lake'],
    // South America.
    [1159116859, 'Nahuel Huapi Lake'], [1159113343, 'Lake Llanquihue'], [1159114631, 'Lake Ranco'], [1159117899, 'Lake Valencia'],
    [1159125735, 'Guri Reservoir'], [1159125135, 'Itaipu Reservoir'],
    // Australia and New Zealand.
    [1159125081, 'Lake Argyle'], [1159127099, 'Lake Taupo'], [1159127119, 'Lake Tekapo'], [1159127169, 'Lake Pukaki'],
    [1159127155, 'Lake Wakatipu'], [1159127213, 'Lake Wanaka'], [1159127227, 'Lake Hawea'],
    [[1159127195, 1159127143], 'Lake Te Anau'], [1159127183, 'Lake Manapouri'], [1159127233, 'Lake Rotorua'],
    [1159127287, 'Lake Waikaremoana'],
  ],
  // The Europe supplement, ne_10m_lakes_europe, by its own `name`.
  europe: [
    ['Loch Lomond North Basin', 'Loch Lomond'], ['Loch Awe', 'Loch Awe'], ['Loch Maree', 'Loch Maree'],
    ['Loch Rannoch', 'Loch Rannoch'], ['Lower Lough Erne', 'Lower Lough Erne'], ['Lough Corrib', 'Lough Corrib'],
    ['Lough Mask', 'Lough Mask'], ['Lough Conn', 'Lough Conn'], ['Lough Leane', 'Lough Leane'], ['Lough Melvin', 'Lough Melvin'],
    ['Lago di Como', 'Lake Como'], ["Lago d' Iseo", 'Lake Iseo'], ['Lago di Lugano - Ceresio', 'Lake Lugano'],
    // The world file's "Lago di Bracciano" is Bolsena over again. This one is Bracciano.
    ['Lago di Bolsena', 'Lake Bolsena'], ['Lago di Bracciano', 'Lake Bracciano'], ['Trasimeno', 'Lake Trasimeno'], ["Lac d' Annecy", 'Lake Annecy'],
    ['Lac du Bourget', 'Lac du Bourget'], ['Sainte-Croix', 'Lake Sainte-Croix'], ['Neuchâtel', 'Lake Neuchâtel'],
    ['Vierwaldstättersee', 'Lake Lucerne'], ['Zürichsee', 'Lake Zurich'], ['Thunersee', 'Lake Thun'], ['Brienzersee', 'Lake Brienz'],
    ['Zugersee', 'Lake Zug'], ['Walensee', 'Walensee'], ['Bielersee', 'Lake Biel'], ['MURTENSEE', 'Lake Murten'],
    ['CHIEMSEE', 'Chiemsee'], ['Starnberger See', 'Lake Starnberg'], ['Ammersee', 'Ammersee'], ['Attersee', 'Attersee'],
    ['Traunsee', 'Traunsee'], ['Wörthersee', 'Wörthersee'], ['Neusiedlersee', 'Lake Neusiedl'],
    ['Hornindalsvatnet', 'Hornindalsvatnet'], ['Limni Trikhonis', 'Lake Trichonida'], ['Limni Ioanninon', 'Lake Ioannina'],
    ['İznik Gölü', 'Lake İznik'], ['Kyceiz Gölü', 'Lake Köyceğiz'], ['Étang de Carcans', 'Lac d’Hourtin-Carcans'],
  ],
};
