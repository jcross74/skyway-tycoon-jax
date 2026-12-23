// Jacksonville's east and southeast approaches. Projected metres follow the
// source footprints in geo.json. Addresses and campus maps are in STATION-GUIDE.md.
// Local +z is the public face of each building. Route numbers denote the
// transfer at the platform, never the far end of a bus ride.
const cream = 0xffefd1, sand = 0xe6ba80, brick = 0xb05a43, clay = 0xd77348
const glass = 0x38758d, navy = 0x204764, teal = 0x11888d, blue = 0x196cac
const zinc = 0xb6c5c3, gold = 0xffbe3b, white = 0xfffbea, red = 0xc63e36, lawn = 0x79b963
const pi = Math.PI

function stop(name, x, z, angle, label, color) {
  return { name, x, z, angle, w: 26, d: 11, h: 6, draw: k => k.bus(0, 0, label, color) }
}

// An island with paired rows of parking stalls and intermittent cars.
function parking({ box, disk, lamp }, x, z, n, seed) {
  box(x, z, 3.4 * n + 6, 16, 0, .22, 0x738991)
  for (let i = 0; i <= n; i++) {
    const u = x + 3.4 * (i - n / 2)
    box(u, z, .16, 12, .23, .27, cream)
    if (i === n) continue
    for (const s of [-1, 1]) {
      const variant = (i * 7 + 11 * seed + s * 2) % 9
      if (variant > 4) continue
      const car = [navy, white, red, zinc, teal][variant]
      box(u + 1.7, z + 3.1 * s, 2.1, 4.7, .28, 1.22, car)
      box(u + 1.7, z + 3.1 * s, 2, 3.4, 1.22, 1.88, navy)
      box(u + 1.7, z + 3.1 * s, 2, 2.5, 1.88, 2, car)
    }
  }
  box(x, z, n * 3.4, .14, .24, .27, cream)
  for (const s of [-1, 1]) {
    const u = x + s * (1.7 * n + 1.5)
    disk(u, z, .28, .2, 7, navy, 6)
    box(u, z, 1, 4, 7, 7.5, white)
    lamp(u, 6.8, z, 0xffda8b)
  }
}

function lotA(k) {
  parking(k, 0, -11, 18, 1)
  parking(k, 0, 11, 18, 2)
  // Teal tailgate tents and a lettered gate.
  for (const x of [-24, -16, -8]) {
    for (const d of k.both) for (const e of k.both) k.box(x + d * 3, 11 + e * 3, .16, .16, .3, 3.7, cream)
    k.block(7.5, 7.5, 3.6, 5.8, x === -16 ? teal : navy, { x, z: 11, scale: .06 })
  }
  for (const x of [24, 30]) k.box(x, 16, .48, .48, 0, 9, navy)
  k.box(27, 16, 10, .7, 4, 10, teal)
  k.sign('LOT A', 27, 7, 16.5, 9, 4, 0, white)
}

function college(k) {
  // Industrial metal screens, brick bays and open steel trusses.
  // https://www.elmplan.com/college-park
  k.hall(0, -7, 103, 47, 10, '', brick, cream)
  for (let i = -5; i <= 5; i++) {
    const x = i * 9
    k.box(x, 23, .55, .55, 0, 10, navy)
    for (const [dx, y] of [[-4, 7.5], [4, 7.5]]) k.beam([x + dx, y, 23], [x, 10, 23], .43, .4, navy)
    k.beam([x, 8.3, 15], [x, 10, 23], .37, .43, navy)
  }
  k.box(0, 23, 99, .55, 7.25, 7.86, navy)
  k.box(0, 23, 99, .64, 9.8, 10.25, navy)
  k.box(0, 15, 46, 4, 8.7, 16.4, brick)
  k.sign('COLLEGE PARK', 0, 12.6, 17.2, 43, 5.35, 0, white)
  for (const x of [-44, -24, 24, 44]) k.palm(x, 29, .1, 10)
}

