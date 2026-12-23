// The two sports blocks straddle A. Philip Randolph Blvd. Coordinates and
// rotations follow the street grid in geo.json. All dimensions are metres.
export function addArenaDistrict({ site, point, cap, wall, block, beam, disk, sign, triangle, paint }) {
  const cream = 0xfff3d7,
    stone = 0xd6d3c0,
    brick = 0xb65e47,
    red = 0x864536
  const navy = 0x18354b,
    glass = 0x38758d,
    trim = 0xacc6c8,
    steel = 0x486473
  const green = 0x195851,
    white = 0xfffdf0
  const pi = Math.PI
  const box = (x, z, w, d, y, h, c, bevel = 0) => block(w, d, y, y + h, c, { x, z, bevel })
  const line = (a, b, w, h, c) => beam(a, b, w, h, c)
  // Upper surfaces of an open strip. Pick winding in plan, independent
  // of whether a run of seats follows the first or third base line.
  function top(a, b, c, d, color) {
    paint.setHex(color)
    const [p, q, r, s] = [a, b, c, d].map((v) => point(...v))
    if ((b[0] - a[0]) * (c[2] - a[2]) > (b[2] - a[2]) * (c[0] - a[0])) {
      triangle(p, r, q)
      triangle(p, s, r)
    } else {
      triangle(p, q, r)
      triangle(p, r, s)
    }
  }
  function tree(x, z) {
    disk(x, z, 1.8, 0.5, 1.1, stone, 8)
    disk(x, z, 0.42, 1, 5, red, 6)
    const ring = (y, r) =>
      Array.from({ length: 7 }, (_, i) =>
        point(x + r * Math.cos((i * 2 * pi) / 7), y, z + r * Math.sin((i * 2 * pi) / 7)),
      )
    const low = ring(3, 2.5),
      mid = ring(6, 4.3),
      high = ring(9.7, 1.6)
    wall(low, mid, 0x4f984e)
    wall(mid, high, 0x79ae47)
    cap(high, 0x98bc5b)
  }
  function mast(x, z, h, angle) {
    disk(x, z, 1.2, 0.5, 2.8, stone, 8)
    disk(x, z, 0.47, 2.8, h + 2, steel, 8)
    const pos = (u, y, v = 0) => [
      x + Math.cos(angle) * u + Math.sin(angle) * v,
      y,
      z - Math.sin(angle) * u + Math.cos(angle) * v,
    ]
    for (const k of [-1, 1]) line(pos(0, h - 6), pos(4 * k, h), 0.3, 0.3, steel)
    for (let j = 0; j < 3; j++) {
      const y = h + 1.08 * j
      line(pos(-5, y), pos(5, y), 0.6, 0.88, navy)
      for (let i = -4; i <= 4; i++)
        line(pos(i * 1.05 - 0.4, y, 0.38), pos(i * 1.05 + 0.4, y, 0.38), 0.23, 0.72, white)
    }
  }

  // VyStar Veterans Memorial Arena. Long-span barrel roof over the bowl
  // and a brick and glass corner rotunda on the pedestrian approach.
  site(30.32559513, -81.6450234, 114, 0.267)
  box(11, -3, 189, 171, 0, 0.53, 0xe5d8c3, 8)
  box(-2, -17, 148, 116, 0.4, 24, brick, 7)
  box(-2, -17, 151, 119, 24, 1.6, cream, 8)
  box(-2, -17, 140, 108, 25, 5, steel, 5)
  for (const z of [-19, -6, 7, 20, 33]) box(-76, z, 8, 8, 0.6, 17, red)
  for (const z of [-65, -43, -21, 1, 23]) {
    box(-76.5, z, 1, 15, 8, 10, glass)
    for (const y of [8, 12, 16, 18]) box(-77.2, z, 0.5, 16, y, 0.48, trim)
  }
  // A shallow vault with reflective ribs, mechanical galleries and catwalks.
  const roof = (x, i, offset = 0) => [x, 30.1 + 8.6 * (1 - (i / 10) ** 2) + offset, -17 + i * 5.23]
  for (let i = -10; i < 10; i++) {
    top(roof(-74, i), roof(70, i), roof(70, i + 1), roof(-74, i + 1), i % 2 ? 0xe7e6db : 0xecece3)
    for (const x of [-73, 69]) {
      const low1 = roof(x, i),
        low2 = roof(x, i + 1)
      low1[1] = low2[1] = 27
      const face = [low1, roof(x, i), roof(x, i + 1), low2].map((v) => point(...v))
      paint.setHex(0x829fac)
      if (x < 0) face.reverse()
      triangle(face[0], face[1], face[2])
      triangle(face[0], face[2], face[3])
    }
    for (let x = -74; x <= 70; x += 9)
      line(roof(x, i, 0.24), roof(x, i + 1, 0.24), x === -74 || x === 70 ? 1.6 : 0.44, 0.45, 0xc2cacc)
  }
  for (const side of [-1, 1]) {
    const z = -17 + side * 53
    box(-2, z, 146, 2, 29, 1.7, cream)
    for (const x of [-54, -40, 29, 43]) {
      box(x, z, 10, 6, 26, 2, navy)
      box(x, z, 9, 5.5, 28, 1.6, trim)
      for (const dx of [-2, 2]) disk(x + dx, z, 1.5, 29.6, 29.86, steel, 10)
    }
  }
  // Steel-framed curtain walls alternate with masonry piers. A projecting
  // canopy covers the lower rows of entrance doors.
  function frontage(x, z, n, side) {
    const slab = (u, v, w, d, y, h, c) =>
      side ? box(x + v, z + u, d, w, y, h, c) : box(x + u, z + v, w, d, y, h, c)
    const width = 12 * n
    slab(0, -5, width, 10, 0.6, 22.8, red)
    slab(0, 0.2, width, 0.8, 2, 20, glass)
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) * 12 - width / 2
      if (j % 2) slab(u, 0.68, 11, 0.34, 7, 14.8, 0x4c8da5)
      for (const dx of [-3, 0, 3]) slab(u + dx, 1, 0.26, 0.45, 2, 20, trim)
      slab(u - 6, 1, 2.15, 3.3, 0.5, 23.5, brick)
      slab(u - 6, 1.2, 2.5, 3.6, 23.8, 0.7, cream)
      slab(u, 1, 9, 0.8, 0.55, 4.9, navy)
      for (const dx of [-3, -1, 1, 3]) slab(u + dx, 1.5, 1.56, 0.38, 1, 3.8, 0x92bbca)
      line(
        side ? [x + 3, 9, z + u] : [x + u, 9, z + 3],
        side ? [x + 7, 6, z + u] : [x + u, 6, z + 7],
        0.24,
        0.24,
        steel,
      )
    }
    for (const y of [5, 10, 14.5, 19]) slab(0, 1, width, 0.5, y, 0.45, trim)
    slab(0, 0, width + 2, 5, 22, 1.3, cream)
    slab(0, 4, width, 7, 5.5, 0.85, steel)
    slab(0, 7.4, width, 0.6, 5.7, 0.5, cream)
  }
  frontage(-7, 41, 11, false)
  frontage(72, -22, 8, true)
  box(69, 39, 34, 34, 0.55, 32, red, 5)
  box(69, 39, 32, 32, 31, 2, cream, 4)
  box(69, 39, 31, 31, 33, 4, glass, 4)
  for (const a of [0, pi / 2]) {
    for (let i = -2; i <= 2; i++) {
      const u = i * 5.45
      const panel = (w, d, y, h, c) =>
        a === 0 ? box(69 + u, 56, w, d, y, h, c) : box(86, 39 + u, d, w, y, h, c)
      panel(5.5, 0.65, 1, 30, 0x3c809d)
      panel(0.5, 1.12, 1, 35.5, cream)
    }
    for (let y = 5; y < 37; y += 4.6) {
      if (a === 0) box(69, 56.4, 26, 0.7, y, 0.45, trim)
      else box(86.4, 39, 0.7, 26, y, 0.45, trim)
    }
  }
  for (const offset of [-1, 1]) {
    box(69 + 14 * offset, 56, 2.7, 3, 1, 36, brick)
    box(86, 39 + 14 * offset, 3, 2.7, 1, 36, brick)
  }
  box(69, 39, 40, 40, 37, 0.95, steel, 3)
  box(69, 39, 40.4, 40.4, 38, 0.55, cream, 3)
  box(69, 39, 34, 34, 38.55, 0.7, 0xcbd6d2, 2)
  for (let i = 0; i < 3; i++) box(71, 59 + i * 1.6, 37 + i * 2, 9 - i * 1.6, 0.58, 0.85 - i * 0.22, stone)
  // Two perpendicular light boxes stand proud of the rotunda's mullions.
  box(69, 57.09, 23.48, 1.28, 23.39, 7.22, steel)
  box(87.09, 39, 1.28, 23.48, 23.39, 7.22, steel)
  sign('VyStar', 69, 27, 57.8, 23, 6.8, 0, white, navy)
  sign('VyStar', 87.8, 27, 39, 23, 6.8, pi / 2, white, navy)
  sign('VETERANS MEMORIAL ARENA', -2, 18.2, 44.1, 73, 5.7, 0, cream, red)
  sign('VETERANS MEMORIAL ARENA', 75.1, 16, -25, 62, 5, pi / 2, cream, red)
  for (const z of [54, 58, 75, 79]) box(-6, z, 151, 1.4, 0.53, 0.03, 0xc89379)
  for (const x of [-64, -44, -24, -4, 16, 36]) {
    box(x, 68, 15, 9, 0.53, 0.5, 0x81af5c, 2)
    tree(x, 68)
    box(x, 61, 6, 1, 0.55, 0.8, red)
    box(x + 10, 65, 0.24, 0.24, 0.53, 5.4, navy)
    box(x + 10, 65, 0.86, 0.86, 5.93, 1.1, cream)
    block(1.32, 1.32, 7.03, 7.58, navy, { x: x + 10, z: 65, scale: 0.18 })
  }
  for (const z of [-66, -44, -22, 0, 19]) tree(97, z)

  // VyStar Ballpark. The field opens to the northeast. The home dugout
  // side has continuous seating while the left field corner has a berm.
  site(30.32522543, -81.64283931, 111, 0.267)
  box(0, 0, 176, 198, 0, 0.47, 0xdfcdb0, 7)
  box(0, 0, 162, 187, 0.47, 0.1, 0x79b353, 10)
  const hx = -28,
    hz = 42,
    clay = 0xc67d50
  const player = (u, y, v) => [hx + u, y, hz - v]
  // Interpolate the foul poles and center field from the published wall distances.
  // https://www.mlb.com/news/featured/explore-121-financial-ballpark-home-of-the-jacksonville-jumbo-shrimp
  const arc = (i, y, offset = 0) => {
    const a = (pi / 2) * (1 - i / 24)
    const r = (317 + (8 * a) / pi + 86 * Math.sin(2 * a)) * 0.3048 - offset
    return player(r * Math.cos(a), y, r * Math.sin(a))
  }
  for (let i = 0; i < 24; i++) {
    const a = arc(i, 0.78, 5),
      b = arc(i + 1, 0.78, 5)
    // Alternating radial mowing bands and a red clay warning track.
    paint.setHex(i % 2 ? 0x60ae51 : 0x71bd5b)
    triangle(point(hx, 0.78, hz), point(...b), point(...a))
    top(a, b, arc(i + 1, 0.78), arc(i, 0.78), clay)
    line(arc(i, 2.4), arc(i + 1, 2.4), 0.7, 3.5, i % 4 === 1 ? 0x316776 : green)
    line(arc(i, 4.18), arc(i + 1, 4.18), 0.78, 0.32, 0xf2b945)
  }
  // The infield skin wraps around the back of the diamond.
  const bag = 27.43,
    rubber = 13.04
  const radius = 29,
    margin = 1.7,
    edge = Math.asin((rubber + margin) / radius)
  const dirt = [point(hx - margin, 0.92, hz + margin)]
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * (pi / 2 + 2 * edge) - edge
    dirt.push(point(hx + rubber + radius * Math.sin(a), 0.92, hz - rubber - radius * Math.cos(a)))
  }
  cap(dirt, clay)
  box(hx + bag / 2, hz - bag / 2, bag - 2 * margin, bag - 2 * margin, 0.93, 0.14, 0x5ea84b, 3.1)
  disk(hx + rubber, hz - rubber, 3.35, 1.07, 1.22, clay, 24)
  disk(hx + rubber, hz - rubber, 2.52, 1.22, 1.36, 0xd78b58, 24)
  disk(hx, hz, 4.7, 0.79, 1.12, clay, 24)
  // The batter's boxes straddle a line through home plate and the mound.
  for (const side of [-1, 1]) {
    const mark = (u, v) => [hx + (u + v * side) * Math.SQRT1_2, 1.21, hz + (v * side - u) * Math.SQRT1_2]
    for (const v of [0.48, 2.04]) line(mark(-1.4, v), mark(1.4, v), 0.17, 0.07, white)
    for (const u of [-1.4, 1.4]) line(mark(u, 0.48), mark(u, 2.04), 0.17, 0.07, white)
    const [x, , z] = mark(0, 12)
    disk(x, z, 1.8, 0.6, 0.83, clay, 20)
  }
  line(
    [hx + rubber - 0.52, 1.42, hz - rubber - 0.52],
    [hx + rubber + 0.52, 1.42, hz - rubber + 0.52],
    0.44,
    0.12,
    white,
  )
  for (const i of [0, 24]) {
    const [x, y, z] = arc(i, 1.15)
    line(player(0, y, 0), [x, y, z], 0.28, 0.1, white)
    disk(x, z, 0.32, 0.63, 23, 0xffbf17, 8)
  }
  for (const [u, v] of [
    [0, 0],
    [bag, 0],
    [0, bag],
    [bag, bag],
  ])
    box(hx + u, hz - v, 1, 1, 1.18, 0.18, white)
  for (const [x, z, w, d] of [
    [-40, 21, 4, 20],
    [-7, 54, 20, 4],
  ]) {
    box(x, z, w, d, 0.58, 2, navy)
    box(x, z, w + 0.7, d + 0.7, 2.58, 0.4, green)
  }
  // Grandstand wraps behind home plate into the brick base of the suites.
  function stand(i, y, r) {
    if (i < 4) return [hx - r, y, hz - 12 * (4 - i)]
    if (i > 12) return [hx + 12 * (i - 12), y, hz + r]
    const a = pi - ((i - 4) * pi) / 16
    return [hx + r * Math.cos(a), y, hz + r * Math.sin(a)]
  }
  for (let i = 0; i < 21; i++) {
    const rows = i >= 19 ? 8 : 14
    for (let j = 0; j < rows; j++) {
      const r = 17 + j * 1.04,
        y = 1.9 + j * 0.58
      top(
        stand(i, y, r),
        stand(i + 1, y, r),
        stand(i + 1, y + 0.55, r + 1.04),
        stand(i, y + 0.55, r + 1.04),
        j % 2 ? 0x215f66 : 0x154a54,
      )
      line(stand(i, y + 0.41, r + 0.76), stand(i + 1, y + 0.41, r + 0.76), 0.27, 0.48, 0x287b77)
    }
    line(stand(i, 2, 17), stand(i + 1, 2, 17), 0.6, 2.9, green)
    line(stand(i, 1.95, 17), stand(i, 2 + rows * 0.58, 17 + rows * 1.04), 1.05, 0.32, stone)
    const edge = 17 + rows * 1.04
    line(stand(i, 1.9 + rows * 0.58, edge), stand(i + 1, 1.9 + rows * 0.58, edge), 1.5, 0.65, cream)
  }
  // Suite level, roof seams, and shade supports.
  for (let i = 0; i < 20; i++) {
    const suites = i >= 1 && i < 18
    line(stand(i, 5.2, 38), stand(i + 1, 5.2, 38), 13, 9.6, brick)
    line(stand(i, 10, 38), stand(i + 1, 10, 38), 14, 1.1, cream)
    if (!suites) continue
    line(stand(i, 13.4, 38), stand(i + 1, 13.4, 38), 11, 5.7, glass)
    line(stand(i, 16.4, 38), stand(i + 1, 16.4, 38), 12, 0.7, cream)
    line(stand(i, 10, 32), stand(i, 17.5, 32), 0.77, 0.77, cream)
    line(stand(i, 1, 44), stand(i, 16.8, 44), 1.5, 1.6, red)
    top(
      stand(i, 18.7, 26),
      stand(i + 1, 18.7, 26),
      stand(i + 1, 16.9, 45),
      stand(i, 16.9, 45),
      i % 2 ? 0x247477 : 0x30656a,
    )
    line(stand(i, 18.7, 26), stand(i, 16.9, 45), 0.42, 0.55, 0x558483)
    line(stand(i, 18.7, 26), stand(i + 1, 18.7, 26), 0.42, 0.62, cream)
  }
  box(-65, 77, 19, 20, 0.5, 18.5, brick, 2)
  box(-65, 77, 20, 21, 19, 1.35, cream, 2)
  block(21, 22, 20.35, 24, green, { x: -65, z: 77, scale: 0.26 })
  box(-65, 87, 11, 1, 1, 8, navy)
  box(-65, 89, 16, 5, 8, 0.6, green)
  // Arched entrance gates below the suites, with brick piers and stone trim.
  box(19, 91, 102, 9, 0.47, 0.18, 0xe3c9aa)
  for (let x = -22; x < 68; x += 12) {
    box(x, 86.7, 8, 0.45, 0.64, 4.5, navy)
    const arch = (i, r) => [x - r * Math.cos((i * pi) / 8), 5.14 + r * 0.8 * Math.sin((i * pi) / 8), 87]
    for (let i = 0; i < 8; i++) {
      paint.setHex(navy)
      triangle(point(x, 5.14, 87), point(...arch(i + 1, 4)), point(...arch(i, 4)))
      line(arch(i, 4), arch(i + 1, 4), 0.45, 0.48, cream)
    }
    for (const u of [-4, -2, 0, 2, 4]) box(x + u, 87.12, 0.36, 0.44, 0.65, 4.5, cream)
    box(x, 87.12, 8, 0.42, 4.93, 0.37, cream)
  }
  box(8, 86.8, 34.46, 1.08, 11.13, 5.74, steel)
  sign('VyStar Ballpark', 8, 14, 87.4, 34, 5.4, 0, white, green)
  // Video board in left center, picnic umbrellas, grass berm and light racks.
  for (const x of [-14, 2, 18]) box(x, -79, 1.3, 1.3, 0.5, 9, steel)
  box(2, -79, 37, 2.5, 6, 15, navy)
  box(2, -79, 38, 2.6, 21, 0.8, cream)
  sign('JUMBO SHRIMP', 2, 16, -77.5, 34, 8, 0, white, 0x124e61)
  box(2, -77.5, 32, 0.3, 11, 0.65, 0xe76354)
  sign('1  2  3  4  5  6  7  8  9    R  H  E', 2, 8.8, -77.5, 32, 2.8, 0, 0xffdf8b, navy)
  block(30, 49, 0.56, 4, 0x78b949, { x: -60, z: -34, bevel: 5, scale: 0.82 })
  for (const x of [-71, -62, -53])
    for (const z of [-19, -29, -39]) {
      disk(x, z, 0.21, 4, 7.2, steel, 5)
      disk(x, z, 2.7, 7.2, 7.7, (x + z) % 2 === 0 ? 0xf4de9d : 0xe15b42, 9)
    }
  box(-51, -64, 26, 10, 0.6, 4.6, brick)
  block(28, 12, 5.2, 8, 0xb68e54, { x: -51, z: -64, scale: 0.58 })
  // St. Andrew's sits inside the same map exclusion as the left-field berm.
  box(-66, -85, 19, 12, 0.57, 8.6, brick)
  for (const side of [-1, 1]) {
    const z = -85 + 6.5 * side
    top([-76, 9, z], [-56, 9, z], [-56, 14, -85], [-76, 14, -85], steel)
    for (const x of [-73, -69, -65, -61]) {
      box(x, -85 + 6 * side, 1.7, 0.4, 3, 4, navy)
      box(x, -85 + 6 * side, 2, 0.5, 7, 0.5, cream)
    }
    paint.setHex(brick)
    const x = -66 + 9.5 * side
    triangle(point(x, 9, -85 - 6 * side), point(x, 14, -85), point(x, 9, -85 + 6 * side))
  }
  box(-57, -81, 6.5, 6.5, 0.57, 15, red)
  box(-57, -81, 7, 7, 15.57, 0.65, cream)
  block(7, 7, 16.22, 22, steel, { x: -57, z: -81, scale: 0.08 })
  box(-57, -77.7, 2.5, 0.5, 0.57, 5, navy)
  for (const x of [23, 40, 57, 74]) tree(x, -86)
  for (const z of [-70, -47, -26, -6, 14, 33]) tree(80, z)
  for (const [x, z, h, angle] of [
    [-78, -6, 35, 1.5],
    [-76, 66, 39, 2.1],
    [-24, 92, 39, pi],
    [64, 85, 35, 3.6],
    [80, -21, 31, -1.3],
    [-29, -82, 31, 0.4],
  ])
    mast(x, z, h, angle)
}
