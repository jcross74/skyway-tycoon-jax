// Locations in Jacksonville map metres, matched to the mapped building outlines
// and shoreline. A site without a draw function reuses a district model.
// Local +z faces the primary entrance. See STATION-GUIDE.md for venue references.
const cream = 0xffecc5, white = 0xfffbee, clay = 0xb75937, gold = 0xffbd42, red = 0xc23d31
const teal = 0x107c79, glass = 0x366783, blue = 0x538eaa, navy = 0x153853, stone = 0xd7bc96
const grass = 0x84bd60, green = 0x2d8050, metal = 0x879da6, aqua = 0x49b3b8
const pi = Math.PI

function place(name, x, z, w, d, h, angle = 0, draw, r) {
  return { name, x, z, w, d, h, angle, draw, r }
}

// The fourteen-column portico and the tall waiting room at Union Terminal.
// https://sah-archipedia.org/buildings/FL-01-031-0028
function union({ box, disk, block, sign, palm }) {
  box(33, -2, 108, 69, 0, 14, stone)
  box(33, -2, 110, 71, 14, 15, cream)
  for (let x = -15; x < 88; x += 11) {
    box(x, -2, 5, 59, 15, 15.6, metal)
    box(x, 33, 7, 2, 2, 10, glass)
  }
  box(-46, -1, 56, 70, 0, 26, cream)
  box(-46, 34, 52, 1, 2, 20, navy)
  block(58, 73, 26, 30, 0x8e7663, { x: -46, z: -1, scale: .76 })
  for (const side of [-1, 1]) {
    box(-46 + side * 32, 7, 12, 64, 0, 17, stone)
    box(-46 + side * 32, 7, 13, 65, 16, 17, cream)
  }
  for (let i = 0; i < 4; i++) box(-46, 40, 59 - 2 * i, 19 - 2 * i, i * .5, .5 + i * .5, cream)
  for (let i = 0; i < 14; i++) {
    const x = -72 + i * 4
    disk(x, 41, 1.03, 2, 20, cream, 9)
    box(x, 41, 2.8, 2.8, 19, 20, white)
    box(x, 34.6, .32, .7, 2, 20, gold)
  }
  box(-46, 38, 57, 11, 20, 23, stone)
  box(-46, 38, 59, 13, 23, 24, white)
  sign('PRIME OSBORN', -46, 21.55, 43.6, 26, 2.65, 0, navy)
  for (const x of [-84, -8, 14, 52, 83]) palm(x, 41, 0, 9)
}

function terminal({ bus, box, beam, facade, sign }) {
  box(0, 0, 60, 34, 0, .22, 0x9aa59d)
  facade(51, 14, .22, 10, 2, glass, white, { z: -8, bevel: 3 })
  for (const x of [-14, 14]) bus(x, 8, 'JRTC', teal)
  for (let x = -27; x <= 27; x += 9) {
    beam([x, 10, -5], [x, 12.7, 4], 9.1, .55, white)
    beam([x, 12.7, 4], [x, 9, 11], 9.1, .55, 0x9ac9d8)
    beam([x, .2, 1], [x, 12.7, 4], .6, .6, navy)
  }
  sign('LAVILLA', 0, 8.7, 11.1, 19, 2.9, 0, white, teal)
}

function reserve({ box, sign, palm, block }) {
  block(125, 42, 0, 15, stone, { x: 18, bevel: 2 })
  box(18, 0, 126, 43, 15, 16, cream)
  box(-46, 0, 56, 55, 0, 20, 0xcdb494)
  for (const y of [4, 10, 15]) {
    box(-46, 0, 56.2, 55.5, y, y + 2.5, glass)
    box(21, 0, 74, 42.3, y - 3, y - 1.5, glass)
  }
  for (let x = -73; x <= -18; x += 5) box(x, 0, 1.4, 56, 0, 20, cream)
  box(-46, 0, 58, 57, 20, 21, cream)
  box(-49, 4, 33, 23, 21, 24, metal)
  box(0, 24, 32, 9, 0, 8, navy)
  box(0, 25, 34, 11, 8, 9, cream)
  sign('FEDERAL RESERVE BANK', 0, 6, 28.6, 28, 3.1, 0, white)
  for (const x of [-27, 23, 45, 68]) palm(x, 29, 0, 8)
}