function crossroads(k) {
  // Roadside marker and small-town storefronts on the southwest corner.
  k.shops(5, -7, 33, 15, 'ARLINGTON', brick)
  k.box(0, 8, 46, 13, 0, .26, cream)
  for (const x of [-4, 7, 18]) k.tree(x, 9, 8)
  k.disk(-16, 10, .42, 0, 6, navy, 8)
  k.box(-16, 10, 8.3, .5, 3, 8.4, 0xc69846)
  k.box(-16, 10, 7.9, .6, 3.25, 8.15, 0x215d50)
  k.sign('CROSSROADS', -16, 6.85, 10.42, 7.5, 1.58, 0, cream)
  for (let i = 0; i < 4; i++) k.box(-16, 10.34, 6.1 - i * .35, .05, 5.3 - i * .43, 5.44 - i * .43, sand)
}

function church(k) {
  k.box(0, 1, 45, 48, 0, .32, cream)
  k.box(0, -2, 34, 32, .32, 8.5, brick)
  for (const s of k.both) {
    k.beam([0, 18, -2], [s * 19, 8, -2], 36, 1, zinc)
    k.beam([0, 18, 16], [s * 19, 8, 16], 1.2, 1.4, white)
    for (let i = -2; i <= 2; i++) k.box(s * 17, 6 * i, .7, 2, 1.1, 7.6, glass)
  }
  for (let i = -7; i <= 7; i++) {
    k.box(i * 2, 14, 1.84, .44, .34, 16.7 - Math.abs(i), i % 2 ? glass : 0x76a2a4)
    k.box(i * 2, -18, 2, .6, 8.4, 17.5 - Math.abs(i), brick)
  }
  k.box(0, 15, 1, .8, 7, 15, cream)
  k.box(0, 15, 6, .8, 11.5, 12.4, cream)
  k.box(0, 16, 16, 5, 4.9, 5.6, cream)
  k.sign('CHRIST THE KING', 0, 3.5, 14.36, 14, 2.4, 0, white, brick)
  k.box(-16, 15, 6, 6, .3, 17, sand)
  for (const i of [-1, 1]) k.box(-16 + i * 2.4, 15, 1, 5, 17, 22, cream)
  k.block(7, 7, 22, 26, teal, { x: -16, z: 15, scale: .04 })
}

function school(k) {
  k.hall(0, -22, 108, 34, 13, 'DOUGLAS ANDERSON', brick, sand)
  k.hall(-36, 21, 32, 42, 9, 'ARTS', navy, brick)
  // Betsy Lovett amphitheater and folded metal shade canopy.
  // https://www.duvalschools.org/article/2404036
  k.box(13, 6, 26, 10, 0, 1.6, sand)
  for (let i = 0; i < 5; i++) k.box(13, 14 + 3 * i, 27 + 2 * i, 3, .1, .6 + .6 * i, i % 2 ? cream : brick)
  for (const x of [-4, 30]) k.beam([x, 0, 3], [x, 14, 12], 1.2, 1.2, navy)
  for (const s of k.both) k.beam([13, 11, 11], [13, 14.4, 11 + s * 12], 39, .65, 0x77a8ab)
  for (const x of [-8, 2, 24, 34]) k.tree(x, 38, 8)
}

