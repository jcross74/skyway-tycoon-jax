import { addVisitorSite } from './hd-visitors.js'

// Site axes follow the Fuller Warren span, Riverside Avenue and Memorial
// Park's seawall respectively. Dimensions are local map metres.
export function addWestRiverfront(kit) {
  const { site, point, wall, cap, triangle, paint, block, beam, sign, disk, lamp, palm, finish, both } = kit
  const { sin, cos, PI } = Math,
    turn = PI * 2
  const ivory = 0xf3e7ce,
    stone = 0xd7c5ac,
    white = 0xfffbf0,
    ink = 0x223436
  const brass = 0xb38a50,
    brick = 0xa86345,
    slate = 0x605955,
    timber = 0xb27848
  const hedge = 0x347557,
    ivy = 0x32865b,
    lime = 0x629f3e,
    shade = 0x318259
  const path = 0xe3d1b6,
    glow = 0xffe690,
    teal = 0x398986
  const at = (x, z, r, a) => site(30.325 - z / 110900, -81.66 + x / 96150, r, a)
  const box = (x, z, w, d, y, h, c) => block(w, d, y, h, c, { x, z })
  const slab = (x, z, w, d, y, c) =>
    cap(
      [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ].map(([i, j]) => point(x + (w * i) / 2, y, z + (d * j) / 2)),
      c,
    )
  const oval = (x, z, y, w, d, n = 12, a = 0) =>
    Array.from({ length: n }, (_, i) =>
      point(x + w * cos(a + (i * turn) / n), y, z + d * sin(a + (i * turn) / n)),
    )
  // Sections follow horizontal contours. With staggered centres they
  // also make branching trunks and the memorial's bronze cast.
  function form(color, sections, n = 8) {
    let last
    for (const [x, y, z, w, d = w] of sections) {
      const ring = oval(x, z, y, w, d, n)
      if (last) wall(last, ring, color)
      last = ring
    }
    cap(last, color)
  }
  function round(x, y, z, w, h, d, c, n = 7) {
    form(
      c,
      [
        [x, y - h, z, w * 0.28, d * 0.28],
        [x, y, z, w, d],
        [x, y + h, z, w * 0.43, d * 0.43],
      ],
      n,
    )
  }
  function oak(x, z, h, old = false) {
    const bark = 0x594436
    form(
      bark,
      [
        [x, 0, z, h * 0.088],
        [x + 0.4, h * 0.27, z, h * 0.047],
        [x - 0.2, h * 0.67, z, h * 0.032],
      ],
      7,
    )
    const count = old ? 12 : 5
    for (let i = 0; i < count; i++) {
      const a = (turn * i) / count + x,
        reach = h * (old ? 0.84 : 0.43) * (1 + 0.17 * sin(7 * i))
      const u = x + reach * cos(a),
        v = z + reach * sin(a),
        y = h * (0.61 + 0.1 * sin(a * 4))
      const knee = [x + reach * cos(a) * 0.42, h * (0.45 + sin(a * 3) * 0.11), z + reach * sin(a) * 0.46]
      beam([x + 0.24, h * 0.29, z], knee, h * 0.054, h * 0.049, bark)
      beam(knee, [u, y, v], h * 0.033, h * 0.031, bark)
      if (old) {
        // Smaller sprays leave the garden staircase open under the oak.
        for (let j = 0; j < 5; j++) {
          const b = a + j * 2.4
          round(
            u + cos(b) * 2.7,
            y + 1.3 * sin(9 * b),
            v + sin(b) * 2.3,
            2.2,
            1.64,
            1.86,
            [shade, ivy, hedge][j % 3],
            7,
          )
        }
      } else round(u, y, v, h * 0.39, h * 0.205, h * 0.35, [shade, ivy, hedge][i % 3], 6)
    }
    round(x, h * 0.8, z, h * 0.54, h * 0.25, h * 0.51, 0x559d45)
  }
  function lantern(x, z, y) {
    box(x, z, 0.37, 0.37, y, y + 0.55, ink)
    box(x, z, 0.14, 0.14, y + 0.54, y + 3.62, ink)
    disk(x, z, 0.32, y + 3.49, y + 3.65, brass, 8)
    round(x, y + 3.93, z, 0.36, 0.42, 0.36, glow)
    disk(x, z, 0.28, y + 4.21, y + 4.38, ink, 7)
    lamp(x, y + 3.97, z, 0xffc579)
  }
  function bench(x, z, y, side = 1) {
    for (const k of both) {
      box(x + k * 0.94, z, 0.11, 0.58, y, y + 0.5, ink)
      box(x + k * 0.94, z + side * 0.28, 0.09, 0.08, y + 0.33, y + 1.02, ink)
    }
    box(x, z, 2.44, 0.54, y + 0.45, y + 0.55, timber)
    for (const h of [0.73, 0.92]) box(x, z + side * 0.26, 2.44, 0.09, y + h - 0.07, y + h + 0.07, timber)
  }
  let guests = []
  function stand(x, z, y, yaw, outfit) {
    guests.push({ x, z, y, yaw, outfit })
  }
  // Local endpoints, walking speed in metres per second, seconds spent
  // looking around, then starting offset as a fraction of a round trip.
  function walk(x, z, toX, toZ, y, outfit, speed, pause, offset, turn = 1) {
    guests.push({ x, z, y, outfit, toX, toZ, speed, pause, offset, turn })
  }
  function finishVisitors(name, entry) {
    addVisitorSite(kit, name, entry, guests)
    guests = []
  }

  // Northbank Riverwalk Artist Square. The circular stage and its yellow
  // banners face the terraced audience under I-95. Keep the 13 m footings
  // at local x = -49 and +32 free of stalls and stage equipment.
  // https://riversideartsmarket.org/riverside-arts-market-history/
  // https://riversideartsmarket.org/wp-content/uploads/2025/11/RAM_RAM_Bridge_Logo_Lockup_RGB.png
  // https://www.cowfordrealty.com/neighborhood-Riverside
  // https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/northbank-riverwalk-artist-square
  at(-1500, 1004, 48, Math.atan2(95, 225))
  const yellow = 0xffcf31,
    blue = 0x216c85
  box(-6, -43, 100, 47, 0, 0.17, 0xafa293)
  box(5, -4, 63, 33, 0, 0.19, 0xc7b6a2)
  box(28, -33, 31, 42, 0, 0.21, 0xbea888)
  for (let i = -4; i <= 4; i++) slab(i * 6, -5, 0.17, 31, 0.21, stone)
  for (const z of [-42, -20, -4, 11]) slab(5, z, 61, 0.56, z === 11 ? 0.192 : 0.225, brick)
  // Aisles run between the canopies. White tops, bright valances, local
  // produce in crates, prints propped up on easels and pottery tables.
  let booth = 0
  function stall(x, z, face) {
    const j = booth++,
      c = [teal, white, 0xd56447, white, yellow, blue, white, 0xe6bb86][j % 8]
    const edge = (y) =>
      [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ].map(([u, v]) => point(x + 2.46 * u, y, z + 2.46 * v))
    const rim = edge(2.96)
    wall(edge(2.59), rim, c)
    const top = point(x, 4.13, z)
    for (let i = 0; i < 4; i++) {
      paint.setHex(j % 3 ? white : c)
      triangle(rim[i], top, rim[(i + 1) % 4])
      triangle(rim[(i + 1) % 4], top, rim[i])
    }
    for (const s of both)
      for (const v of both) box(x + s * 2.28, z + v * 2.28, 0.068, 0.068, 0.17, 2.81, slate)
    const u = z + face * 1.46
    box(x, u, 3.65, 0.83, 0.23, 1.13, j % 3 ? [blue, brick, teal][j % 3] : ivory)
    box(x, u, 3.77, 0.91, 1.11, 1.21, timber)
    if (j % 3 === 1) {
      for (const s of both) {
        box(x + s * 0.95, z - face * 1.93, 1.73, 0.11, 0.33, 2.51, ink)
        box(x + s * 0.95, z - face * 1.84, 1.58, 0.08, 0.43, 2.41, ivory)
        box(x + s * 0.95, z - face * 1.77, 1.36, 0.07, 0.55, 2.22, s > 0 ? 0x248690 : 0xdf8246)
        box(x + s * 0.95, z - face * 1.71, 1.36, 0.06, 0.55, 1.12, s > 0 ? yellow : blue)
      }
    } else
      for (let i = -1; i <= 1; i++) {
        const p = x + i * 1.07
        if (j % 3) {
          box(p, u, 0.98, 0.74, 1.21, 1.45, 0xc89156)
          for (const s of both)
            round(p + s * 0.22, 1.48, u, 0.22, 0.17, 0.23, [0xe95b32, lime, 0xffb527][i + 1], 5)
        } else {
          form(
            [teal, brick, 0xe4ab58][i + 1],
            [
              [p, 1.21, u, 0.15],
              [p, 1.5, u, 0.29],
              [p, 1.79, u, 0.12],
              [p, 1.88, u, 0.155],
            ],
            6,
          )
        }
      }
    const floor = z < -20 ? 0.17 : 0.19
    stand(x + ((j % 3) - 1) * 0.7, z, floor, face > 0 ? 0 : PI, (j * 7) % 18)
    if (j % 2 && z !== -1) stand(x + 0.8, z + face * 2.84, floor, face > 0 ? PI : 0, (j + 8) % 18)
  }
  for (const [z, face, a, b] of [
    [-58, 1, -6, 0],
    [-49, -1, -6, -1],
    [-36, 1, -6, 0],
    [-26, -1, -6, 1],
    [-14, 1, -4, 5],
    [-1, -1, -4, 5],
  ]) {
    for (let i = a; i <= b; i++) if (i !== 2) stall(i * 5.27, z, face)
  }
  for (const x of [-10.6, 10.6]) box(x, 6, 0.24, 0.24, 0.19, 5.76, ink)
  // https://en.wikipedia.org/wiki/Riverside_Arts_Market
  box(0, 6, 21.6, 0.29, 3.78, 5.96, 0xf9bf27)
  sign('RIVERSIDE ARTS MARKET', 0, 4.9, 6.18, 21.2, 2.04, 0, 0x182e44)
  for (const side of both) {
    box(13.2 * side, 6, 5.3, 0.23, 2.82, 6.82, white)
    sign('RAM', 13.2 * side, 4.82, 6.17, 5.29, 3.97, 0, ink, white)
  }
  for (const s of both)
    for (let i = 0; i < 10; i++) {
      const x = s * (0.52 + i * 1.05)
      paint.setHex([yellow, white, 0xeb6444, teal][i % 4])
      triangle(point(x - 0.46, 3.74, 6.1), point(x, 3.13, 6.1), point(x + 0.46, 3.74, 6.1))
    }
  // Shoppers browse the long table fronts. Leave the centre of the
  // entrance open to the pair coming in from the riverwalk.
  walk(-20.6, 2.55, -5.2, 2.55, 0.19, 7, 1.02, 3.2, 0.19)
  walk(4.5, 2.48, 20.8, 2.48, 0.19, 3, 1.16, 3.8, 0.62)
  walk(-15.7, 4.35, 16.2, 4.35, 0.19, 11, 1.21, 2.3, 0.32)
  walk(-8.1, 7.9, 8.5, 7.9, 0.19, 4, 1.32, 1.9, 0.78)
  walk(-18, -8.9, 22, -8.9, 0.19, 8, 1.05, 2.6, 0.83, -1)
  walk(-13.5, -19.1, 15, -19.1, 0.19, 6, 1.22, 2, 0.29)
  walk(-26, -42, -2, -42, 0.225, 5, 1.09, 3.1, 0.35)
  stand(-0.5, 1.76, 0.19, PI - 0.22, 2)
  stand(0.55, 1.92, 0.19, PI + 0.35, 8)
  for (const x of [-23, 25]) {
    palm(x, 9, 0.19, 7.5)
    lantern(x * 0.81, 10, 0.19)
  }
  beam([0, 0.08, 12.5], [0, 0.08, 29], 6, 0.22, path)
  beam([0, 0.08, 28], [40, 0.08, 28], 4, 0.22, path)
  for (const side of both) {
    box(side * 12, 13.7, 17, 2.7, 0.06, 0.55, stone)
    box(side * 12, 13.7, 16.6, 2.38, 0.55, 0.61, brick)
    bench(side * 8, 10.9, 0.19)
    for (let i = 0; i < 12; i++) {
      const x = (4.5 + i * 1.36) * side
      round(x, 1, 13.66, 0.84, 0.52 + 0.14 * sin(x), 1.03, [lime, ivy, hedge][i % 3], 6)
      if (i % 2) round(x, 1.29, 14.2, 0.39, 0.27, 0.31, 0xd77156, 5)
    }
  }
  walk(-1.65, 26, -1.65, 9.5, 0.19, 0, 1.18, 2.2, 0.14)
  walk(-0.62, 26, -0.62, 9.5, 0.19, 1, 1.18, 2.2, 0.13)
  walk(1.16, 9.5, 1.16, 26.5, 0.19, 5, 1.29, 2.5, 0.33, -1)
  disk(46, -46, 7.4, 0.12, 0.89, brick, 32)
  disk(46, -46, 7.35, 0.89, 0.99, stone, 32)
  for (const s of both) {
    box(42, -46 + 6 * s, 0.4, 1.35, 0.99, 2.7, ink)
    box(42, -46 + 6 * s, 0.4, 1.35, 2.77, 4.48, ink)
    box(46, -46 + 8.9 * s, 0.14, 4, 0.2, 5.4, yellow)
    sign('RAM', 45.88, 3.86, -46 + 8.9 * s, 3.97, 2.92, -PI / 2, ink, yellow)
    sign('SATURDAYS', 45.88, 2, -46 + 8.9 * s, 3.72, 0.67, -PI / 2, ink)
    sign('10 – 3', 45.88, 1.12, -46 + 8.9 * s, 2.91, 0.86, -PI / 2, ink)
  }
  for (const v of [-3, 0, 3]) {
    stand(44, -46 + v, 0.99, -PI / 2, v + 6)
    box(43.4, -46 + v, 0.06, 0.06, 0.99, 2.38, ink)
    box(43.48, -46 + v, 0.28, 0.11, 2.37, 2.47, ink)
  }
  // Curved seating risers leave a gap at the centre for the aisle.
  for (let i = 0; i < 5; i++)
    for (const s of both) {
      const r = 11 + i * 1.9,
        h = 0.45 + i * 0.27
      const seat = (a) => [30 - r * cos(a), h, -46 + s * r * sin(a)]
      for (let k = 0; k < 6; k++) {
        const a = 0.13 + k * 0.13
        beam(seat(a), seat(a + 0.132), 1.51, 0.45, brick)
        beam(
          seat(a).map((p, i) => (i === 1 ? p + 0.25 : p)),
          seat(a + 0.132).map((p, i) => (i === 1 ? p + 0.25 : p)),
          1.56,
          0.12,
          timber,
        )
      }
      if (i % 2) stand(30 - r * cos(0.37), -46 + s * r * sin(0.37), h + 0.31, PI / 2, i * 2 + s)
    }
  // Grazing lights and concrete haunches on the existing bents. They stay
  // beneath the descending approach slab and outside the traffic lanes.
  for (const [x, y] of [
    [-49, 10.7],
    [32, 17.56],
  ])
    for (const s of both) {
      beam([x, y - 7, -46 + s * 11.89], [x, y - 5.6, -46 + s * 7.7], 7, 1.56, stone)
      beam([x, y - 5.6, -46 + s * 7.7], [x, y - 4.83, -46 + s * 0.1], 7, 1.38, stone)
      box(x, -46 + s * 8, 0.75, 1.53, y - 6.74, y - 6.6, glow)
      lamp(x, y - 6.75, -46 + s * 8, 0xffd198)
    }
  // Riverwalk edge at the surveyed bend.
  for (const [a, b] of [
    [
      [63, -72],
      [64, -19],
    ],
    [
      [64, -19],
      [48, -12],
    ],
    [
      [48, -12],
      [38, 38],
    ],
  ]) {
    const p = (t, y) => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t]
    beam(p(0, 0.04), p(1, 0.04), 3, 0.28, path)
    for (const h of [0.56, 1.31]) beam(p(0, h), p(1, h), 0.095, 0.095, ink)
    const count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3.3)
    for (let i = 0; i < count; i++) beam(p(i / count, 0.17), p(i / count, 1.35), 0.1, 0.1, ink)
  }
  finish('Station approach · Riverside Arts Market')
  finishVisitors('Riverside Arts Market visitors', point(0, 0, 8))

  // The Cummer. The river is +Z here. Leave the education wing stepped
  // back from the river to make room for the Olmsted Garden on the north.
  // https://www.cummermuseum.org/wp-content/uploads/2025/03/CMA-25002_MuseumMap_Brochure_Updates_M_NoBleed.pdf
  // https://news.wjct.org/first-coast/2016-10-27/cummer-museum-makes-visual-art-accessible-to-those-who-cant-see
  // https://www.cummermuseum.org/wp-content/uploads/2023/11/cm_horizontal_logo_hq-1024x118.png
  at(-1591, 1097, 66, -1.19)
  const lawn = 0x7cad5e,
    glass = 0x38637c,
    water = 0x4ba6aa,
    limestone = 0xeadac0
  box(0, 16, 119, 130, 0, 0.23, lawn)
  beam([-60, 0.12, 81], [-14, 0.12, 82], 1.5, 1, stone)
  beam([-14, 0.12, 82], [70, 0.12, 88], 1.5, 1, stone)
  for (const [x, z, w, d, h] of [
    [-42, -3, 31, 57, 9.4],
    [-4, -3.5, 47, 52, 9.9],
    [23, -3, 10, 58, 8.7],
    [43, -8.6, 30, 45, 8.1],
  ]) {
    box(x, z, w, d, 0.23, h, limestone)
    box(x, z, w + 0.52, d + 0.52, h, h + 0.39, ivory)
    slab(x, z, w - 0.96, d - 0.96, h + 0.42, 0xacaba6)
    box(x, z - 7, w * 0.48, d * 0.32, h + 0.39, h + 2.08, 0xc9c5ba)
    slab(x, z - 7, w * 0.48 - 0.39, d * 0.32 - 0.39, h + 2.11, slate)
    for (const s of both) {
      const u = x + s * w * 0.12
      disk(u, z - 7, 1.28, h + 2.06, h + 2.3, slate, 12)
      disk(u, z - 7, 0.94, h + 2.3, h + 2.33, ink, 12)
    }
  }
  // Tall central recess and limestone entablature. The modern wordmark
  // belongs at street level, not in place of the 1961 carved inscription.
  const entry = 10
  slab(entry, -40, 16, 20, 0.29, path)
  for (let i = 0; i < 6; i++) box(entry, -38 + i * 0.47, 15 - i * 0.31, 0.48, 0.29, 0.43 + i * 0.15, stone)
  box(entry, -31.9, 15, 7.5, 0.26, 1.18, path)
  box(entry, -30, 18, 5, 1.17, 9.45, glass)
  for (let i = -5; i <= 5; i++) {
    const u = entry + i * 1.68
    box(u, -32.6, 0.114, 0.25, 1.2, 8.68, brass)
    if (Math.abs(i) <= 1) box(u, -32.78, 0.065, 0.13, 2.1, 2.83, brass)
  }
  for (const y of [4.08, 5.25, 7.19]) box(entry, -32.64, 17.75, 0.17, y, y + 0.13, ink)
  for (const s of both) {
    const u = entry + s * 12.18
    box(u, -30.6, 7.25, 7.24, 0.25, 10.83, limestone)
    for (let i = 0; i < 4; i++) box(u, -34.24, 7.16, 0.18, 1.69 + i * 2.27, 1.76 + i * 2.27, stone)
    // The tall red and charcoal exhibition banners flank the glazing.
    box(u, -34.44, 4.91, 0.13, 1.91, 9.82, s > 0 ? 0xc53431 : 0x262c36)
    if (s > 0) {
      sign('Cummer banner', u, 6.54, -34.56, 4.22, 2.23, PI, white)
    } else {
      for (let i = 0; i < 6; i++)
        beam(
          [u - 1.86, 3.14 + i * 0.75, -34.56],
          [u + 1.86, 4.86 + i * 0.75, -34.56],
          0.09,
          0.58,
          [0x418589, 0xc16b43, 0xecc780][i % 3],
        )
    }
    for (const i of [5.25, 8.4]) {
      const p = entry + s * i
      disk(p, -34.54, 0.71, 1.11, 1.7, stone, 12)
      disk(p, -34.54, 0.56, 1.7, 8.42, ivory, 16)
      disk(p, -34.54, 0.78, 8.42, 8.81, stone, 12)
      for (let j = -3; j <= 3; j++)
        box(p + sin(j * 0.38) * 0.55, -34.54 - cos(j * 0.38) * 0.55, 0.058, 0.059, 1.74, 8.37, stone)
    }
    // Raised planting beds, urns and the low handrail at the forecourt.
    box(entry + s * 11.25, -42, 6.58, 11, 0.21, 0.84, brick)
    box(entry + s * 11.25, -42, 6.72, 11.14, 0.84, 0.97, ivory)
    box(entry + s * 11.25, -42, 6.16, 10.47, 0.97, 1.66, hedge)
    const p = entry + s * 6.64
    form(
      stone,
      [
        [p, 0.27, -39, 0.56],
        [p, 0.79, -39, 0.33],
        [p, 1.22, -39, 0.86],
        [p, 1.66, -39, 0.92],
      ],
      10,
    )
    round(p, 1.76, -39, 0.92, 0.44, 0.82, ivy)
    beam([p, 1.34, -38.4], [p, 2.18, -35.68], 0.083, 0.09, brass)
    lamp(entry + s * 4.3, 8.34, -34.1, 0xffcb7a)
  }
  box(entry, -32.4, 31.9, 6.76, 8.73, 10.96, limestone)
  box(entry, -32.4, 32.42, 7.18, 10.96, 11.45, ivory)
  box(entry, -32.4, 32.13, 7.03, 8.66, 8.91, ivory)
  sign('CUMMER GALLERY OF ART', entry, 9.97, -35.84, 24.8, 1.74, PI, slate)
  box(-11.8, -46.3, 15, 0.79, 0.33, 2.45, white)
  sign('Cummer Museum', -11.8, 1.49, -46.74, 14.5, 1.83, PI, ink, white)
  for (const x of [-52, -28, 34, 54]) {
    oak(x, -41, 7.5)
    bench(x + 1, -35, 0.25, -1)
  }
  // The gallery loggia and colonnade lead to the upper garden stair.
  for (const [x, z, w] of [
    [-42, 25.5, 28],
    [-4, 22.5, 40],
    [42, 13.9, 27],
  ]) {
    box(x, z, w, 0.56, 1.08, 6.3, 0x669894)
    for (let i = 0; i <= 10; i++) box(x + w * (i / 10 - 0.5), z + 0.35, 0.14, 0.29, 1, 6.31, brass)
    box(x, z + 0.76, w + 1, 3.3, 6.3, 6.8, ivory)
    box(x, z + 1, w + 1, 2.78, 0.23, 1.07, stone)
    for (let i = 0; i <= 5; i++) box(x + w * (i / 5 - 0.5), z + 1.88, 0.37, 0.45, 1.07, 6.31, ivory)
  }
  for (let i = 0; i < 5; i++) box(-8, 25.24 + i * 0.53, 10, 0.56, 0.23, 1.12 - 0.16 * i, brick)
  // Italian Garden. Recessed canals, clipped junipers and climbing vines.
  // https://www.cummermuseum.org/wp-content/uploads/2023/11/elementsofart-2-3-schooltourpacket-2021-22.pdf#page=11
  const axis = -8
  slab(axis, 52, 34, 48, 0.26, brick)
  slab(axis, 47, 12.5, 35, 0.3, 0x8cb964)
  for (const s of both) {
    const x = axis + 10.28 * s
    box(x, 48.4, 4.92, 32.14, 0.23, 0.43, stone)
    slab(x, 48.4, 4.48, 31.67, 0.47, water)
    for (let i = 0; i < 11; i++)
      slab(x + 0.39 * cos(i * 5), 34.6 + 2.76 * i, 1 + 0.48 * sin(i), 0.11, 0.495, 0x8dc9bf)
    box(axis + s * 14.53, 48, 1.07, 36, 0.26, 1.05, hedge)
    for (let i = 0; i <= 6; i++) {
      const p = axis + s * 16.66,
        z = 31 + i * 6
      form(
        i % 2 ? ivy : hedge,
        [
          [p, 0.23, z, 0.74],
          [p, 2.46, z, 1.15],
          [p, 5.9, z, 0.61],
          [p, 7.4 + sin(i), z, 0.14],
        ],
        7,
      )
      for (const d of both) round(p + 1.3 * s, 1, z + d * 1.46, 1.26, 0.83, 1.42, i % 2 ? lime : ivy, 6)
    }
    // Low brick and iron stair rail.
    for (const k of [4.9, 14.8]) box(axis + k * s, 28, 0.72, 0.72, 0.24, 2.46, brick)
    for (let k = 5; k <= 14; k++) box(axis + k * s, 28, 0.068, 0.13, 0.26, 2.06, ink)
    box(axis + 9.82 * s, 28, 10, 0.14, 1.97, 2.13, ink)
    disk(axis + s * 8.47, 68, 0.83, 0.27, 1.31, ivory, 9)
    form(
      stone,
      [
        [axis + s * 8.47, 1.28, 68, 0.4],
        [axis + s * 8.47, 2.48, 68, 0.99],
      ],
      9,
    )
  }
  // Five arched openings in a masonry wall. Raised vines wrap the
  // masonry on both faces so the river sees the same arcade as the lawn.
  for (let i = -2; i <= 2; i++) {
    const x = axis + i * 5.46,
      z = 75
    box(x - 2.73, z, 0.92, 1.28, 0.23, 4.04, brick)
    if (i === 2) box(x + 2.73, z, 0.92, 1.28, 0.23, 4.04, brick)
    for (let j = 0; j < 10; j++) {
      const p = (t) => [x + 2.73 * cos((t * PI) / 10), 3.74 + 2.43 * sin((t * PI) / 10), z]
      beam(p(j), p(j + 1), 1.29, 0.92, limestone)
      const [u, y] = p(j + 0.5)
      for (const s of both) {
        round(u, y + 0.1, z + s * 0.68, 0.64, 0.58 + 0.23 * sin(i + j), 0.36, (i + j) % 2 ? ivy : hedge, 5)
        for (let k = 0; k < 3; k++)
          round(
            u + 0.24 * (k - 1),
            y + 0.19 * cos(i + j + k),
            z + s * 1.04,
            0.23,
            0.36 + 0.18 * sin(i + j * 3 + k),
            0.18,
            k % 2 ? ivy : lime,
            5,
          )
      }
    }
    for (const s of both) box(x - 2.73, z + s * 0.65, 1.02, 0.44, 0.25, 4.13, hedge)
  }
  box(axis, 75, 28.4, 1.39, 6.29, 6.83, brick)
  box(axis, 75, 28.56, 1.68, 6.83, 7.19, ivy)
  box(axis + 13.65, 74.35, 1.02, 0.44, 0.25, 4.13, hedge)
  for (let i = -30; i <= 30; i++) {
    const x = axis + i * 0.449
    round(x, 6.78, 74.21, 0.49, 0.58 + 0.23 * cos(i * 17), 0.51, i % 3 ? ivy : lime, 6)
    if (i % 4 === 0) round(x, 6.29, 74.07, 0.28, 0.67, 0.19, hedge, 6)
  }
  for (let i = -2; i <= 2; i++)
    for (const s of both) {
      box(axis + 5.46 * i + 1.96 * s, 75, 1.8, 1.38, 5.44, 6.69, hedge)
    }
  disk(axis, 68, 3.84, 0.27, 0.92, stone, 24)
  disk(axis, 68, 3.49, 0.92, 0.96, water, 24)
  for (let i = 0; i < 3; i++) {
    const y = 0.95 + i * 1.12
    form(
      i % 2 ? stone : ivory,
      [
        [axis, y, 68, 0.41 - 0.08 * i],
        [axis, y + 0.71, 68, 0.24],
        [axis, y + 1, 68, 1.53 - 0.42 * i],
      ],
      12,
    )
    disk(axis, 68, 1.44 - i * 0.42, y + 1, y + 1.06, water, 12)
    for (let j = 0; j < 9; j++) {
      const a = (j * turn) / 9,
        r = 1.47 - i * 0.42
      beam(
        [axis + cos(a) * r, y + 1.04, 68 + sin(a) * r],
        [axis + cos(a) * (r + 0.26), y, 68 + sin(a) * (r + 0.26)],
        0.033,
        0.043,
        0xb1e7dd,
      )
    }
  }
  // The Cummer Oak's spreading limbs shade the near end of the garden.
  oak(-31.4, 36, 14.2, true)
  oak(15, 38, 11.8)
  for (const x of [-44, 39]) {
    slab(x, 55, 18.9, 42, 0.26, stone)
    slab(x, 55, 15.88, 38, 0.28, lawn)
    for (const s of both) {
      box(x + s * 8.85, 55, 1.05, 35, 0.26, 1.13, hedge)
      for (let i = 0; i < 8; i++)
        round(x + s * 7.5, 0.73, 40 + 4 * i, 1.11, 0.69, 1.98, i % 3 ? lime : 0xb1687c, 6)
    }
    cap(oval(x, 55, 0.29, 7.27, 7.27, 24), brick)
    disk(x, 55, 4.86, 0.29, 0.72, ivory, 16)
    disk(x, 55, 4.49, 0.72, 0.75, water, 16)
    disk(x, 55, 0.54, 0.75, 2.1, stone, 8)
    bench(x, 73, 0.29)
    oak(x + 7, 70, 10.5)
    oak(x - 10, 51, 8.2)
  }
  // The forecourt ends at the first riser. The couple walks together
  // on the left of the path, leaving a separate lane for departures.
  walk(7.74, -49, 7.74, -39.1, 0.29, 8, 1.06, 2.2, 0.12)
  walk(8.72, -49, 8.72, -39.1, 0.29, 2, 1.06, 2.2, 0.1, -1)
  walk(11.76, -39.4, 11.76, -49.25, 0.29, 5, 1.18, 1.88, 0.4)
  stand(13.74, -42.3, 0.29, -0.72, 6)
  stand(12.98, -41.68, 0.29, 2.29, 0)
  // Inside the Italian Garden, walk the brick margins between the lawn
  // and canals. Stop short of the fountain, urns and iron stair rails.
  walk(-15.02, 30, -15.02, 64, 0.26, 11, 0.96, 3.8, 0.27)
  walk(-0.98, 64, -0.98, 30, 0.26, 9, 1.18, 2.8, 0.43, -1)
  walk(-12.9, 31.3, -12.9, 60.5, 0.3, 3, 1.09, 2.95, 0.97)
  walk(-11.86, 31.3, -11.86, 60.5, 0.3, 4, 1.09, 2.95, 0.96)
  stand(-2.93, 66.4, 0.26, -1.23, 1)
  stand(-3.15, 67.46, 0.26, -1.8, 7)
  finish('Station approach · Cummer Museum of Art and Gardens')
  finishVisitors('Cummer Museum visitors', point(entry, 0, -45))

  // Memorial Park's Olmsted plan. Keep the northwest gate and the first
  // stretch of path clear of the Memorial Park station and stair footprint.
  // https://www.nps.gov/places/memorial-park-florida.htm
  // https://memparkjax.org/wp-content/uploads/2013/06/MemPark_Final-Report_13_0320_reduced.pdf
  at(-1868, 1593, 94, -0.25)
  box(0, -1, 164, 160, 0, 0.24, lawn)
  cap(oval(0, -7, 0.29, 66, 54, 80), path)
  cap(oval(0, -7, 0.32, 61.8, 49.8, 80), 0x7bab51)
  slab(0, -70, 6, 22, 0.36, path)
  slab(0, 54, 7, 24, 0.36, path)
  box(0, 72, 165, 13, 0.23, 0.43, path)
  for (const s of both) {
    beam([s * 51, 0.28, -39], [s * 76, 0.28, -80], 4, 0.14, path)
    beam([s * 47, 0.28, 27], [s * 69, 0.28, 69], 4, 0.14, path)
    beam([s * 36, 0.28, 34], [s * 9, 0.28, 59], 3, 0.14, path)
    for (let i = 0; i < 8; i++) {
      const z = -47 + i * 13
      if (s > 0 || z > 10) oak((s > 0 ? 65 : 58) * s, z, 9.5 + cos(i) * 1.2)
    }
    for (let i = 0; i < 4; i++) {
      if (s > 0 || i === 0) oak((9 + i * 13) * s, -57 + cos(i * 2) * 2, 9 + sin(i))
      palm((23 + i * 12) * s, 60, 0.24, 9 + (i % 2))
      bench((20 + i * 12.8) * s, 67, 0.43, -1)
    }
    for (const x of [14, 40, 72]) lantern(s * x, 72, 0.43)
    for (const x of [15, 29]) bench(x * s, -61, 0.24, -1)
    // Coquina entry monuments and side hedges.
    box(s * 5, -78, 2.23, 2.13, 0.23, 2.79, stone)
    box(s * 5, -78, 2.44, 2.37, 2.79, 2.97, ivory)
    box(s * 15, -78, 18, 1.22, 0.23, 1.13, limestone)
    box(s * 15, -76.5, 18, 1.69, 0.23, 1.47, hedge)
  }
  // Continuous seawall with turned balusters between the broad square piers.
  box(0, 78, 165, 1.56, -2.3, 0.86, stone)
  box(0, 78, 165, 0.82, 0.86, 0.96, ivory)
  box(0, 78, 165, 0.69, 1.7, 1.91, ivory)
  for (let i = -100; i <= 100; i++) {
    const x = i * 0.82
    if (i % 5) {
      form(
        0xebdabc,
        [
          [x, 0.96, 78, 0.136],
          [x, 1.16, 78, 0.194],
          [x, 1.57, 78, 0.096],
          [x, 1.7, 78, 0.152],
        ],
        5,
      )
    } else {
      box(x, 78, 0.72, 0.72, 0.81, 1.96, stone)
      box(x, 78, 0.91, 0.91, 1.96, 2.11, ivory)
    }
  }
  const z = 59
  disk(0, z, 17, 0.25, 0.52, brick, 52)
  for (let i = 0; i < 3; i++) disk(0, z, 12.4 - i * 0.62, 0.52 + 0.17 * i, 0.69 + 0.17 * i, ivory, 48)
  disk(0, z, 10.49, 1.02, 1.53, stone, 48)
  disk(0, z, 10.66, 1.53, 1.68, ivory, 48)
  disk(0, z, 10.16, 1.68, 1.72, 0x5fa9aa, 48)
  for (let i = 0; i < 5; i++) {
    const r = 5.1 - i * 0.45
    wall(oval(0, z, 1.75, r, r, 48), oval(0, z, 1.75, r - 0.064, r - 0.064, 48), 0x92ccbc)
  }
  disk(0, z, 3.3, 1.72, 2.08, ivory, 24)
  block(5.7, 5.7, 2.08, 2.37, stone, { z, bevel: 0.31 })
  block(5.47, 5.47, 2.37, 3.5, limestone, { z, scale: 0.88, bevel: 0.36 })
  box(0, z - 2.63, 2.63, 0.16, 2.62, 3.25, 0x544c39)
  block(5.1, 5.1, 3.47, 3.71, ivory, { z, bevel: 0.29 })
  const bronze = 0x428477,
    verdigris = 0x68a492,
    deep = 0x2c6056
  // Life. A running figure, one foot on the turbulent globe, olive
  // branch in its raised right hand. Enlarge the cast for the ride cut.
  // https://memparkjax.org/park-history/
  // https://www.news4jax.com/jax-best/2020/06/29/jacksonvilles-best-public-art-spiritualized-life-charles-adrian-pillars/
  // https://fotospot.com/attractions/florida/memorial-park
  const globe = (a, d = 0) =>
    Array.from({ length: 32 }, (_, i) => {
      const t = (turn * i) / 32,
        b = a + 0.081 * sin(3 * t + a * 4),
        r = (2.32 + d + 0.04 * cos(t * 5)) * cos(b)
      return point(r * cos(t), 5.4 + (2.24 + d) * sin(b), z + r * sin(t))
    })
  disk(0, z, 1.84, 3.71, 4.37, deep, 24)
  for (let i = 0; i < 12; i++) {
    const a = -0.85 + i * 0.192
    wall(globe(a), globe(a + 0.192), i % 2 ? bronze : deep)
    if (i % 2) {
      wall(globe(a), globe(a + 0.077, 0.125), verdigris)
      wall(globe(a + 0.077, 0.125), globe(a + 0.14), bronze)
    }
  }
  cap(globe(-0.85 + 12 * 0.192), bronze)
  // Shallow relief of figures among the swirls around the globe.
  for (let j = 0; j < 9; j++) {
    const a = (j * turn) / 9 + 0.22,
      y = 5.45 + 0.61 * sin(a * 3)
    const p = (t, h) => {
      const r = 2.38 * Math.sqrt(1 - ((h - 5.4) / 2.34) ** 2)
      return [r * cos(t), h, z + r * sin(t)]
    }
    round(...p(a, y + 0.41), 0.17, 0.217, 0.17, verdigris)
    round(...p(a, y), 0.26, 0.36, 0.26, bronze)
    for (const s of both) {
      const arm = p(a + s * 0.18, y + 0.28)
      beam(p(a, y + 0.12), arm, 0.14, 0.14, verdigris)
      beam(arm, p(a + s * 0.25, y + 0.57), 0.11, 0.13, verdigris)
    }
  }
  // The stride crosses the vertical axis. The back knee folds up
  // behind the lower wing so both legs remain distinct at an angle.
  form(bronze, [
    [0.41, 7.44, z, 0.14],
    [0.36, 7.74, z, 0.19],
    [0.26, 8.21, z + 0.06, 0.22],
    [0.16, 8.61, z - 0.18, 0.19],
    [0.22, 9.08, z, 0.31],
    [0.13, 9.52, z, 0.33],
  ])
  form(verdigris, [
    [-0.53, 8.29, z + 0.16, 0.17],
    [-0.49, 8.61, z - 0.07, 0.21],
    [-0.41, 9.06, z - 0.16, 0.33],
    [-0.19, 9.59, z + 0.13, 0.32],
  ])
  beam([-0.52, 8.49, z], [-0.93, 8.16, z + 1.19], 0.33, 0.36, bronze)
  beam([-0.93, 8.16, z + 1.16], [-1.19, 7.86, z + 1.44], 0.19, 0.19, verdigris)
  form(
    bronze,
    [
      [0, 9.28, z, 0.44, 0.32],
      [0, 9.58, z, 0.48, 0.37],
      [0, 9.94, z, 0.36, 0.27],
      [-0.04, 10.51, z - 0.09, 0.54, 0.36],
      [-0.12, 10.86, z - 0.22, 0.66, 0.34],
      [-0.16, 11.02, z - 0.23, 0.19, 0.21],
    ],
    10,
  )
  form(
    verdigris,
    [
      [-0.17, 10.96, z - 0.23, 0.19],
      [-0.17, 11.23, z - 0.33, 0.19],
      [-0.16, 11.45, z - 0.38, 0.31],
      [-0.18, 11.74, z - 0.39, 0.32],
      [-0.23, 11.91, z - 0.34, 0.16],
    ],
    9,
  )
  round(-0.18, 11.76, z - 0.3, 0.35, 0.22, 0.41, deep)
  round(-0.18, 11.51, z - 0.69, 0.08, 0.11, 0.087, bronze)
  form(verdigris, [
    [-0.52, 10.64, z - 0.15, 0.22],
    [-0.72, 11.37, z - 0.24, 0.18],
    [-0.88, 11.87, z - 0.39, 0.144],
    [-0.96, 12.46, z - 0.57, 0.163],
    [-1, 13.09, z - 0.68, 0.094],
  ])
  round(-1, 13.17, z - 0.7, 0.145, 0.24, 0.165, bronze)
  beam([-1.27, 12.96, z - 0.7], [-0.11, 13.88, z - 0.7], 0.062, 0.068, brass)
  for (let i = 0; i < 6; i++) {
    const u = -0.87 + 0.163 * i,
      v = 13.29 + 0.123 * i
    beam(
      [u, v, z - 0.71],
      [u + 0.17 + (i % 2) * 0.19, v + (i % 2 ? 0.05 : 0.34), z - 0.72],
      0.085,
      0.105,
      verdigris,
    )
  }
  beam([0.45, 10.8, z - 0.18], [1.39, 10.49, z - 0.27], 0.34, 0.36, verdigris)
  beam([1.29, 10.49, z - 0.27], [2.46, 10.14, z - 0.41], 0.225, 0.26, bronze)
  round(2.47, 10.14, z - 0.41, 0.27, 0.11, 0.14, bronze)
  for (const s of both) {
    // Each feather follows a curved shaft from the shoulder and tapers
    // across its final two sections. A second row overlaps the quills.
    for (const span of [1, 0.64])
      for (let j = 0; j < 12; j++) {
        const v = j / 11
        const feather = (t, w) => {
          const u = t * span,
            lift = sin(PI * u)
          const x = 0.29 + u * (1.12 + 2.74 * v + 0.38 * sin(PI * v)) + 0.23 * lift
          const y = 10.15 + 0.55 * v + u * (-0.41 + 3.43 * v) + lift * (0.3 + 0.58 * v)
          const d = z + 0.28 + u * (1.5 - v * 0.54) + 0.34 * lift - (span < 1 ? 0.15 : 0)
          const half = w * (0.069 + 0.205 * u)
          return [
            [0, -0.63],
            [-s, 0],
            [0, 0.63],
            [s, 0],
          ].map(([a, b]) => point(s * x, y + a * half, d + b * half))
        }
        let ring = feather(0, 0.98)
        for (const [t, w] of [
          [0.31, 1.05],
          [0.64, 1.18],
          [0.9, 1.07],
          [0.98, 0.69],
          [1, 0.09],
        ]) {
          const end = feather(t, w)
          wall(ring, end, j % 3 === 0 ? verdigris : bronze)
          ring = end
        }
      }
    // Eagles on the plaza's paired stone posts.
    const x = 13.82 * s
    box(x, 52, 1.55, 1.55, 0.52, 2.38, stone)
    box(x, 52, 1.78, 1.78, 2.38, 2.66, ivory)
    round(x, 3.28, 52, 0.43, 0.78, 0.56, ivory)
    round(x, 3.82, 51.68, 0.32, 0.29, 0.32, ivory)
    for (const d of both)
      for (let i = 0; i < 3; i++)
        beam([x, 3.45, 52], [x + d * (1.25 + i * 0.32), 3.3 + i * 0.42, 52.24], 0.38, 0.39, limestone)
    lantern(11.89 * s, 46, 0.29)
    lamp(s * 3.65, 1.84, 54.8, 0xffe1ac)
  }
  // A few pairs looking at Life, then walkers along the flat seawall
  // promenade. Keep the paths beyond the circular steps and lanterns.
  stand(-14, 57, 0.52, 1.34, 0)
  stand(-14, 58, 0.52, 1.62, 1)
  stand(5, 47, 0.52, -0.26, 8)
  stand(5.85, 47.3, 0.52, -0.7, 6)
  stand(12, 66, 0.52, -2.1, 3)
  stand(-9, 70, 0.52, 2.61, 5)
  stand(-8, 70, 0.52, 2.32, 11)
  walk(-62, 73.8, -23, 73.8, 0.43, 7, 1.14, 3, 0.17)
  walk(18, 73.6, 48, 73.6, 0.43, 2, 1.08, 2.7, 0.21)
  walk(18, 74.6, 48, 74.6, 0.43, 4, 1.08, 2.7, 0.23)
  stand(59, 76.7, 0.43, 0.14, 9)
  finish('Station approach · Memorial Park riverfront')
  finishVisitors('Memorial Park visitors', point(0, 0, -78))
}
