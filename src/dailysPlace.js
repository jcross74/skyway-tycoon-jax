import { everBank } from './locations.js'

// The south extension of the stadium is one continuous canopy spanning two
// venues. Its exposed trusses and folding eave follow the Populous photographs.
// https://populous.com/projects/jacksonville-jaguars-amphitheater-and-flex-field
export function addDailysPlace({ site, point, triangle, paint, block, beam, disk, palm, both, sign }) {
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

  // Hangar doors with narrow translucent panels and a glazed entrance strip.
  block(width, 80, 0.52, 16, 0xa9c5ce, { x: center, z: 238 })
  for (const side of both) {
    const x = center + (side * width) / 2
    for (let i = 0; i < 20; i++) {
      const z = 200 + i * 4
      block(0.3, 3.9, 0.65, 16.9, i % 3 ? 0xcde0df : 0xe0eeea, { x, z })
      block(0.58, 0.24, 0.6, 17.3, steel, { x, z: z - 2 })
    }
    for (const y of [1.1, 14.8, 16.9]) beam([x, y, 198], [x, y, 278], 0.65, 0.5, steel)
    block(0.9, 15, 0.7, 5, navy, { x, z: 213 })
    for (let z = 207; z < 220; z += 3) block(1.2, 2.65, 0.7, 4.3, glass, { x, z })
    block(6.5, 18, 4.7, 5.3, white, { x: x + side * 2.8, z: 213 })
    block(.88, 38.4, 5.9, 14.1, navy, { x: x + side * .56, z: 231 })
    sign('DAILY’S PLACE', x + side * 1.08, 10, 231, 38, 8, (side * Math.PI) / 2, white, navy)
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
}