function retail(label, accent, wall) {
  return k => {
    k.box(0, -9, 130, 79, 0, 10.5, wall)
    k.box(0, -9, 131, 80, 10.5, 11.15, cream)
    k.box(0, -9, 128, 77, 11.15, 11.4, zinc)
    for (let i = -3; i <= 3; i++) {
      k.box(17 * i, -16, 9, 6, 11.4, 13, white)
      for (const d of [-2, 2]) k.disk(i * 17 + d, -16, 1.45, 13, 13.22, navy, 8)
      k.box(i * 17, 31, 1.5, 1.3, .1, 11, cream)
    }
    for (const x of [-35, 35]) {
      k.box(x, 33, 20, 7, 0, 7, glass)
      k.box(x, 36, 24, 5, 6.6, 7.7, accent)
      for (const d of [-7, 0, 7]) k.box(x + d, 36.6, .64, .6, .1, 6.6, cream)
    }
    if (label === 'TARGET') {
      k.terrace(0, 29, 43, 22, 10, 0, .2, 14, accent)
      k.terrace(0, 29, 44, 23, 10, 0, 14.2, 1.1, cream)
      k.sign(label, 0, 8.8, 40.12, 9.5, 9.5, 0, white)
      for (const side of k.both) {
        for (let i = 0; i < 5; i++) {
          const x = side * (22 + 6 * i)
          k.disk(x, 41, .92, .1, 1.12, accent, 10)
          k.disk(x, 41, .68, 1.12, 1.68, accent, 10)
        }
      }
    } else {
      k.box(0, 31, 44, 4, 0, 15.7, accent)
      k.sign(label, 0, 10, 33.16, 41, 9.2, 0, white)
      for (const x of [-52, -22, 22, 52]) k.box(x, 33, 2, 8, 0, 11.5, blue)
      for (let i = -5; i <= 5; i++) k.disk(9 * i, 41, .33, 0, 1.44, gold, 8)
    }
    parking(k, 0, 52, 26, 2)
  }
}

function redwire(k) {
  k.facade(86, 44, 0, 17.4, 4, glass, cream, { bevel: 3 })
  k.box(0, 23, 23, 8, .2, 19, brick)
  k.box(0, 27, 16, 1.4, .2, 12, navy)
  for (const x of [-11, 11]) k.box(x, 27, 1.2, 1.3, 0, 19, cream)
  k.sign('REDWIRE', 0, 15, 27.2, 19, 4.4, 0, white)
  k.box(0, 28, 24, 9, 5.8, 6.4, cream)
  for (const x of [-26, 26]) {
    k.box(x, 0, 16, 12, 17.4, 19.4, zinc)
    k.palm(x, 29, 0, 10)
  }
}

function wilson(k) {
  // The theatre fly tower rises behind the two-story glass lobby.
  // https://www.fscj.edu/campuses/south-campus/wilson-center
  k.box(0, -10, 54, 48, 0, 12, sand)
  k.box(0, -10, 55, 49, 12, 12.8, cream)
  k.box(-6, -21, 33, 19, 12.8, 24, brick)
  k.box(-6, -21, 34, 20, 24, 24.9, cream)
  for (let i = -4; i <= 4; i++) k.box(-6 + i * 3.4, -11.4, .7, .8, 12.8, 23.7, clay)
  k.terrace(0, 14, 60, 31, 9, 0, 0, 10, glass)
  for (const y of [4.8, 10]) k.terrace(0, 14, 61, 32, 9, 0, y, .7, cream)
  for (let i = -5; i <= 5; i++) k.box(i * 4, 29.5, .45, .57, 0, 10, zinc)
  k.box(0, 31, 39, 9, 4.8, 5.5, cream)
  k.sign('WILSON CENTER', 0, 7.8, 30, 34, 3.6, 0, cream, navy)
  for (const x of [-28, -21, 21, 28]) k.palm(x, 33, .2, 8.1)
}

function carpenter(k) {
  k.box(0, 0, 90, 65, 0, .32, cream)
  k.facade(80, 47, .32, 20, 4, 0x39637a, sand, { bevel: 1.3, band: .36 })
  for (let x = -38; x <= 38; x += 4) k.box(x, -1, 1.1, 48, .32, 20.4, sand)
  k.box(0, 22, 41, 10, .32, 20.9, glass)
  for (let i = -4; i <= 4; i++) k.box(4.6 * i, 27, .6, .7, .32, 20.9, zinc)
  k.box(0, 22, 42, 11, 20.9, 21.6, white)
  k.box(0, 26, 46, 10, 5.1, 5.8, white)
  k.sign('CARPENTER LIBRARY', 0, 16.3, 27.55, 37, 4.6, 0, white, navy)
  for (const x of [-26, 26]) {
    k.box(x, -6, 12, 18, 20, 21.8, zinc)
    for (const z of [-11, -1]) k.disk(x, z, 3.4, 21.8, 22.2, navy, 10)
    k.tree(x * 1.35, 28, 9)
  }
}