function performingArts({ box, disk, terrace, sign, palm }) {
  // Two auditoriums with different fly towers share the river-facing lobby.
  box(0, -2, 142, 49, 0, 17, cream)
  for (const x of [-40, 38]) {
    box(x, -3, 52, 42, 17, 24, stone)
    box(x, -11, 34, 25, 24, x < 0 ? 34 : 29, 0xe7c7a5)
    for (let i = -3; i <= 3; i++) box(x + i * 6, 14, 1, 8, 24, 25, white)
  }
  terrace(-14, 20, 72, 48, 23, 0, 0, 13, blue)
  for (const y of [1, 7, 13]) terrace(-14, 20, 76, 52, 25, 0, y, 1.25, white)
  for (let i = -9; i <= 9; i++) {
    const a = i * .16
    disk(-14 + 37 * Math.sin(a), 20 + 25 * Math.cos(a), .76, 0, 14, white, 6)
  }
  box(39, 24, 49, 5, 2, 15, glass)
  box(39, 25, 53, 8, 15, 16, white)
  sign('PERFORMING ARTS', 39, 12, 26.65, 40, 4.4, 0, cream, navy)
  for (const x of [-65, -54, 31, 52, 65]) palm(x, 30, 0, 9)
}

// Klutho's St. James Building, with cream terra-cotta piers and glazed atrium.
function cityHall({ box, sign, block }) {
  box(0, 0, 86, 54, 0, 21, 0xc79069)
  for (const y of [1, 7, 12, 17]) box(0, 0, 86.5, 54.5, y, y + 3.5, glass)
  for (let x = -42; x <= 42; x += 7) {
    box(x, 0, 1.8, 56, 0, 23, cream)
    box(x, 0, 3.1, 57, 21, 23.6, stone)
  }
  for (let z = -24; z <= 24; z += 8) box(0, z, 88, 2, 0, 22, cream)
  box(0, 0, 90, 58, 21, 22.2, cream)
  block(34, 32, 22, 28, 0x7fb1ba, { bevel: 8, scale: .45 })
  box(0, 29, 27, 5, 5, 6.5, teal)
  sign('CITY HALL', 0, 8, 28.4, 18, 2.8, 0, navy, cream)
}

function publicLibrary({ box, facade, sign, disk }) {
  // The opening at the northwest corner belongs to MOCA, next door.
  facade(53, 79, 0, 22, 4, glass, stone, { z: -12 })
  box(-16, -9, 18, 45, 22.4, 25, 0xba7e55)
  box(17, -9, 18, 45, 22.4, 25, 0xba7e55)
  box(0, 28, 55, 3, 16, 22, cream)
  for (let x = -24; x <= 24; x += 6) disk(x, 29, 1.1, 0, 19, cream, 8)
  box(0, 29, 57, 6, 21, 22.8, white)
  sign('MAIN LIBRARY', 0, 19, 30.25, 30, 3.6, 0, navy)
  // The library's bronze owl watches the plaza from its stepped pedestal.
  box(14, 36, 4.8, 4.8, 0, 1.4, stone)
  disk(14, 36, 1.6, 1.4, 4.7, teal, 7)
  for (const x of [13.25, 14.75]) {
    disk(x, 36, .68, 4.65, 5.3, teal, 6)
    box(x, 37.4, .66, .38, 3.65, 4.23, gold)
  }
}

function moca({ box, sign, facade }) {
  facade(27, 24, 0, 24, 5, navy, white, { band: .48 })
  for (let x = -12; x <= 12; x += 4) box(x, 0, .8, 25, 0, 24, white)
  box(0, 14, 19, 4, 4, 5, red)
  box(-9, 13.2, 5, 1, 5, 21, red)
  sign('MOCA', 0, 18.7, 13.9, 21, 5.4, 0, white, navy)
}

