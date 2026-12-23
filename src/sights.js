// Ground targets in projected city metres. Frame each landmark from its
// public entrance or the river, with room for the game controls above it.
function view(id, name, x, z, y, rotation, pitch, width, height, kind = 'site') {
  return { id, name, x, z, y, rotation, pitch, width, height, kind }
}
export const sights = [
  view('dailys', 'Daily’s Place', 2121, 333, 14, -1.03, 0.54, 250, 139),
  view('ballpark', 'VyStar Ballpark', 1650, -25, 8, -0.45, 0.87, 280, 194),
  view('arena', 'VyStar Arena', 1440, -66, 18, 0.45, 0.65, 264, 161),
  view('plaza', 'Riverfront Plaza', -40, 4, 3, 0.15, 0.88, 274, 146),
  view('fountain', 'Friendship Fountain', 10, 548, 5, -2.8, 0.83, 195, 132),
  view('offices', 'One Tower Court', 1792, 397, 22, -0.65, 0.58, 154, 98),
  view('hotel', 'Four Seasons', 1894, 473, 27, -0.12, 0.57, 205, 155),
  view('kismet', 'Kismet · Game days', 1776.66, 670.36, 13, -0.64, 0.55, 173, 86, 'vessel'),
  view('csx', 'CSX headquarters', -391, 59, 54, 0.15, 0.54, 254, 166),
  view('sip', 'SIP on the Rooftop', 615, -59, 13, -0.36, 0.71, 54, 36),
  { ...view('florida', 'Florida Theatre', 390, -169, 6.37, -3.78, 0.14, 26, 15),
    print: ['florida', 0], entrance: {x:388.7, z:-166, y:0}, overview: {width:84, height:61} },
  view('riverplace', 'Riverplace Tower', 314, 628, 90, 2.63, 0.56, 244, 229),
  view('main-bridge', 'Main Street Bridge', 133, 306, 37, 1.24, 0.56, 324, 148, 'bridge'),
  view('acosta', 'Acosta & rail bridges', -408, 403, 19, 1.93, 0.66, 700, 285, 'bridge'),
  view('hart', 'Hart Bridge', 3168, 1104, 46, 1.89, 0.54, 645, 265, 'bridge'),
  view('mathews', 'Mathews Bridge', 3810, -248, 43, 0.23, 0.56, 810, 260, 'bridge'),
  { ...view('winston', 'Winston Family YMCA', -1077, 428, 10, 1.12, .27, 75, 45),
    print: ['brooklyn', 0], entrance: { x: -1066, z: 429, y: 0 }, overview: {width:139, height:90} },
  { ...view('arts-market', 'Riverside Arts Market', -1502, 1008, 4, -.27, .26, 52, 29),
    print: ['arts', 0], entrance: { x: -1502, z: 1009, y: 0 }, overview: {width:107, height:78} },
  { ...view('cummer', 'Cummer Museum of Art & Gardens', -1623, 1081, 5.6, -1.95, .20, 60, 32),
    print: ['arts', 1], entrance: { x: -1620, z: 1074, y: 0 }, overview: {width:116, height:88} },
  view('memorial', 'Memorial Park', -1868, 1593, 3, 0.25, 0.92, 256, 173),
  view('avondale', 'Shoppes of Avondale', -4286, 3234, 6, -2.28, 0.6, 124, 71),
  view('klutho', 'Klutho Park', 184, -1554, 5, -0.25, 0.62, 102, 67),
  view('san-marco', 'San Marco Square', 573, 2348, 8, 3.12, 0.64, 95, 70),
  view('ritz', 'Ritz Theatre & Museum', -663, -1100, 9, -2.48, 0.69, 132, 87),
  view('small', 'J.P. Small Stadium', -1427, -2388, 6, -0.78, 0.92, 232, 165),
  view('randolph', 'A. Philip Randolph Heritage Park', 1610, -1180, 5, -0.28, 0.83, 175, 118),
  view('centennial', 'Centennial Hall · EWU', -2379, -2108, 11, 0.28, 0.61, 118, 77),
  view('uf-lavilla', 'UF Jacksonville · LaVilla', -1031, -416, 20, 0.14, 0.58, 125, 92),
  view('ju', 'Jacksonville University', 5411, -2858, 9, 0.36, 0.59, 198, 103),
  view('unf', 'UNF Student Union', 14491, 5892, 12, -0.17, 0.59, 185, 116),
  view('regency', 'Regency Square Mall', 10472, 236, 9, -0.25, 0.61, 353, 181),
  view('fscj-downtown', 'FSCJ Downtown', 25, -1090, 8, 0.11, 0.69, 257, 148),
  view('fscj-kent', 'FSCJ Kent', -5678, 2756, 7, 0.39, 0.73, 235, 170),
  view('fscj-north', 'FSCJ North', -5571, -11550, 6, 0.28, 0.72, 256, 185),
  view('fscj-south', 'FSCJ South', 14484, 3675, 6, -0.27, 0.83, 148, 105),
  view('fscj-deerwood', 'FSCJ Deerwood Center', 10226, 11421, 6, -0.3, 0.68, 205, 141),
  view('airport', 'Jacksonville International Airport', -2440, -18478, 12, -1.33, 0.73, 538, 323),
  view('cecil', 'FSCJ Cecil Center', -22176, 8293, 6, 2.78, 0.71, 146, 98),
  view('beaches', 'Jacksonville Beach Pier', 26176, 3486, 5, 0.69, 0.6, 412, 178),
  view('beaches-town', 'Beaches Town Center', 25416, 34, 8, -0.39, 0.67, 251, 141),
]
export function sightView(w, sight) {
  const { y } = sight
  const { width, height } = w.fallback && sight.overview ? sight.overview : sight
  const { x, z } = sight.kind === 'vessel' && w.kismet?.visible ? w.kismet : sight
  const rotation = w.fallback ? -0.65 : sight.rotation
  const pitch = w.fallback ? 0.56 : sight.pitch
  const offset = y / Math.tan(pitch)
  const frameHeight = w.fallback && sight.kind === 'bridge' ? width * 0.55 : height
  const scale = Math.min(w.w / width, Math.max(w.h * 0.62, w.h - 190) / frameHeight)
  return { x: x - Math.sin(rotation) * offset, z: z - Math.cos(rotation) * offset, rotation, pitch, scale }
}