function midtown(k) {
  k.shops(0, -3, 64, 28, 'MIDTOWN PARKWAY', teal)
  // Covered restaurant terrace with cafe tables and alternating umbrellas.
  k.box(0, 16, 62, 11, 0, .34, sand)
  for (let i = -3; i <= 3; i++) {
    const x = i * 8
    k.disk(x, 16, .14, .34, 3.5, navy, 6)
    k.disk(x, 16, 1.3, 1, 1.23, white, 10)
    for (const s of k.both) k.box(x + 1.8 * s, 16, .84, 1, .34, .9, navy)
    k.block(4.7, 4.7, 3.16, 4.4, i % 2 ? clay : teal, { x, z: 16, scale: .1, bevel: 1.3 })
  }
  for (const x of [-29, 29]) k.palm(x, 18, .3, 10)
  k.box(-20, 0, 11, 10, 7.3, 13, cream)
  k.block(12, 11, 13, 17, clay, { x: -20, scale: .22 })
}

function penman(k) {
  k.terrace(0, 0, 47, 65, 5, 0, 0, .21, lawn)
  k.walk(-18, 23, 18, 23, 2)
  k.walk(0, 23, 0, -23, 2)
  k.box(-10, -7, 12, 20, .2, 4.5, cream)
  k.block(14, 22, 4.5, 7.8, teal, { x: -10, z: -7, scale: .4 })
  k.sign('PENMAN PARK', -10, 3.1, 3.12, 11, 1.7, 0, white, teal)
  for (const x of [-17, 16]) for (const z of [15, -25]) k.tree(x, z, 10)
  for (const z of [-11, -4, 3]) {
    k.box(10, z, 4, 1.6, .2, 1.25, brick)
    for (const side of k.both) k.box(10, z + side * 1.2, 4, .65, .2, .73, sand)
  }
}

// The Little League diamonds have a shared spectator area between home plates.
function wingate(k) {
  k.terrace(0, 0, 145, 146, 10, 0, 0, .28, lawn)
  for (const a of k.both) for (const b of k.both) {
    const p = (x, z, y) => [a * (x + 9), y, b * (z + 9)]
    const line = (x, z, u, v, y, w, h, c) => k.beam(p(x, z, y), p(u, v, y), w, h, c)
    k.disk(25 * a, 25 * b, 15, .28, .43, 0xc67d50)
    k.box(18 * a, 18 * b, 22, 22, .28, .45, 0xc67d50)
    k.box(18 * a, 18 * b, 14, 14, .45, .53, 0x519d4f)
    k.disk(18 * a, 18 * b, 2.3, .53, .61, 0xc67d50)
    for (const x of [9, 27]) for (const z of [9, 27]) k.box(x * a, z * b, 1.1, 1.1, .53, .68, white)
    line(0, 0, 54, 0, .53, .48, .08, white)
    line(0, 0, 0, 54, .53, .48, .08, white)
    line(-4, 5, 5, -4, 2.2, .44, 4, navy)
    for (let i = 0; i < 8; i++) {
      const t = i * pi / 16, u = (i + 1) * pi / 16
      const fence = [Math.cos(t) * 55, Math.sin(t) * 55, Math.cos(u) * 55, Math.sin(u) * 55]
      line(...fence, 1.4, .44, 2.25, 0x337c70)
      line(...fence, 2.65, .6, .26, gold)
    }
    for (const [x, z] of [[5, 44], [44, 5]]) {
      k.disk(x * a, z * b, .35, .2, 13, zinc, 6)
      k.box(x * a, z * b, 5, 1, 13, 14.3, 0xffe690)
      k.lamp(x * a, 13.8, z * b, 0xfff7dc)
    }
  }
  k.box(0, 0, 9, 9, .28, 4.6, cream)
  k.block(11, 11, 4.6, 7, teal, { scale: .1 })
}