function treatyOak({ terrace, disk, beam, sign, walk }) {
  terrace(0, 0, 85, 65, 21, 0, 0, .23, grass)
  // The sprawling limbs dip toward the earth, with a low timber walk around them.
  disk(0, 0, 2.2, 0, 6, 0x6b4938, 9)
  for (let i = 0; i < 14; i++) {
    const a = i * pi / 7, x = Math.cos(a), z = Math.sin(a), h = 9 + (i % 4) * 1.5
    beam([0, 5, 0], [x * 11, 2.5, z * 11], 1.7, 1.3, 0x6b4938)
    beam([x * 11, 2.5, z * 11], [x * 21, h, z * 21], .9, .9, 0x755843)
    disk(x * 18, z * 18, 8, h - 2, h + 1, [green, 0x4d984c, 0x73a945][i % 3], 8)
    walk(x * 28, z * 28, 28 * Math.cos(a + pi / 7), 28 * Math.sin(a + pi / 7), 3, .61, 0xb7895b)
  }
  disk(0, 0, 15, 11, 15, green, 12)
  disk(0, 0, 10, 15, 17, 0x6caa50, 9)
  sign('TREATY OAK', 0, 2, 30, 10, 2, 0, cream, teal)
}


function garage({ box, sign, beam }) {
  for (let floor = 0; floor < 6; floor++) {
    const y = floor * 3.6
    box(0, 0, 63, 118, y, y + 1.3, cream)
    if (floor < 5) beam([-18, y + .6, 25], [-18, y + 4.2, -25], 8, .48, stone)
  }
  for (const x of [-29, 0, 29]) for (let z = -57; z <= 57; z += 19) box(x, z, 2, 2, 0, 19, stone)
  for (const x of [-20, 0, 20]) for (let i = -6; i <= 6; i++) {
    box(x, i * 8, 12, .24, 19.3, 19.4, white)
    if ((i + x) % 3) box(x, i * 8 + 3, 5, 2.4, 19.32, 21, [navy, white, red][Math.abs(i) % 3])
  }
  box(-24, 55, 12, 11, 0, 25, teal)
  sign('P', -24, 20, 60.6, 8, 8, 0, white)
  sign('KINGS AVENUE', 8, 15, 59.1, 24, 4, 0, white, navy)
}

function hotel({ facade, box, terrace, palm, sign, disk }) {
  box(0, 0, 95, 53, 0, 6, stone)
  facade(87, 23, 6, 29, 5, blue, white, { z: -13, band: .45 })
  facade(26, 39, 6, 29, 5, glass, cream, { x: -32, z: 7, band: .45 })
  for (let i = -40; i <= 40; i += 8) box(i, -13, 1, 25, 6, 30, cream)
  terrace(10, 11, 40, 19, 8, 0, 6, .5, white)
  terrace(10, 11, 34, 16, 7, 0, 6.5, .13, 0x2dcde4)
  for (const x of [-15, 35]) palm(x, 11, 6, 9)
  box(-30, 30, 30, 13, 5, 6, white)
  for (const x of [-41, -20]) disk(x, 34, .63, 0, 5, stone)
  sign('SOUTHBANK HOTEL', 6, 25.7, -.29, 41, 4.8, 0, white, teal)
}

function wolfson({ box, facade, sign, terrace }) {
  // Glass inpatient wing, children's colour ribbon and a curved drop-off.
  facade(76, 42, 0, 38, 7, 0x297a8c, cream, { bevel: 5, band: .16, mullions: true })
  box(0, -12, 81, 22, 0, 42, stone)
  box(0, -12, 83, 24, 41, 43, white)
  box(17, -12, 33, 13, 43, 46, metal)
  const colors = [teal, 0x71b243, gold, 0xe97832, 0xd94c48]
  for (let i = 0; i < 5; i++) box(16 + i * 3.4, 22, 2, 3, 2, 37 - i * 2, colors[i])
  terrace(-7, 23, 33, 16, 7, 0, 5, 1, white)
  box(-8, 22, 22, 3, 0, 5, navy)
  sign('WOLFSON CHILDREN’S', -10, 13, 22.13, 41, 4.4, 0, white, teal)
}

