// Existing stations per JTA (https://www.jtafla.com/transit-services/skyway/).
// Coordinates and simplified guideways © OpenStreetMap contributors, ODbL 1.0.
// https://www.openstreetmap.org/relation/8764537 and /relation/8764536
// All demand figures are fictional daily boardings for the relaunch scenario.
export const everBank = { lat: 30.32394, lon: -81.63728, angle: 0.27 }
export const stations = [
  { id: 'lavilla', name: 'LaVilla', lat: 30.32903, lon: -81.6722, district: 'LaVilla', demand: 780 },
  { id: 'jefferson', name: 'Jefferson', lat: 30.32761, lon: -81.66749, district: 'LaVilla', demand: 360 },
  { id: 'central', name: 'Central', lat: 30.32708, lon: -81.66236, district: 'Downtown', demand: 940 },
  {
    id: 'johnson',
    name: 'James Weldon Johnson Park',
    lat: 30.32945,
    lon: -81.65985,
    district: 'Downtown',
    demand: 510,
  },
  { id: 'rosa', name: 'Rosa Parks', lat: 30.3332, lon: -81.6588, district: 'Downtown', demand: 690 },
  { id: 'sanmarco', name: 'San Marco', lat: 30.31772, lon: -81.66084, district: 'Southbank', demand: 620 },
  { id: 'riverplace', name: 'Riverplace', lat: 30.31769, lon: -81.65664, district: 'Southbank', demand: 370 },
  { id: 'kings', name: 'Kings Avenue', lat: 30.31531, lon: -81.65316, district: 'Southbank', demand: 530 },
]

// Both routes use the same stretch of Bay Street west of Central. Only the
// Southbank service bends back toward the river to cross the Acosta Bridge.
const westOfCentral = [
  [30.32721, -81.6631],
  [30.32727, -81.6635],
  [30.32727, -81.66552],
]

// [from, to, intermediate [latitude, longitude] points in travel order]
export const links = [
  [
    'lavilla',
    'jefferson',
    [
      [30.32891, -81.67165],
      [30.32878, -81.67134],
      [30.32843, -81.67076],
      [30.32832, -81.67047],
    ],
  ],
  ['jefferson', 'central', [[30.32734, -81.66623], [30.32727, -81.66596], ...[...westOfCentral].reverse()]],
  [
    'central',
    'johnson',
    [
      [30.32681, -81.66107],
      [30.32681, -81.66093],
      [30.32687, -81.66073],
      [30.327, -81.66059],
      [30.32718, -81.66049],
    ],
  ],
  ['johnson', 'rosa', [[30.33222, -81.65903]]],
  [
    'central',
    'sanmarco',
    [
      ...westOfCentral,
      [30.32723, -81.66573],
      [30.32712, -81.66591],
      [30.32666, -81.66641],
      [30.326, -81.66684],
      [30.32578, -81.66692],
      [30.3256, -81.66691],
      [30.32542, -81.66683],
      [30.32526, -81.66669],
      [30.32495, -81.66634],
      [30.32458, -81.66604],
      [30.31901, -81.66234],
      [30.318, -81.66174],
      [30.31783, -81.66159],
      [30.31774, -81.66142],
      [30.3177, -81.6612],
    ],
  ],
  [
    'sanmarco',
    'riverplace',
    [
      [30.3178, -81.65984],
      [30.31779, -81.65744],
      [30.31769, -81.65702],
    ],
  ],
  [
    'riverplace',
    'kings',
    [
      [30.31768, -81.65565],
      [30.31761, -81.6553],
      [30.31748, -81.65505],
      [30.3164, -81.65339],
      [30.31623, -81.65323],
      [30.31605, -81.65316],
    ],
  ],
]

