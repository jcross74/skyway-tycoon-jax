import { parkedCar } from './parked-cars.js'

// The local x axis points seaward. Endpoints and the hotel and shop footprints
// follow the same OSM extract as the station planner.
export function addBeaches(kit) {
  const { site, point, cap, block, disk, beam, sign, palm, lamp, both } = kit
  const place = (x, z, radius, angle = 0) => site(30.325 - z / 110900, x / 96150 - 81.66, radius, angle)
  const box = (x, z, width, depth, y, height, color, bevel = 0) =>
    block(width, depth, y, y + height, color, { x, z, bevel })
  const white = 0xfff7e8,
    concrete = 0xcccac1,
    blue = 0x236982,
    teal = 0x298b91,
    wood = 0xbc8050,
    rail = 0x956444,
    sand = 0xffe3b1,
    shade = 0xd7bc95,
    glass = 0x38758d,
    dark = 0x234055
  const colors = [0xea5844, 0x36b3c2, 0xe6b437, 0x287fb6]
  function shadeUmbrella(x, z, y, tint, r) {
    box(x, z, 0.14, 0.14, y, 2.1, wood)
    const tip = point(x, y + 2.55, z)
    const rim = (i) =>
      point(x + r * Math.cos((i * Math.PI) / 5), y + 1.96, z + r * Math.sin((i * Math.PI) / 5))
    for (let i = 0; i < 10; i++) cap([tip, rim(i), rim(i + 1)], i % 2 ? tint : white)
  }
  function light(x, z, y) {
    box(x, z, 0.22, 0.22, y, 3.55, dark)
    box(x, z, 0.52, 0.52, y + 3.55, 0.48, 0xffe690)
    box(x, z, 0.76, 0.76, y + 4.03, 0.13, dark)
    lamp(x, y + 3.79, z, 0xffbe70)
  }
  // A broken fringe of white water follows the wet sand. The open ocean
  // beyond the breakers uses the game's live ripple layer.
  function beach(shore, length, slope) {
    const edge = (z) => shore + slope * z + 1.2 * Math.sin(z * 0.13) + 0.65 * Math.sin(z * 0.39)
    const ribbon = (a, b, y, c, left, right, step) => {
      for (let z = a; z < b; z += step) {
        const next = Math.min(z + step, b)
        cap(
          [
            point(left(z), y, z),
            point(right(z), y, z),
            point(right(next), y, next),
            point(left(next), y, next),
          ],
          c,
        )
      }
    }
    ribbon(
      -length,
      length,
      0.12,
      sand,
      (z) => edge(z) - 83,
      (z) => edge(z) - 7,
      4,
    )
    ribbon(-length, length, 0.13, 0xe6c697, (z) => edge(z) - 7, edge, 4)
    ribbon(-length, length, 0.14, 0x9be3dc, edge, (z) => edge(z) + 8 + Math.sin(z * 0.17), 4)
    ribbon(-length, length, 0.17, white, edge, (z) => edge(z) + 1.4 + Math.cos(z * 0.8), 1.8)
    for (let i = 0; i < 3; i++) {
      const wave = (z) => edge(z) + 14 + i * 17 + Math.sin(z * 0.094 + i) * 2.6
      for (let start = -length + i * 12; start < length - 28; start += 41 + i * 11) {
        const end = start + 24 + 3 * Math.sin(start)
        ribbon(start, end, 0.18, 0x84dbdc, wave, (z) => wave(z) + 3.2, 3)
        ribbon(start + 2, end - 1, 0.2, 0xf0fffe, wave, (z) => wave(z) + 1 + Math.cos(z * 0.74) * 0.79, 1.5)
      }
    }
    for (let i = -Math.floor(length / 33); i <= Math.floor(length / 33); i++) {
      if (!i) continue
      const z = i * 30 + Math.sin(i * 31) * 7,
        x = edge(z) - 33 + Math.sin(i * 13) * 20
      for (let j = 0; j < (i % 3 === 0 ? 1 : 3); j++) {
        const u = x + Math.cos(i * 73 + j) * 6,
          v = z + j * 5.8
        shadeUmbrella(u, v, 0.15, colors[Math.abs(i + j) % 4], 1.95)
        box(u + 1.8, v + 0.5, 2.8, 1.35, 0.15, 0.09, white)
        box(u + 2.65, v + 0.5, 0.32, 1.35, 0.24, 0.035, colors[Math.abs(i + j) % 4])
      }
    }
  }

  // Jacksonville Beach Fishing Pier, built on the alignment of the earlier
  // pier and raised over its outer spans after the 2016 storm.
  // https://wginc.com/projects/jacksonville-beach-pier
  // https://etminc.com/project/jacksonville-beach-pier-replacement/
  place(26176, 3486, 112)
  place(25988, 3519, 54, -0.172)
  beach(119, 368, 0.018)
  box(-3, 0, 6, 335, 0.04, 0.36, 0xe8d7b8)
  box(-36, -47, 53, 92, 0.03, 0.22, 0x879297, 4)
  for (const side of both) {
    const x = -36 + side * 19
    for (let i = 0; i <= 15; i++) box(x, i * 5.4 - 87, 12, 0.17, 0.25, 0.045, white)
    for (let i = 0; i < 15; i++)
      if ((i + side) % 3) {
        const z = i * 5.4 - 84.3
        parkedCar(kit, x, z, .25, side > 0 ? 0 : Math.PI, [0x414d64, white, 0xbc4835, blue][(i + side + 2) % 4])
      }
    for (let i = 1; i <= 8; i++) {
      const z = side * i * 16
      palm(-9, z, 0.12, 7 + Math.sin(z) * 1.4)
      light(-0.6, z, 0.4)
      box(1.8, z, 2.3, 8, 0.1, 0.54, shade, 0.5)
      box(1.8, z, 2, 7.6, 0.65, 0.26, 0x78a051, 0.42)
    }
    // Paths from the boardwalk cut through the dune line.
    for (const v of [53, 123]) box(21, side * v, 42, 3.6, 0.06, 0.28, 0xdaba8b)
    for (let i = 0; i < 28; i++) {
      const z = side * (14 + i * 6)
      if (Math.min(Math.abs(z - 53 * side), Math.abs(z - 123 * side)) < 6) continue
      block(13, 9, 0.1, 1.3 + Math.cos(i) * 0.6, shade, { x: 24, z, bevel: 2.6, scale: 0.55 })
      block(9.5, 6, 0.1, 1.3 + Math.cos(i) * 0.6, 0x97b356, { x: 19, z: z - 1.75, bevel: 2, scale: 0.66 })
    }
  }
  // Ramp climbs to the entrance pavilion, with a second gentle rise above
  // the surf. Girders and rails follow the same profile as the timber deck.
  const deck = (x) => 0.48 + Math.min(1, x / 32) * 3.25 + Math.max(0, Math.min(1, (x - 64) / 128)) * 4.85
  for (let i = 0; i < 48; i++) {
    const x = i * 8,
      h = deck(x),
      end = deck(x + 8)
    const span = (z, dy, w, d, c) => beam([x, h + dy, z], [x + 8, end + dy, z], w, d, c)
    span(0, -0.17, 6.2, 0.34, 0xcba072)
    for (let t = 0; t < 8; t += 1.6) box(x + t, 0, 0.12, 6.17, deck(x + t) - 0.033, 0.066, rail)
    if (i > 0) {
      const pileCount = i < 14 ? 3 : 4
      for (let k = 0; k < pileCount; k++)
        box(x, -2.5 + (5 * k) / (pileCount - 1), 0.66, 0.66, -0.18, h - 0.76, concrete)
      box(x, 0, 1.2, 6.88, h - 1.47, 0.58, 0xbababa)
    }
    for (const side of both) {
      span(side * 2.47, -0.64, 0.78, 0.65, concrete)
      if (side === 1 && i >= 4 && i < 6) continue
      const z = 2.98 * side
      for (let j = 0; j < 8; j += 2) box(x + j, z, 0.19, 0.21, deck(x + j) - 0.2, 1.45, rail)
      span(z, 1.21, 0.2, 0.19, rail)
      span(z, 0.65, 0.11, 0.11, wood)
    }
    if (i > 1 && i % 3 === 0) {
      const side = i % 2 ? 1 : -1
      light(x, side * 2.7, h)
      box(x, -side * 2.3, 2.5, 0.78, h, 0.63, teal)
      box(x, -side * 2.3, 2.7, 0.9, h + 0.63, 0.12, white)
    }
  }
  // Bait shop at the point where the access ramp meets the promenade.
  box(40, 8.5, 16, 11, 2.92, 0.8, concrete)
  for (const x of [33, 40, 47]) for (const z of [4, 13]) box(x, z, 0.62, 0.62, 0, 2.92, concrete)
  box(40, 8.6, 13.6, 9.1, 3.73, 3.8, 0xf5dfb1)
  box(40, 13.2, 11.2, 0.23, 4.7, 1.91, glass)
  for (const x of [34.6, 38.2, 41.8, 45.4]) box(x, 13.4, 0.23, 0.29, 4.7, 1.91, white)
  box(40, 8.6, 15, 11, 7.53, 0.32, white)
  block(15, 11, 7.85, 10.6, teal, { x: 40, z: 8.6, scale: 0.12 })
  sign('BAIT & TACKLE', 40, 7.04, 13.27, 9.4, 0.77, 0, white, blue)
  for (const side of both) box(30, side * 2.91, 0.54, 0.54, deck(30), 4.98, white)
  box(30, 0, 0.58, 7.2, 7.25, 1.75, blue)
  for (const side of both)
    sign('JAX BEACH PIER', 30 + side * 0.31, 8.12, 0, 7, 1.45, (side * Math.PI) / 2, white, blue)

  // Wider fishing platform at the seaward end.
  const end = deck(384)
  box(390, 0, 12.1, 15.2, end - 0.78, 0.73, concrete)
  box(390, 0, 12, 15.2, end - 0.05, 0.05, 0xcba072)
  for (const side of both) {
    for (const x of [385, 394])
      for (const z of [2.5, 6.55]) box(x, side * z, 0.74, 0.74, 0, end - 0.78, concrete)
    for (const x of [384.2, 396]) {
      const near = x === 396 ? 0 : 3
      box(x, (side * (near + 7.4)) / 2, 0.24, 7.4 - near, end + 1, 0.21, rail)
      for (let z = near; z < 7.4; z += 2) box(x, side * z, 0.2, 0.2, end, 1.15, rail)
    }
    for (let x = 384; x <= 396; x += 2) box(x, side * 7.4, 0.2, 0.2, end, 1.18, rail)
    box(390, side * 7.4, 12.1, 0.22, end + 1, 0.21, rail)
    light(385, side * 6.55, end)
  }
  // Low silhouettes along the rail and thin rods projecting over the water.
  for (let i = 0; i < 26; i++) {
    const x = i < 22 ? 63 + i * 14.75 + Math.sin(i * 11) * 3.8 : 387 + (i % 2) * 5
    const side = i % 4 < 2 ? 1 : -1,
      z = side * (i < 22 ? 2.3 : 6.6),
      y = deck(x)
    for (const leg of both) box(x + leg * 0.13, z, 0.15, 0.22, y, 0.83, dark)
    box(x, z, 0.52, 0.33, y + 0.77, 0.65, colors[i % 4])
    box(x, z, 0.3, 0.3, y + 1.42, 0.32, 0xbc8263)
    box(x, z + 0.05 * side, 0.41, 0.42, y + 1.74, 0.11, white)
    beam([x, y + 1, z], [x + 0.9, y + 2.38, z + side * 3.62], 0.065, 0.065, dark)
  }
  kit.finish?.('Jacksonville Beach Pier')

  // At Atlantic Boulevard the two beach towns share the same walk to the
  // ocean. The roundabout and shops sit west of the two oceanfront hotels.
  // https://www.visitjacksonville.com/directory/beaches-town-center/
  place(25501, 38, 19, -0.117)
  beach(122, 185, -0.005)
  place(25416, 34, 63)
  disk(22.2, 3, 3.7, 0.07, 0.42, white)
  disk(22.2, 3, 3.3, 0.42, 0.52, 0x83aa51)
  palm(22.2, 3, 0.52, 8.5)
  box(69, 4, 68, 11, 0.03, 0.22, 0xd8c3a7)
  box(69, 4, 68, 6, 0.25, 0.03, 0xf2e5cb)
  for (const side of both)
    for (let x = 42; x <= 98; x += 14) {
      palm(x, 4 + side * 6.5, 0.1, 7 + Math.cos(x))
      light(x - 4, 4 + side * 4, 0.25)
    }
  for (let i = 0; i < 10; i++) {
    for (const x of [-57, -33]) box(x, -1 + i * 1.3, 3.6, 0.6, 0.19, 0.035, white)
    box(-52 + i * 1.4, 17, 0.66, 3.7, 0.19, 0.035, white)
  }
  box(45, -5, 24, 0.54, 3.6, 2.2, blue)
  sign('BEACHES TOWN CENTER', 45, 4.7, -4.69, 23, 1.8, 0, white, blue)
  for (const x of [34, 56]) box(x, -5, 0.45, 0.45, 0, 3.65, white)

  // Dune House along Ocean Boulevard with sea-glass window bays and the
  // entrance on the south side. https://www.mybeachestowncenter.com/one-ocean-resort-and-spa
  place(25446, -12, 42, -0.163)
  box(3, -1, 86, 69, 0.02, 0.23, 0xe9d8b8, 4)
  box(-1, -1, 55, 59, 0.25, 5.9, 0xefd8b7, 1.8)
  box(-1, -1, 56, 60, 6.15, 0.47, white, 2)
  box(5, -2, 24, 60, 6.62, 23.8, 0xe2b98b)
  for (let i = 0; i < 7; i++) {
    const y = 6.62 + 3.4 * i
    for (const side of both) {
      box(5 + side * 12.2, -2, 0.65, 59.5, y + 0.28, 2.92, i % 3 === 0 ? 0x76a2a4 : 0x51808a)
      box(5, -2 + side * 30.2, 23.8, 0.55, y + 0.28, 2.92, glass)
    }
    box(5, -2, 26, 61.5, y + 3.2, 0.24, white)
  }
  for (const side of both) {
    for (let z = -32; z <= 28; z += 5) box(5 + side * 12.78, z, 0.62, 0.63, 6.62, 24.3, white)
    for (let x = -7; x <= 17; x += 4) box(x, -2 + side * 30.55, 0.42, 0.77, 6.62, 24.3, white)
  }
  box(5, -2, 27, 62, 30.85, 0.8, white)
  box(5, -2, 25, 59, 31.65, 0.27, 0xbeb9b0)
  box(5, -13, 9, 13, 31.92, 2.12, concrete)
  for (const x of [0.1, 5.2, 10.3]) {
    box(x, 8, 4.2, 5.8, 31.92, 1.14, 0x99abb3)
    disk(x, 8, 1.56, 33.06, 33.14, 0x506674, 10)
  }
  box(-15, -3, 10, 11, 6.62, 14, 0xeec59e)
  box(-15, -3, 11, 12, 20.62, 0.7, white)
  box(-15, 15, 10, 8, 6.62, 9.2, glass)
  box(-15, 15, 11, 9, 15.82, 0.7, white)
  for (const x of [-21, -4]) box(x, 32, 0.64, 0.64, 0.25, 4.7, wood)
  box(-12.5, 29, 22, 8, 4.95, 0.7, 0xb3966d)
  box(5, 29.3, 24, 0.44, 6.1, 2.5, dark)
  sign('DUNE HOUSE', 5, 7.4, 29.58, 20.4, 2, 0, white, dark)
  for (const z of [-24, -10, 6, 22]) {
    palm(-32, z, 0.25, 9.6)
    palm(37, z, 0.25, 8)
  }
  box(33, -18, 9, 17, 0.25, 0.24, white, 3)
  box(33, -18, 8, 16, 0.49, 0.09, 0x39cddd, 3)
  for (let i = 0; i < 3; i++) shadeUmbrella(31, 3 + i * 7, 0.25, teal, 2.1)

  // Seahorse Oceanfront Inn wraps its low wings around the pool and Lemon Bar.
  // https://www.seahorseoceanfrontinn.com/
  place(25468, 91, 41, -0.133)
  box(4, 0, 61, 69, 0.01, 0.21, 0xe9ccad, 2)
  box(-16, -1, 14, 66, 0.22, 6.8, white)
  box(1, -25, 45, 16, 0.22, 6.8, white)
  for (const y of [0.22, 3.62]) {
    box(-8, -2, 2.8, 64, y, 0.28, 0xc0e3da)
    for (let z = -14; z <= 28; z += 6) box(-8.92, z, 0.22, 4.8, y + 0.53, 2.3, 0x75adb5)
    for (let x = -6; x <= 18; x += 6) box(x, -16.9, 5, 0.33, y + 0.53, 2.3, 0x75adb5)
  }
  for (let z = -14; z <= 28; z += 6) box(-6.6, z, 0.21, 0.23, 0.22, 6.8, white)
  box(-15, -1, 18, 67, 7.02, 0.44, 0x9bcac9)
  box(1, -25, 46, 18, 7.46, 0.44, 0x9bcac9)
  box(10, 3, 12, 21, 0.22, 0.24, white, 4)
  box(10, 3, 11, 20, 0.46, 0.1, 0x32cde0, 4)
  for (let z = -6; z <= 12; z += 3) box(0.65, z, 3.2, 1.22, 0.22, 0.38, white)
  for (const x of [-1.8, 24.4]) for (let z = -7; z <= 20; z += 9) shadeUmbrella(x, z, 0.22, 0xf8b525, 2.3)
  box(10, 25, 18, 10, 0.22, 3.7, wood)
  block(20, 12, 3.92, 6.8, 0xe6a758, { x: 10, z: 25, scale: 0.24 })
  sign('LEMON BAR', 10, 3, 30.06, 14, 1.45, 0, white, teal)
  for (const z of [-27, -10, 16, 26]) palm(30, z, 0.22, 7)

  // Ocean Boulevard shopfronts flank First Street on both sides of the line.
  place(25337, 36, 51)
  for (const [x, z, name, tint, side] of [
    [-28, -22, 'SURF', teal, 1],
    [-8, -22, 'KITCHEN', 0xc56d4b, 1],
    [12, -22, 'PIZZA', blue, 1],
    [4, 31, 'IGUANA', 0x6b9943, -1],
    [20, 31, 'FISH CAMP', teal, -1],
  ]) {
    const width = side === 1 ? 19.9 : 15.9
    const front = z + side * 10
    box(x, z, width, 20, 0.12, 7.4, 0xf1d7b0)
    box(x, z, width - 0.3, 19.4, 7.52, 0.45, 0x9aa7a5)
    box(x, front, width - 0.25, 0.52, 7, 0.9, white)
    for (const s of both) box(x + s * (width / 2 - 0.37), front, 0.53, 0.55, 0.12, 7.25, tint)
    box(x, front, width - 2, 0.31, 0.42, 3.63, glass)
    box(x, front + side * 1.32, width - 1, 2.5, 3.95, 0.41, tint)
    sign(name, x, 5.7, front + side * 0.28, width - 3, 2, side === 1 ? 0 : Math.PI, white, tint)
    palm(x, front + side * 5, 0.12, 6.1)
  }
}