function cancerCenter({ box, facade, sign, terrace }) {
  facade(71, 46, 0, 13, 3, glass, stone, { bevel: 3 })
  facade(65, 33, 13, 45, 6, blue, white, { z: -6, bevel: 4, band: .17 })
  box(0, -16, 58, 12, 45, 49, metal)
  for (let i = -4; i <= 4; i++) {
    const z = 11 + Math.cos(i / 3) * 4
    box(i * 6.6, z, 6.6, 8, 13, 45, i % 2 ? 0x468a9e : 0x58a2ab)
    box(i * 6.6 + 3, z + 4, .6, 1, 13, 45.5, white)
  }
  for (const y of [12, 29, 45]) terrace(0, 12, 68, 16, 7, 0, y, .85, cream)
  box(0, 25, 44, 9, 5, 6, white)
  sign('BAPTIST MD ANDERSON', 0, 10, 23.4, 44, 4, 0, white, 0x872433)
}

function southside({ court, tree, walk, box }) {
  // The west pair of tennis courts, clear of the library station and stairs.
  box(0, 0, 28, 33, 0, .2, grass)
  for (const x of [-6.6, 6.6]) court(x, -3, 12.3, 24)
  walk(-14, 11, 14, 11, 2.5)
  for (const x of [-10, 0, 10]) tree(x, 14, 6)
}

function jackRabbits({ box, beam, disk, sign }) {
  box(0, 0, 15, 14, 0, 5.4, 0xad8b78)
  box(0, 0, 15.2, 14.1, 5.4, 5.8, cream)
  box(0, 7, 15, .4, 0, 6.8, navy)
  for (const x of [-4, 4]) box(x, 7.3, 2.5, .2, 0, 3, red)
  beam([-7.5, 3.7, 7.8], [7.5, 3.7, 7.8], 2, .32, gold)
  sign('JACK RABBITS', 0, 5.28, 7.27, 13.6, 2.4, 0, cream)
  for (const x of [-6, -2, 2, 6]) disk(x, 8.5, .12, 0, 3.7, navy, 5)
}

// The museum ship lies perpendicular to the Northbank. Taper the hull down
// to its waterline. The two stacks, lattice mast and deck mounts read in silhouette.
function orleck({ point, wall, cap, box, beam, disk, sign }) {
  const steel = 0x95a4aa, deck = 0x566879, hull = 0x697e89
  const outline = (w, y) => [[0,59],[4,44],[6.5,25],[6.5,-35],[5,-54],[3,-59],[-3,-59],[-5,-54],[-6.5,-35],[-6.5,25],[-4,44]]
    .reverse().map(([x,z]) => point(x*w, y + (z > 25 ? (z-25)*.061 : 0), z))
  wall(outline(.81, -.8), outline(1, 4.4), hull)
  cap(outline(1, 4.4), deck)
  box(0, -3, 11, 61, 4.4, 7, steel)
  box(0, 15, 9, 14, 7, 10, steel)
  box(0, 15, 9.4, 13, 10, 12, navy)
  box(0, 15, 10.8, 14, 12, 12.6, steel)
  for (const z of [1, -15]) {
    disk(0,z,2.4,7,15,steel,10)
    disk(0,z,2.44,15,16,navy,10)
    disk(0,z,1.94,16,16.04,deck,10)
  }
  for (const side of [-1,1]) {
    beam([side * 4,7,8],[0,24,8],.48,.48,steel)
    beam([0,24,8],[side * 4,7,5],.46,.46,steel)
    box(side * 5.4, -6, 1.6, 8, 7, 9, cream)
    sign('886', side * 6.53, 3, 21, 6, 2.4, side * pi / 2, white)
  }
  for (const h of [16, 20, 23]) box(0, 8, 13 - (h-16), .64, h, h + .45, navy)
  box(0, 8, .52, .52, 17, 28, metal)
  disk(0,8,1.85,24,24.8,white,8)
  for (const z of [33,-43]) {
    const y = z > 0 ? 5.4 : 4.4
    disk(0,z,3.2,y-.7,y+1,deck,10)
    box(0,z,5,5,y+1,y+4,steel)
    for (const x of [-1,1]) beam([x,y+3,z],[x,y+5,z+Math.sign(z)*9],.46,.46,steel)
  }
  box(-13, -32, 4, 80, 0, 1.7, stone)
  beam([-13,1.7,-6],[-6,4.6,4],2,.45,white)
  beam([-13,1.7,-37],[-6,4.6,-28],2,.45,white)
  for (let z = -68; z <= 8; z += 10) disk(-14.4,z,.42,1.7,3,navy,6)
}

