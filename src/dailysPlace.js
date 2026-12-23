import { everBank } from './locations.js'

// The south extension of the stadium is one continuous canopy spanning two
// venues. Its exposed trusses and folding eave follow the Populous photographs.
// https://populous.com/projects/jacksonville-jaguars-amphitheater-and-flex-field
export function addDailysPlace(kit) {
  const { site, point, triangle, paint, block, beam, disk, palm, both, sign } = kit
  const { lat, lon, angle } = everBank
  site(lat - (214 * Math.cos(angle)) / 110900, lon - (214 * Math.sin(angle)) / 96150, 105, angle)
  // Work in stadium coordinates to join the concourse at the end zone.
  site(lat, lon, 0, angle)
  const navy = 0x13364c,
    steel = 0x537893,
    web = 0x779ab3,
    white = 0xf6f6ef,
    teal = 0x077579
  const concrete = 0xc3c8c6,
    glass = 0x6da2b0,
    sandstone = 0xece0c7
  const center = -5.5,
    width = 133,
    bay = width / 8
  const panel = (a, b, c, d, color) => {
    paint.setHex(color)
    triangle(point(...a), point(...b), point(...c))
    triangle(point(...a), point(...c), point(...d))
  }
  block(157, 98, 0, 0.35, 0xa3bf6c, { x: center, z: 241, bevel: 8 })
  block(145, 90, 0, 0.52, sandstone, { x: center, z: 238, bevel: 4 })
  block(154, 76, 0, 0.5, concrete, { x: center, z: 186, bevel: 25 })
  // Two decks link the open sides of the amphitheater to the stadium.
  for (const side of both) {
    const x = side * 39
    for (const y of [6.4, 12.6]) {
      beam([x, y, 115], [x, y, 158], 9, 1.35, concrete)
      for (const edge of both)
        beam([x + 4.3 * edge, y + 1.2, 115], [x + 4.3 * edge, y + 1.2, 158], 0.45, 1.3, white)
    }
    for (const z of [125, 141, 156]) block(3, 3, 0, 12, concrete, { x, z })
    block(10, 12, 0, 16, navy, { x, z: 154, bevel: 1 })
    for (let y = 1; y <= 15; y += 3) block(10.5, 12.4, y, y + 0.48, white, { x, z: 154 })
  }
  const arc = (r, a, y) => [center + Math.sin(a) * r, y, 194 - Math.cos(a) * r]
  // Fan of tiered seats, split by radial stair aisles. The back and sides
  // stay open beneath the overhang so the seating can be seen from outside.
  for (let section = 0; section < 14; section++) {
    const a = section * 0.2 - 1.4,
      b = a + 0.2
    for (let row = 0; row < 15; row++) {
      const r = 18 + row * 2.36,
        h = 1.75 + row * 0.84
      const color = row === 8 || section % 4 === 0 ? concrete : row % 2 ? teal : 0x225672
      const p = arc(r, a, h),
        q = arc(r, b, h)
      panel(p, q, arc(r + 2.38, b, h), arc(r + 2.38, a, h), color)
      panel(p, arc(r, a, h - 0.88), arc(r, b, h - 0.88), q, navy)
    }
    panel(arc(53.4, a, 0.4), arc(53.4, a, 13.5), arc(53.4, b, 13.5), arc(53.4, b, 0.4), steel)
    beam(arc(53.5, a, 13.6), arc(53.5, b, 13.6), 0.8, 1.15, white)
    beam(arc(54, a, 0.4), arc(54, a, 20), 1, 1.05, white)
  }
  block(41, 16, 0.5, 2.5, navy, { x: center, z: 188 })
  block(46, 4, 1, 21, navy, { x: center, z: 196 })
  for (const x of [-30, 19]) block(4, 15, 2, 21, navy, { x, z: 189 })
  beam([-31, 20, 181], [20, 20, 181], 1, 1.2, steel)
  for (let x = -29; x < 20; x += 3) disk(x, 181, 0.52, 18.7, 19.5, 0xffbe5d, 6)

  // Backlit fabric panels above the service doors. The pale blue tint
  // shares the south wall's existing night lighting in landmarks.js.
  block(width, 80, 0.52, 16, 0xa9c5ce, { x: center, z: 238 })
  for (const side of both) {
    const x = center + (side * width) / 2
    for (let i = 0; i < 20; i++) {
      const z = 200 + i * 4
      block(0.3, 3.9, 0.65, 16.9, i % 3 ? 0xc5dedf : 0xe0eeea, { x, z })
      block(0.58, 0.24, 0.6, 17.3, steel, { x, z: z - 2 })
    }
    for (const y of [1.1, 14.8, 16.9]) beam([x, y, 198], [x, y, 278], 0.65, 0.5, steel)
    block(0.9, 15, 0.7, 5, navy, { x, z: 213 })
    for (let z = 207; z < 220; z += 3) block(1.2, 2.65, 0.7, 4.3, glass, { x, z })
    block(6.5, 18, 4.7, 5.3, white, { x: x + side * 2.8, z: 213 })
    block(.88, 38.4, 5.9, 14.1, navy, { x: x + side * .56, z: 231 })
    sign('DAILY’S PLACE', x + side * 1.08, 10, 231, 38, 8, (side * Math.PI) / 2, white, navy)
    if (side < 0) {
      // The upper track curves past this entrance. Keep the rods below
      // the fascia and light the edge and the door heads independently.
      for (const z of [206, 210, 216, 220]) beam([x - .23, z < 212 ? 8.62 : 5.79, z], [x - 5.8, 5.22, z], .12, .12, white)
      block(.16, 17.8, 4.78, 5, 0xffe690, { x: x - 6.05, z: 213 })
      for (let z = 207; z < 220; z += 3) {
        block(.26, 2.55, 3.04, 3.21, steel, { x: x - .61, z })
        block(.24, .12, .71, 3.16, navy, { x: x - .61, z })
        for (const k of both) block(.15, .08, 1.48, 2.27, white, { x: x - .78, z: z + k * .21 })
      }
      for (const y of [4.65, 9.45, 15.7])
        block(.15, 79.8, y, y + .13, 0xa7bdc3, { x: x - .19, z: 238 })
    }
  }
  for (let i = 0; i < 8; i++) {
    const x = -72 + bay * i
    for (let k = 0; k < 6; k++) {
      const u = x + (bay * (k + 0.5)) / 6
      block(0.18, 0.8, 0.55, 17.6, steel, { x: u - bay / 12, z: 278 })
      block(bay / 6 - 0.13, 0.48, 0.6, 17.1, k % 3 === 0 ? 0xd5ded3 : 0xc5dedf, { x: u, z: 278 })
      if (k === 2 || k === 3) block(2.65, 0.55, 0.58, 3, navy, { x: u, z: 278.2 })
    }
    for (const side of both) {
      const foot = [x + bay / 2, 0.6, 278.9],
        eave = [x + (bay * (1 + side)) / 2, 17.1, 279.6]
      beam(foot, eave, 0.67, 0.66, white)
      beam([x + bay / 2, 20.6, 284.3], eave, 0.42, 0.5, steel)
      beam([x + bay / 2, 17, 278.2], eave, 0.7, 0.63, steel)
    }
    disk(x + bay / 2, 279.4, 0.83, 0.5, 1.12, concrete, 8)
  }
  block(width, 0.8, 15.8, 16.6, navy, { x: center, z: 278.1 })
  block(41, 0.86, 6.5, 15.2, navy, { x: center, z: 280.1 })
  sign('DAILY’S PLACE', center, 10.85, 280.61, 40, 8.5, 0, white, navy)

  // Sections run north to south. Each bay has a high seam, two lower
  // chords and a raised zigzag web, with a tapered fan above the audience.
  const rows = [
    [141, 20, 18],
    [148, 22, 37],
    [158, 25, 48],
    [171, 27, 54],
    [184, 27.5, 57],
    [198, 23.4, 66.5],
    [211, 22, 66.5],
    [224, 22.8, 66.5],
    [238, 23, 66.5],
    [252, 22, 66.5],
    [265, 20, 66.5],
    [279, 16.9, 66.5],
  ]
  function node(row, column, top = 0) {
    const [z, y, r] = rows[row]
    const peak = column % 2
    const end = row === rows.length - 1
    return [center + r * (column / 8 - 1), y + peak * (end ? 3.7 : 1.7) + top, z + (end ? peak * 5.3 : 0)]
  }
  for (let j = 0; j < rows.length; j++) {
    const end = j === rows.length - 1
    for (let i = 0; i <= 16; i++) {
      const p = node(j, i),
        t = node(j, i, 2.85)
      if (i < 16) {
        const q = node(j, i + 1)
        beam(p, q, end ? 0.62 : 0.3, end ? 0.73 : 0.38, steel)
        if (i % 2 === 0) {
          const apex = node(j, i + 1, 2.85)
          beam(p, apex, 0.36, 0.42, steel)
          beam(node(j, i + 2), apex, 0.36, 0.42, steel)
          beam(q, apex, 0.23, 0.24, web)
        }
        if (j) {
          const c = node(j - 1, i),
            d = node(j - 1, i + 1)
          panel(c, p, q, d, i % 2 ? 0xe7f2f4 : 0xc8deea)
          panel(c, d, q, p, web)
          // Close the upper side of the hangar behind its arched roof.
          if (end) panel(p, [p[0], 16, 278], [q[0], 16, 278], q, 0xbed6dc)
        }
      }
      if (!j) continue
      const prev = node(j - 1, i)
      beam(prev, p, 0.47, 0.45, steel)
      if (i % 2 === 1) {
        beam(node(j - 1, i, 2.85), t, 0.41, 0.46, steel)
        for (const side of both) {
          beam(node(j - 1, i + side), t, 0.19, 0.22, web)
          beam(node(j - 1, i, 2.85), node(j, i + side), 0.19, 0.22, web)
        }
      }
      if (i === 0 || i === 16) {
        const a = [prev[0], 16.4, prev[2]],
          b = [p[0], 16.4, p[2]]
        if (j >= 6) {
          if (i === 16) panel(a, prev, p, b, glass)
          else panel(b, p, prev, a, glass)
        }
        beam([p[0], 0.52, p[2]], p, 0.85, 0.85, white)
        beam(a, p, 0.51, 0.48, steel)
        beam(b, prev, 0.51, 0.48, steel)
      }
    }
  }
  // Ticket pavilion, gate fins and the west pedestrian approach.
  block(13, 33, 0, 0.65, sandstone, { x: -80, z: 204 })
  block(9, 24, 0.55, 4.7, glass, { x: -77, z: 186, bevel: 1.8 })
  block(12, 27, 4.7, 5.55, white, { x: -77, z: 186, bevel: 2 })
  for (let z = 176; z <= 196; z += 4) block(0.55, 0.46, 0.65, 4.7, navy, { x: -81.5, z })
  block(.24, 22.4, 4.4, 4.71, teal, { x: -82.84, z: 186 })
  for (let z = 178; z <= 194; z += 4) {
    block(.17, 3.55, .48, 1.56, steel, { x: -81.55, z })
    block(.85, 3.6, 1.56, 1.68, white, { x: -81.84, z })
    block(.26, 3.49, 3.57, 4.22, navy, { x: -81.59, z })
    block(.21, 3.2, 3.59, 3.71, 0xffe690, { x: -81.68, z })
  }
  block(20, 98, 0, 0.48, sandstone, { x: -82, z: 205, bevel: 6 })
  for (const z of [166, 204, 228, 245]) {
    disk(-87, z, 3.1, 0.48, 1.03, white, 12)
    disk(-87, z, 2.8, 1.03, 1.18, 0x609941, 12)
    palm(-87, z, 1.18, z > 220 ? 7.5 : 10 + (z % 3))
  }
  for (const z of [161, 171, 199, 209, 223, 233, 240, 250]) {
    block(1.3, 4.8, 0.5, 1.3, 0xb28056, { x: -88, z })
    block(0.3, 4.8, 1.3, 2, 0x9c6544, { x: -88.5, z })
  }
  for (let i = 0; i < 10; i++) {
    const x = -68 + i * 14
    disk(x, 287, 0.19, 0.1, 4.3, steel, 6)
    disk(x, 287, 0.52, 4.3, 4.97, white, 6)
  }
  southwestGate(kit)
}