function plaza(label, accent, trim, profile) {
  return k => {
    k.shops(0, -5, 78, 41, label, accent)
    k.box(0, 10, 37, 5, 8.95, 10, trim)
    if (profile === 'pavilions') {
      for (const side of k.both) {
        const x = 26 * side
        k.box(x, 3, 12, 14, 7.4, 10, trim)
        k.block(14, 16, 10, 14, accent, { x, z: 3, scale: .15 })
      }
    } else if (profile === 'crown') {
      for (const x of [-14, 0, 14]) {
        k.disk(x, 8, 3.5, 10, 11.2, trim)
        k.disk(x, 8, 3.2, 11.2, 12.3, accent)
        k.disk(x, 8, 2.4, 12.3, 13, accent)
        k.disk(x, 8, 1, 13, 14, trim)
      }
    } else if (profile === 'arcade') {
      k.box(0, 10, 29, 4, 10, 11.3, trim)
      k.box(0, 10, 20, 4, 11.3, 12.6, trim)
      for (let i = -2; i <= 2; i++) k.box(i * 3, 11.98, 1.4, .58, 10, 12.6, accent)
    } else {
      k.block(39, 6, 10, 13.4, accent, { z: 10, scale: .22 })
    }
    for (const x of [-35, -21, 21, 35]) k.palm(x, 21, .3, 9.5)
    for (const x of [-16, 16]) k.box(x, 12, 1.2, 1.2, 0, 9, trim)
  }
}

// The libraries use their existing campus buildings. Add the book drops,
// entrance canopies and lettering on those facades, not another building.
function library(k, x, z, covered = false) {
  k.box(x, z + 2, 14, 5.5, 4.4, 4.9, cream)
  for (const i of [-6, 6]) k.box(x + i, z + 3.8, .5, .5, .32, 4.5, navy)
  // At Deerwood the walkway roof extends beyond the library canopy.
  const front = z + (covered ? 6.55 : 4.6)
  const bottom = covered ? 5 : 4.3
  k.box(x, front, 14, .44, bottom, bottom + 2.35, teal)
  k.sign('LIBRARY', x, bottom + 1.18, front + .3, 13, 2.1, 0, white)
  k.box(x - 4.2, z + 2.6, 1.6, 1.2, .36, 1.86, navy)
  k.box(x - 4.2, z + 3.21, 1.1, .08, 1.41, 1.66, zinc)
}