function metropolitan({ walk, box, tree, palm, block, beam }) {
  box(0, 0, 111, 100, 0, .18, grass)
  for (const side of [-1,1]) {
    walk(-43, side * 38, 43, side * 38, 5)
    walk(side * 43, -40, side * 43, 40, 5)
    for (let x = -46; x <= 46; x += 16) palm(x, side * 45, 0, 7 + Math.cos(x) * 2)
    for (const z of [-24,0,24]) {
      const x = side * 33
      for (const dx of [-4,4]) box(x+dx,z,.5,6,.2,3.5,cream)
      block(11,9,3.5,6,teal,{ x, z, scale:.18 })
      tree(x - side * 15,z-7,12)
    }
  }
  beam([-48,.4,43],[48,.4,43],3,.4,stone)
}

function checkerboard({ box, disk, tree }) {
  box(0,0,26,25,0,.26,grass)
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++)
    box(col * 1.48 - 5.18, row * 1.48 - 5.18, 1.48, 1.48, .26, .45, (col + row) % 2 ? clay : cream)
  for (const x of [-9,9]) {
    for (const z of [-5,5]) {
      disk(x,z,.33,.2,1,navy,6)
      box(x,z,2,2,1,1.24,stone)
      for (const dz of [-1.46,1.46]) box(x,z+dz,1.7,.56,.2,.74,clay)
    }
    tree(x,9,7)
    tree(x,-9,7)
  }
}

function trail({ walk, box, sign }) {
  walk(0,-21,0,21,5,.35,teal)
  for (let z = -19; z < 21; z += 5) box(0,z,.14,2,.43,.47,cream)
  box(-3,9,1,1,0,5.6,green)
  box(3,9,1,1,0,5.6,green)
  box(0,9,9,1,4,6,teal)
  sign('EMERALD TRAIL', 0,5,9.54,8,1.6,0,cream)
}

// The shotgun house and projecting stage form the park's Megaphone.
function lift({ box, beam, palm, walk, sign }) {
  box(0,0,26,58,0,.22,grass)
  for (const x of [-11,11]) walk(x,-28,x,28,2.7)
  for (const x of [-7,0,7]) for (const z of [-24,-17]) palm(x,z,0,8)
  box(0,11,18,6,.22,6.6,clay)
  for (const side of [-1,1]) beam([0,6.6,11+side*4],[0,9,11],20,.48,metal)
  for (let x = -8; x <= 8; x += 4) {
    box(x,7.9,1.4,.4,1.6,5,navy)
    beam([x,6,8],[x*1.23,7.6,2],.4,.36,cream)
  }
  for (let i = 0; i < 4; i++) box(0,5,21-i,11-i,i*.34,.34+i*.34,stone)
  box(0,20,20,1,.22,2.8,cream)
  sign('LIFT EV’RY VOICE AND SING',0,1.65,20.54,19,2.1,0,navy)
}