// Proposed stops are game locations, not an official JTA plan. Coordinates
// mark room for an elevated platform near each destination.
export const sites = [
  { id: 'brooklyn', name: 'Brooklyn', lat: 30.322754, lon: -81.671844, district: 'Brooklyn', demand: 1170 },
  { id: 'arts', name: 'Arts Market', lat: 30.31678, lon: -81.67646, district: 'Riverside', demand: 920 },
  {
    id: 'fivepoints',
    name: 'Five Points',
    lat: 30.316181,
    lon: -81.680251,
    district: 'Riverside',
    demand: 1740,
  },
  {
    id: 'memorial',
    name: 'Memorial Park',
    lat: 30.310912,
    lon: -81.680199,
    district: 'Riverside',
    demand: 850,
  },
  { id: 'stockton', name: 'Stockton', lat: 30.311835, lon: -81.689034, district: 'Riverside', demand: 1120 },
  { id: 'parkking', name: 'Park & King', lat: 30.310748, lon: -81.692628, district: 'Riverside', demand: 1480 },
  {
    id: 'vincent',
    name: 'St. Vincent’s',
    lat: 30.306336,
    lon: -81.692874,
    district: 'Riverside',
    demand: 1640,
  },
  { id: 'willow', name: 'Willow Branch', lat: 30.303587, lon: -81.69553, district: 'Riverside', demand: 950 },
  { id: 'edgewood', name: 'Edgewood', lat: 30.29852, lon: -81.701923, district: 'Avondale', demand: 1130 },
  {
    id: 'avondale',
    name: 'Shoppes of Avondale',
    lat: 30.294673,
    lon: -81.70626,
    district: 'Avondale',
    demand: 1540,
  },

  { id: 'klutho', name: 'Klutho Park', lat: 30.33954, lon: -81.65951, district: 'Springfield', demand: 940 },
  { id: 'main', name: 'Main Street', lat: 30.34044, lon: -81.654688, district: 'Springfield', demand: 1240 },
  { id: 'eighth', name: '8th & Main', lat: 30.347453, lon: -81.653827, district: 'Springfield', demand: 1570 },
  { id: 'health', name: 'UF Health', lat: 30.347624, lon: -81.662492, district: 'Springfield', demand: 1870 },
  { id: 'ritz', name: 'Ritz Theatre', lat: 30.334604, lon: -81.667851, district: 'LaVilla', demand: 1020 },
  { id: 'waters', name: 'Edward Waters', lat: 30.344133, lon: -81.682752, district: 'New Town', demand: 1610 },
  { id: 'durkee', name: 'Durkeeville', lat: 30.34025, lon: -81.673729, district: 'Durkeeville', demand: 820 },

  {
    id: 'baptist',
    name: 'Baptist Medical',
    lat: 30.313745,
    lon: -81.660505,
    district: 'San Marco',
    demand: 1690,
  },
  {
    id: 'library',
    name: 'San Marco Library',
    lat: 30.309972,
    lon: -81.653753,
    district: 'San Marco',
    demand: 980,
  },
  {
    id: 'square',
    name: 'San Marco Square',
    lat: 30.304362,
    lon: -81.654478,
    district: 'San Marco',
    demand: 1770,
  },

  {
    id: 'florida',
    name: 'Florida Theatre',
    lat: 30.325531,
    lon: -81.656702,
    district: 'Downtown',
    demand: 1360,
  },
  { id: 'shipyards', name: 'Shipyards', lat: 30.32449, lon: -81.64992, district: 'Downtown', demand: 1060 },
  {
    id: 'arena',
    name: 'Veterans Arena',
    lat: 30.325613,
    lon: -81.643838,
    district: 'Stadium District',
    demand: 1550,
  },
  {
    id: 'eastbay',
    name: 'East Bay Street',
    lat: 30.321925,
    lon: -81.640759,
    district: 'Stadium District',
    demand: 1450,
  },
  {
    id: 'stadium',
    name: 'EverBank Stadium',
    // Southwest plaza, north of East Bay and just west of Daily's Place.
    lat: 30.3231515,
    lon: -81.6388872,
    district: 'Stadium District',
    demand: 2130,
  },
  {
    id: 'randolph',
    name: 'A. Philip Randolph',
    lat: 30.33139,
    lon: -81.642573,
    district: 'Eastside',
    demand: 1160,
  },
]