export const east = {
  mathews: [
    { name: 'EverBank Stadium · Lot A', x: 2348, z: -28, w: 70, d: 40, h: 10, angle: .19, draw: lotA },
  ],
  university: [
    { name: 'College Park', x: 5557, z: -622, w: 108, d: 70, h: 17, angle: .68, draw: college },
  ],
  arlington: [
    { name: 'Arlington Crossroads', x: 5438, z: -942, w: 48, d: 31, h: 10, angle: pi + .13, draw: crossroads },
  ],
  ju: [
    { name: 'Swisher Theater', x: 5410, z: -2867, w: 46, d: 65, h: 25, angle: -.05 },
    { name: 'Terry Concert Hall', x: 5460, z: -2867, w: 36, d: 43, h: 17, angle: 0 },
  ],
  cesery: [stop('Route 50 · Cesery Boulevard', 6031, -380, -pi / 2, 'ROUTE 50', teal)],
  arlingtonrd: [
    { name: 'Christ the King Church', x: 7113, z: -161, w: 46, d: 51, h: 26, angle: pi - .36, draw: church },
    { name: 'Christ the King School', x: 7060, z: -152, w: 42, d: 38, h: 11, angle: .42,
      draw(k) {
        k.hall(0, -4, 38, 21, 9, 'CHRIST THE KING SCHOOL', navy, brick)
        k.walk(-18, 13, 18, 13)
        for (const x of [-14, 14]) k.palm(x, 11, 0, 7.5)
      } },
  ],
  townsend: [stop('Route 23 · Townsend Boulevard', 8405, -434, -pi / 2, 'ROUTE 23', teal)],
  regency: [
    { name: 'Regency Square Hub', x: 10372, z: 287, w: 122, d: 62, h: 12, angle: 0 },
  ],
  philips: [
    { name: 'Douglas Anderson School of the Arts', x: 2080, z: 2670, w: 116, d: 92, h: 15, angle: pi - .02, draw: school },
  ],
  emerson: [
    { name: 'Walmart · Philips Highway', x: 2971, z: 5053, w: 133, d: 122, h: 16, angle: 1.02 - pi, draw: retail('WALMART', blue, cream) },
    stop('First Coast Flyer · Blue Line', 2892, 4785, 1.02 - pi, 'BLUE LINE', blue),
  ],
  universityhub: [stop('University Hub · Blue Line', 4011, 6741, pi, 'BLUE LINE', blue)],
  jtb: [
    { name: 'Philips Highway Park & Ride', x: 5584, z: 8946, w: 100, d: 80, h: 12, angle: 1 - pi,
      draw(k) {
        for (const [i, z] of [-28, -5, 19].entries()) parking(k, 0, z, 24, i + 1)
        k.bus(0, 34, 'PARK & RIDE', blue)
        for (const x of [-37, 37]) k.palm(x, 34, 0, 8)
      } },
  ],
  baymeadows: [
    { name: 'Redwire', x: 7170, z: 11895, w: 89, d: 70, h: 20, angle: pi - .45, draw: redwire },
    stop('Route 28 · Baymeadows Road', 7106, 11593, 1.12 - pi, 'ROUTE 28', teal),
  ],
  'fscj-deerwood': [
    { name: 'Deerwood Center Library', x: 10226, z: 11421, w: 128, d: 153, h: 14, angle: 0, r: 0,
      draw: k => library(k, 27, 64, true) },
    { name: 'Deerwood Village', x: 10282, z: 11722, w: 82, d: 58, h: 14, angle: pi, draw: plaza('DEERWOOD VILLAGE', 0x417b4a, sand, 'arcade') },
  ],
  southside: [stop('First Coast Flyer · Red Line', 10080, 4319, pi - .03, 'RED LINE', red)],
  bluff: [
    { name: 'Apna Bazar', x: 12502, z: 4145, w: 82, d: 58, h: 14, angle: pi / 2, draw: plaza('APNA BAZAR', 0x297553, gold, 'crown') },
  ],
  'fscj-south': [
    { name: 'South Campus Library', x: 14484, z: 3675, w: 94, d: 94, h: 15, angle: 0, r: 0,
      draw: k => library(k, 0, -20) },
    { name: 'Wilson Center for the Arts', x: 14347, z: 3837, w: 68, d: 78, h: 25, angle: .28, draw: wilson },
  ],
  unf: [
    { name: 'Carpenter Library', x: 14578, z: 6187, w: 92, d: 68, h: 23, angle: -.27, draw: carpenter },
    { name: 'Delaney Student Union', x: 14491, z: 5892, w: 110, d: 90, h: 21, angle: -.15 },
    { name: 'Coxwell Amphitheater', x: 14373, z: 5888, w: 53, d: 64, h: 10, angle: -pi / 2 },
  ],
  towncenter: [
    { name: 'Midtown Parkway', x: 12722, z: 7355, w: 70, d: 50, h: 17, angle: -.01, draw: midtown },
  ],
  kernan: [
    { name: 'Kernan Square', x: 16630, z: 4341, w: 82, d: 58, h: 14, angle: pi - .03, draw: plaza('KERNAN SQUARE', 0x45684b, cream) },
  ],
  hodges: [
    { name: 'Target · Beach Boulevard', x: 19553, z: 4459, w: 133, d: 122, h: 16, angle: pi - .02, draw: retail('TARGET', red, sand) },
  ],
  sanpablo: [
    { name: 'Intracoastal Plaza', x: 21489, z: 4395, w: 82, d: 58, h: 14, angle: pi + .01, draw: plaza('INTRACOASTAL PLAZA', blue, white, 'pavilions') },
  ],
  penman: [
    { name: 'Penman Park', x: 24478, z: 3845, w: 48, d: 66, h: 11, angle: -.04, draw: penman },
    { name: 'Wingate Park', x: 24481, z: 4603, w: 146, d: 146, h: 15, angle: 0, draw: wingate },
  ],
}