// Tilt-up wave panels at the back of the band shell and a cantilevered lip.
// https://tilt-up.org/projects/profile/?id=1209
function seaWalk({ box, beam, sign, palm, walk }) {
  box(0,30,52,57,0,.21,grass)
  box(0,0,34,19,0,2,stone)
  box(0,-6,28,6,2,11,blue)
  for (let x = -16; x <= 16; x += 2) {
    const h = 12 + Math.cos(x * .22) * 2
    box(x,-8,2.1,1,2,h,cream)
    beam([x,h,-8],[x,h+1.1,10],2.08,.6,teal)
    box(x,10,2.12,.45,h+.55,h+1.4,cream)
  }
  for (const side of [-1,1]) {
    box(15*side,0,2,17,2,10,cream)
    box(13*side,7,2,2,2,9,navy)
    walk(side*21,8,side*21,59,3)
    for (const z of [13,26,39,52]) palm(side*24,z,0,8)
  }
  sign('SEAWALK',0,7,-2.95,19,3.3,0,white,teal)
}

function museum({ hall, box, beam, disk, sign }) {
  hall(0,-1,18,28,10,'BEACHES MUSEUM',navy,cream)
  for (const side of [-1,1]) beam([side*10,10,-1],[0,14,-1],30,.46,teal)
  // Black cab, boiler, stack and the red wheels of locomotive No. 7.
  box(0,18,14,3,0,.32,metal)
  box(0,18,11,2.4,.9,1.7,navy)
  box(-3.5,18,4,3,1.7,4.8,navy)
  box(-3.5,18,4.6,3.4,4.8,5.1,red)
  box(-3.5,19.53,2,.15,2.46,4.22,blue)
  beam([-1.5,2.6,18],[5.2,2.6,18],2.4,2.2,navy)
  disk(4,18,.62,3.7,5.2,navy,8)
  disk(4,18,.79,5.2,5.5,gold,8)
  for (const side of [-1,1]) {
    for (const x of [-4,-1.6,.8,3.2]) box(x,18+side*1.29,1.6,.3,.31,1.88,red)
    box(0,18+side*1.5,9,.17,1,1.25,cream)
  }
  sign('7',0,2.66,19.3,1,1,0,gold)
}

function jarboe({ court, box, terrace, block, walk, tree }) {
  box(0,0,146,85,0,.22,grass)
  terrace(-17,0,81,52,25,0,.24,.14,cream)
  terrace(-17,0,74,45,22,0,.39,.09,aqua)
  for (const z of [-19,19]) for (const x of [40,60]) court(x,z,17,32)
  for (const z of [-31,31]) {
    walk(-66,z,30,z,3)
    for (let x = -62; x <= 20; x += 14) tree(x,z*1.22,8)
  }
  walk(-66,-31,-66,31,3)
  walk(30,-31,30,31,3)
  for (const x of [-24,-16]) for (const z of [-32,-26]) box(x,z,.45,.45,0,4,cream)
  block(12,10,4,7,red,{x:-20,z:-29,scale:.13})
}

function davis({ box, beam, palm, sign, block, both }) {
  for (const side of both) {
    for (let x = -23; x < 28; x += 8) {
      block(9,8,0,1.8 + Math.cos(x),0xc1b66c,{x,z:side*7,scale:.45})
      box(x,side*2,.23,.23,0,2.4,stone)
    }
    beam([-23,2.38,side*2],[25,2.38,side*2],.25,.19,cream)
    palm(-33,side*7,0,9)
    beam([-30,1,side*2],[29,1,side*2],.13,.16,stone)
  }
  box(0,0,61,4,0,1.12,stone)
  for (const side of both) beam([side*30,1,0],[side*40,.25,0],4,.45,stone)
  box(-32,3,.35,.35,0,4,navy)
  sign('DAVIS ST',-32,3.2,3.22,6,1.6,0,white,teal)
}

