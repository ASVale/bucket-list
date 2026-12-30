/**
 * ISO 3166-1 alpha-2 → numeric, for the 193 UN member states and the two UN
 * observer states (the Holy See as VA, Palestine as PS). The numeric code is
 * what Natural Earth shapes carry as their id in `world-atlas`.
 *
 * Static reference data from the ISO 3166-1 standard. Each row is checked
 * against the name on the matching Natural Earth shape in
 * `__tests__/iso.test.ts`, so a slipped digit fails the build.
 */
export const ISO_NUMERIC: Readonly<Record<string, string>> = {
  // Africa (54)
  DZ: '012', AO: '024', BJ: '204', BW: '072', BF: '854', BI: '108', CV: '132', CM: '120',
  CF: '140', TD: '148', KM: '174', CG: '178', CD: '180', DJ: '262', EG: '818', GQ: '226',
  ER: '232', SZ: '748', ET: '231', GA: '266', GM: '270', GH: '288', GN: '324', GW: '624',
  CI: '384', KE: '404', LS: '426', LR: '430', LY: '434', MG: '450', MW: '454', ML: '466',
  MR: '478', MU: '480', MA: '504', MZ: '508', NA: '516', NE: '562', NG: '566', RW: '646',
  ST: '678', SN: '686', SC: '690', SL: '694', SO: '706', ZA: '710', SS: '728', SD: '729',
  TZ: '834', TG: '768', TN: '788', UG: '800', ZM: '894', ZW: '716',
  // Asia (47)
  AF: '004', AM: '051', AZ: '031', BH: '048', BD: '050', BT: '064', BN: '096', KH: '116',
  CN: '156', GE: '268', IN: '356', ID: '360', IR: '364', IQ: '368', IL: '376', JP: '392',
  JO: '400', KZ: '398', KW: '414', KG: '417', LA: '418', LB: '422', MY: '458', MV: '462',
  MN: '496', MM: '104', NP: '524', KP: '408', OM: '512', PK: '586', PS: '275', PH: '608',
  QA: '634', SA: '682', SG: '702', KR: '410', LK: '144', SY: '760', TJ: '762', TH: '764',
  TL: '626', TR: '792', TM: '795', AE: '784', UZ: '860', VN: '704', YE: '887',
  // Europe (45)
  AL: '008', AD: '020', AT: '040', BY: '112', BE: '056', BA: '070', BG: '100', HR: '191',
  CY: '196', CZ: '203', DK: '208', EE: '233', FI: '246', FR: '250', DE: '276', GR: '300',
  HU: '348', IS: '352', IE: '372', IT: '380', LV: '428', LI: '438', LT: '440', LU: '442',
  MT: '470', MD: '498', MC: '492', ME: '499', NL: '528', MK: '807', NO: '578', PL: '616',
  PT: '620', RO: '642', RU: '643', SM: '674', RS: '688', SK: '703', SI: '705', ES: '724',
  SE: '752', CH: '756', UA: '804', GB: '826', VA: '336',
  // North America (23)
  AG: '028', BS: '044', BB: '052', BZ: '084', CA: '124', CR: '188', CU: '192', DM: '212',
  DO: '214', SV: '222', GD: '308', GT: '320', HT: '332', HN: '340', JM: '388', MX: '484',
  NI: '558', PA: '591', KN: '659', LC: '662', VC: '670', TT: '780', US: '840',
  // South America (12)
  AR: '032', BO: '068', BR: '076', CL: '152', CO: '170', EC: '218', GY: '328', PY: '600',
  PE: '604', SR: '740', UY: '858', VE: '862',
  // Oceania (14)
  AU: '036', FJ: '242', KI: '296', MH: '584', FM: '583', NR: '520', NZ: '554', PW: '585',
  PG: '598', WS: '882', SB: '090', TO: '776', TV: '798', VU: '548',
};

/**
 * Countries with no shape in the 1:110 million Natural Earth data: every one
 * is a microstate or a scatter of small islands (the largest, Cabo Verde, is
 * about 4,000 km² in ten pieces), which at that scale would be smaller than
 * a pixel, so Natural Earth leaves them out. They are drawn as a dot at the
 * item's own coordinates instead, and listed beneath the map if an item has
 * none.
 *
 * Tuvalu (TV) has no shape even at 1:50 million.
 */
export const TOO_SMALL_AT_110M: ReadonlySet<string> = new Set([
  // Europe: microstates
  'AD', 'LI', 'MT', 'MC', 'SM', 'VA',
  // Caribbean islands
  'AG', 'BB', 'DM', 'GD', 'KN', 'LC', 'VC',
  // Atlantic and Indian Ocean islands
  'CV', 'ST', 'KM', 'MU', 'SC', 'MV',
  // Gulf and south-east Asia: island city states
  'BH', 'SG',
  // Pacific islands
  'KI', 'MH', 'FM', 'NR', 'PW', 'WS', 'TO', 'TV',
]);

/**
 * Natural Earth draws these de-facto territories as separate shapes with no
 * ISO code. The list is of UN states, which count them within the state
 * named here, so on the map they fill in with it.
 */
export const SHAPES_DRAWN_WITH: Readonly<Record<string, string>> = {
  Somaliland: 'SO',
  'N. Cyprus': 'CY',
};
