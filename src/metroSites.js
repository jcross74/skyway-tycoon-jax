// Proposed Skyway sites for the game. Demand is fictional daily boardings.
// Locations follow JTA stops and corridors, with offsets for platform clearance.
// https://ride.jtafla.com/gtfs-archive/gtfs.zip
// https://www.jtafla.com/media/dzcc0qn0/system-map-update-november-2026-web.pdf
function stop(id, name, lat, lon, district, demand, region) {
  return { id, name, lat, lon, district, demand, region }
}

export const metroSites = [
  // Forsyth Street serves the new UF block without overlapping the Bay Street guideway.
  // https://news.ufl.edu/2026/11/uf-jacksonville-building-approval/
  stop('uf-lavilla', 'UF Jacksonville', 30.328698, -81.669718, 'LaVilla', 1780, 'core'),
  stop('fscj-downtown', 'FSCJ Downtown', 30.33657, -81.65964, 'Downtown', 1710, 'core'),

  // Cross beside the Mathews Bridge. Branch north at University Boulevard for JU.
  stop('mathews', 'Mathews Bridge', 30.32789, -81.63428, 'Eastside', 1250, 'arlington'),
  stop('university', 'University & Arlington Expy', 30.32815, -81.60362, 'Arlington', 2100, 'arlington'),
  stop('arlington', 'Old Arlington', 30.338791, -81.602654, 'Arlington', 1460, 'arlington'),
  stop('ju', 'Jacksonville University', 30.350769, -81.60276, 'Arlington', 2520, 'arlington'),

  // Continue east along the expressway to the mall's transit hub.
  stop('cesery', 'Cesery Boulevard', 30.327751, -81.597046, 'Arlington', 1260, 'regency'),
  stop('arlingtonrd', 'Arlington Road', 30.327548, -81.585946, 'Arlington', 1480, 'regency'),
  stop('townsend', 'Townsend Boulevard', 30.328127, -81.573057, 'Regency', 1590, 'regency'),
  stop('regency', 'Regency Square Mall', 30.321835, -81.552473, 'Regency', 2810, 'regency'),

  // First Coast Flyer Green Line corridor, then Capper Road to North Campus.
  stop('boulevard', 'Boulevard & MLK', 30.356167, -81.661353, 'Northside', 1350, 'north'),
  stop('gateway', 'Gateway', 30.370409, -81.66527, 'Northside', 2220, 'north'),
  stop('rowe', 'Lem Turner & Rowe', 30.388159, -81.677448, 'Northside', 1510, 'north'),
  stop('riverview', 'Riverview', 30.410891, -81.689278, 'Northside', 1430, 'north'),
  stop('capper', 'Capper Road', 30.427512, -81.694581, 'Northside', 1410, 'north'),
  stop('fscj-north', 'FSCJ North', 30.427955, -81.716306, 'Northside', 2310, 'north'),

  // Orange Line corridor from Kent Campus down Blanding Boulevard.
  stop('fscj-kent', 'FSCJ Kent', 30.297658, -81.718694, 'Westside', 2090, 'west'),
  stop('shirley', 'Shirley Avenue', 30.28362, -81.725812, 'Lake Shore', 1420, 'west'),
  stop('wilson', 'Wilson Boulevard', 30.269638, -81.736092, 'Cedar Hills', 1830, 'west'),
  stop('blanding103', 'Blanding & 103rd', 30.246309, -81.743169, 'Westside', 2170, 'west'),
  stop('morse', 'Morse Avenue', 30.225826, -81.738005, 'Westside', 1500, 'west'),

  // Blue Line corridor on Philips Highway. Turn east for the Deerwood Center.
  stop('philips', 'Philips & St. Augustine', 30.298595, -81.641516, 'Southside', 1510, 'south'),
  stop('emerson', 'Emerson Street', 30.281362, -81.62928, 'Southside', 1680, 'south'),
  stop('universityhub', 'University Transit Hub', 30.264838, -81.618504, 'Southside', 2280, 'south'),
  stop('jtb', 'JTB Park & Ride', 30.245271, -81.601561, 'Southside', 1770, 'south'),
  stop('baymeadows', 'Baymeadows Road', 30.219746, -81.58538, 'Baymeadows', 2210, 'south'),
  stop('fscj-deerwood', 'FSCJ Deerwood Center', 30.2208, -81.55532, 'Baymeadows', 1820, 'south'),

  // Follow the Red Line to FSCJ South and link the campus with UNF and Town Center.
  stop('southside', 'Beach & Southside', 30.286688, -81.555437, 'Southside', 2160, 'southeast'),
  stop('bluff', 'St. Johns Bluff', 30.286998, -81.528516, 'Southside', 1590, 'southeast'),
  stop('fscj-south', 'FSCJ South', 30.291634, -81.505588, 'Southside', 2260, 'southeast'),
  stop('unf', 'University of North Florida', 30.268833, -81.509766, 'UNF', 2950, 'southeast'),
  stop('towncenter', 'St. Johns Town Center', 30.259558, -81.52934, 'Town Center', 3160, 'southeast'),

  // Airport Road via Duval Road and River City Marketplace. The terminal
  // platform is south of JTA's JIA stop to clear the parking garages.
  stop('dunn', 'Dunn Avenue', 30.429884, -81.671288, 'Northside', 1660, 'airport'),
  stop('duval', 'Biscayne & Duval', 30.463467, -81.669622, 'Northside', 1550, 'airport'),
  stop('rivercity', 'River City Marketplace', 30.478067, -81.640655, 'Northside', 2630, 'airport'),
  stop('airport-rd', 'Airport Road', 30.483565, -81.658646, 'Airport', 1840, 'airport'),
  stop('airport', 'Jacksonville International Airport', 30.4899, -81.68276, 'Airport', 5120, 'airport'),

  // Branch west from Blanding on the 103rd Street corridor to FSCJ Cecil North.
  stop('ricker', '103rd & Ricker', 30.248136, -81.772517, 'Westside', 1560, 'cecil'),
  stop('middleburg', 'Old Middleburg Road', 30.24777, -81.799133, 'Westside', 1780, 'cecil'),
  stop('connie', 'Connie Jean Road', 30.247376, -81.823662, 'Westside', 1370, 'cecil'),
  stop('cecil-commerce', 'Cecil Commerce Center', 30.246929, -81.864193, 'Cecil', 2780, 'cecil'),
  stop('cecil', 'FSCJ Cecil Center', 30.250875, -81.890434, 'Cecil', 2250, 'cecil'),

  // Follow Beach Boulevard, then turn north along A1A toward Atlantic Boulevard.
  stop('kernan', 'Kernan Boulevard', 30.287496, -81.484822, 'Intracoastal', 1890, 'beaches'),
  stop('hodges', 'Hodges Boulevard', 30.287502, -81.456665, 'Intracoastal', 2190, 'beaches'),
  stop('sanpablo', 'San Pablo Road', 30.287778, -81.436776, 'Intracoastal', 2050, 'beaches'),
  stop('penman', 'Penman Road', 30.288028, -81.405021, 'Jacksonville Beach', 1640, 'beaches'),
  stop('beaches', 'Jacksonville Beach Pier', 30.292345, -81.391622, 'Jacksonville Beach', 3580, 'beaches'),
  stop('neptune', 'Neptune Beach', 30.312309, -81.396622, 'Neptune Beach', 1820, 'beaches'),
  stop('beaches-town', 'Beaches Town Center', 30.323601, -81.398043, 'Atlantic Beach', 2620, 'beaches'),
]

// Each itinerary starts at its recommended interchange on the preceding line.
export const metroRoutes = {
  arlington: ['stadium', 'mathews', 'university', 'arlington', 'ju'],
  regency: ['university', 'cesery', 'arlingtonrd', 'townsend', 'regency'],
  north: ['health', 'boulevard', 'gateway', 'rowe', 'riverview', 'capper', 'fscj-north'],
  west: ['avondale', 'fscj-kent', 'shirley', 'wilson', 'blanding103', 'morse'],
  south: ['kings', 'philips', 'emerson', 'universityhub', 'jtb', 'baymeadows', 'fscj-deerwood'],
  airport: ['capper', 'dunn', 'duval', 'rivercity', 'airport-rd', 'airport'],
  cecil: ['blanding103', 'ricker', 'middleburg', 'connie', 'cecil-commerce', 'cecil'],
  beaches: ['fscj-south', 'kernan', 'hodges', 'sanpablo', 'penman', 'beaches', 'neptune', 'beaches-town'],
  southeast: ['regency', 'southside', 'bluff', 'fscj-south', 'unf', 'towncenter'],
}