const hotelAtShipyards = place('Four Seasons Hotel',1894,473,158,110,80,.274)
export const core = {
  lavilla: [
    place('Prime Osborn Convention Center',-1169,-304,186,104,30,pi+.25,union,83),
    place('Regional bus terminal',-1214,-541,64,36,13,.25,terminal),
  ],
  jefferson: [
    place('Federal Reserve Bank',-886,-216,168,72,24,pi+.295,reserve,66),
    place('Duval County Courthouse',-321,-562,184,147,65,.25),
  ],
  central: [
    place('Center for the Performing Arts',-228,-3,146,96,34,0,performingArts,73),
    place('Riverfront Plaza',-40,4,209,129,15),
    place('Northbank Riverwalk',-33,57,188,22,8,.08),
  ],
  johnson: [
    place('City Hall',91,-562,92,60,28,.25,cityHall,42),
    place('Main Library',203,-442,59,108,26,pi/2+.25,publicLibrary,50),
    place('Museum of Contemporary Art',155,-475,30,33,25,pi/2+.25,moca),
  ],
  rosa: [
    place('Rosa Parks Transit Station',43,-928,26,26,6,.25,({bus}) => {
      bus(0,-6,'ROSA PARKS',teal)
      bus(0,6,'DOWNTOWN',blue)
    },30),
    place('FSCJ Downtown',25,-1090,225,126,22,.246),
  ],
  sanmarco: [
    place('Friendship Fountain',18,553,78,78,32),
    place('Southbank Riverwalk',7,511,174,14,5,-.08),
  ],
  riverplace: [
    place('Riverplace Tower',314,628,71,70,185,.085),
    place('Treaty Oak Park',184,910,88,70,17,0,treatyOak,38),
  ],
  kings: [
    place('Kings Avenue Park and Ride',708,1369,68,126,25,pi,garage,54),
    place('Southbank Hotel',693,864,99,78,31,0,hotel),
  ],
  baptist: [
    place('Wolfson Children’s Hospital',-262,1020,87,69,46,-pi/2,wolfson,58),
    place('Baptist MD Anderson Cancer Center',-136,1330,78,62,49,-pi/2,cancerCenter,54),
  ],
  library: [
    place('Southside Park',535,1711,28,34,7,0,southside,23),
    place('Jack Rabbits',488,1681,16,18,7,-pi/2,jackRabbits,9),
  ],
  square: [
    place('San Marco Theatre',572,2369,32,47,18,-2.81),
    place('Three Lions Fountain',558,2307,27,27,6,pi),
  ],
  florida: [
    place('Decca Live',615,-60,21,37,14,.245),
    place('SIP on the Rooftop',615,-60,23,36,19,.245),
  ],
  shipyards: [place('Jacksonville Naval Museum · USS Orleck',898,226,38,147,28,.25,orleck,32)],
  arena: [
    // St. Andrew’s, including the red brick steeple, in arenaDistrict.js.
    place('Jacksonville History Center',1609,-125,31,27,22,.267),
    place('VyStar Ballpark',1650,-25,186,205,40,.267),
  ],
  eastbay: [
    hotelAtShipyards,
    place('One Tower Court',1792,397,78,63,49,.274),
    place('Metropolitan Park',2090,545,120,108,13,.274,metropolitan,64),
  ],
  stadium: [place('Daily’s Place',2121,333,155,163,45,.27),hotelAtShipyards],
  randolph: [
    place('Buster Ford Checkerboard Park',1639,-719,27,29,8,0,checkerboard,16),
    place('A. Philip Randolph Heritage Park',1610,-1180,110,100,12,-.02),
  ],
  'uf-lavilla': [
    place('Emerald Trail',-990,-496,10,42,6,.14,trail,6),
    place('Lift Ev’ry Voice and Sing Park',-970,-573,27,61,10,.25,lift,27),
  ],
  beaches: [
    place('Jacksonville Beach Boardwalk',26000,3605,53,143,9,-.172),
    place('Seawalk Pavilion',26002,3819,58,125,17,-.18,seaWalk,38),
    place('Beaches Museum',25691,4030,23,44,15,pi-.15,museum,17),
  ],
  neptune: [
    place('Jarboe Park',25108,1048,150,89,9,-.07,jarboe,64),
    place('Davis Street beach access',25692,1422,82,26,10,-.02,davis,14),
  ],
  'beaches-town': [
    place('Oceanfront',25501,38,73,101,13,-.117),
    place('Lemon Bar',25481,114,25,22,7,-.133),
  ],
}