// Grand Staircase One opened at the southwest corner in October 2025.
// The team photos show pale concrete, white rails and open, curved galleries.
// https://www.jaguars.com/news/k000524-jaguars-unveil-stadium-of-the-future-grand-staircase-one
// https://www.jaguars.com/video/gate-1-to-grand-staircase-one-walk-through
function southwestGate({ site, point, triangle, paint, block, beam, both, sign, wall, cap }) {
  const white = 0xeff3f0, teal = 0x006778, ink = 0x152b35, cement = 0xb7b7af

  // Continue the open circulation decks around the bowl to the sideline.
  // The upper fascia stops below the south video board.
  const arc = (i, r, y) => {
    const a = .335 + i * .099
    return [-15 - r * Math.cos(a), y, 45 + r * Math.sin(a)]
  }
  const strip = (i, r, h, w, d, color) => {
    const lo = r - w / 2, hi = r + w / 2
    const section = y => [[i, lo], [i + 1, lo], [i + 1, hi], [i, hi]].map(([k, radius]) =>
      point(...arc(k, radius, y)))
    const bottom = section(h - d / 2), top = section(h + d / 2)
    wall(bottom, top, color)
    cap(top, color)
    cap(bottom.reverse(), color)
  }
  for (let i = 0; i < 8; i++) {
    beam(arc(i, 80, 0), arc(i, 80, 21.6), 1.28, 1.1, cement)
    for (const floor of [7.2, 14.4, 21.6]) {
      strip(i, 78.8, floor - .48, 12.4, .96, cement)
      strip(i, 84.94, floor - .24, .54, .72, white)
      strip(i, 84.86, floor - .63, .32, .12, ink)
      if (floor > 8 || i >= 4) {
        strip(i, 84.7, floor + .5, .3, .92, 0x285671)
        strip(i, 84.7, floor + 1.02, .35, .14, white)
      }
      if (floor < 21) strip(i, 83, floor - 1.06, .23, .21, 0xffe690)
    }
  }

  // Local Z points down the station walk. The steps fit between the
  // concourse and the existing stair landing at the east edge of the stop.
  site(30.325 - 183 / 110900, -81.66 + 2077 / 96150, 0, 1.26)
  block(35, 27, 0, .14, 0xccc5b4, { z: 8.5, bevel: 3 })
  block(23, 5, 0, 7.24, cement, { z: -1.8 })
  const rise = (7.2 - .14) / 36, tread = .34, run = 12 * tread
  // Sweep just the exposed tread and riser faces along the whole width.
  // Three flights with level intermediate rails and uninterrupted side walls.
  const step = (z, y, nextZ, nextY, tint) => {
    const a = point(-11, y, z), b = point(11, y, z),
      c = point(11, nextY, nextZ), d = point(-11, nextY, nextZ)
    paint.setHex(tint)
    triangle(a, b, c)
    triangle(a, c, d)
  }
  for (let flight = 0; flight < 3; flight++) {
    const high = 7.2 - flight * 12 * rise, low = high - 12 * rise
    const z = .7 + flight * (run + 1.52)
    for (let j = 0; j < 12; j++) {
      const front = z + (j + 1) * tread, y = high - j * rise
      step(front, y - rise, front, y, 0x918e87)
      step(front, y, front - tread, y, 0xd8d5cb)
    }
    if (flight < 2) block(22, 1.52, 0, low, cement, { z: z + run + .76 })
    for (const side of both) {
      const x = 11.18 * side
      beam([x, high, z], [x, low, z + run], .4, .61, white)
      block(.37, run, 0, low + .04, cement, { x, z: z + run / 2 })
      paint.setHex(cement)
      const p = (y, depth) => point(11.36 * side, y, depth)
      const a = p(high, z), b = p(low, z), c = p(low, z + run)
      if (side < 0) triangle(a, b, c)
      else triangle(a, c, b)
    }
    for (let i = -4; i <= 4; i++) {
      const x = i * 2.75
      beam([x, high + 1.1, z], [x, low + 1.1, z + run], .095, .105, white)
      if (flight < 2) beam([x, low + 1.1, z + run], [x, low + 1.1, z + run + 1.52], .095, .105, white)
      for (const t of [0, .5, 1]) {
        const y = high - t * 12 * rise
        block(.096, .096, y - .15, y + 1.12, white, { x, z: z + t * run })
      }
    }
  }
  // Paired entry markers leave the view up the central handrail clear.
  for (const side of both) {
    const x = side * 13.55, z = 10
    block(4.2, 1.45, .14, 8.6, ink, { x, z, bevel: .24 })
    block(3.92, .21, 1.18, 8.38, teal, { x, z: z + .78 })
    block(4, .29, 1.05, 1.26, 0xd4ac53, { x, z: z + .78 })
    block(4.16, 1.4, 8.6, 8.75, 0xe7f2f4, { x, z })
    if (side < 0) {
      sign('JAGUARS', x, 5.95, z + .93, 3.48, 2.65, 0, white)
    } else {
      sign('GATE', x, 7.3, z + .93, 3.3, .97, 0, white)
      sign('1', x, 4.3, z + .93, 2.8, 5.5, 0, white)
    }
    for (let i = 0; i < 4; i++) {
      const u = side * (4.6 + 2.35 * i)
      block(.34, .34, .14, 1.22, ink, { x: u, z: 20 })
      block(.36, .36, .98, 1.09, white, { x: u, z: 20 })
    }
  }
}
