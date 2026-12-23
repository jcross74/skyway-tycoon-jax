// Local positions in projected metres, matched to footprints and park boundaries
// in geo.json (© OpenStreetMap contributors). Each model faces its street or lawn.
export function addNeighborhoods({
  site,
  point,
  wall,
  cap,
  block,
  beam,
  sign,
  disk,
  terrace,
  both,
  paint,
  triangle,
  palm,
}) {
  const ivory = 0xffeed1,
    white = 0xfffbee,
    sand = 0xe5c89d,
    concrete = 0xc3c6bd
  const bronze = 0x317366,
    glass = 0x36627b,
    ink = 0x223e52,
    red = 0xd53736,
    blue = 0x204891
  const brick = 0xb75b40,
    peach = 0xf9b883,
    gold = 0xffbf38,
    grass = 0x79b854
  const { PI, sin, cos } = Math,
    tau = 2 * PI
  const at = (x, z, r, angle = 0) => site(30.325 - z / 110900, -81.66 + x / 96150, r, angle)
  const box = (x, z, w, d, y, top, c) => block(w, d, y, top, c, { x, z })
  const oval = (x, z, w, d, y, n = 32) =>
    Array.from({ length: n }, (_, i) => point(x + w * cos((tau * i) / n), y, z + d * sin((tau * i) / n)))
  const ground = (p, y, c) =>
    cap(
      p.map(([x, z]) => point(x, y, z)),
      c,
    )
  const walk = (x, z, u, v, width, y = 0.31, c = ivory) => beam([x, y, z], [u, y, v], width, 0.12, c)
  function oak(x, z, h) {
    disk(x, z, 0.72, 0, h * 0.8, 0x865e41, 6)
    const crown = (r, y) => oval(x, z, h * r, h * r, h * y, 7)
    wall(crown(0.26, 0.35), crown(0.56, 0.65), 0x318259)
    wall(crown(0.56, 0.65), crown(0.33, 0.96), 0x559d45)
    cap(crown(0.33, 0.96), 0x76b54a)
  }
  function roof(x, z, r, y, h, c, n = 8) {
    const tip = oval(x, z, 0.18, 0.18, y + h, n)
    wall(oval(x, z, r, r, y, n), tip, c)
    cap(tip, c)
  }
  function bench(x, z) {
    for (const d of both) box(x + 1.15 * d, z, 0.28, 0.82, 0, 1.03, ink)
    box(x, z, 3.3, 0.9, 0.98, 1.16, 0xc57f4d)
    box(x, z - 0.38, 3.3, 0.17, 1.13, 1.82, 0xcb8959)
  }

  // Brooklyn. The YMCA's cantilevered oval roof and river-facing curtain wall.
  // https://www.rsandh.com/wp-content/uploads/2021/04/RSandH_Design_Vol1.pdf#page=15
  at(-1061, 463, 35)
  at(-1094, 421, 45, -0.63)
  terrace(0, 5, 67, 66, 8, 0, 0, 0.26, 0xe6cfb2)
  walk(-15, 36, 14, 66, 4)
  walk(14, 35, 34, 58, 4)
  // Northbank Riverwalk follows the bend at the YMCA's east lawn.
  walk(-63, 64, 22, 67, 7, 0.45, sand)
  walk(20, 67, 45, 53, 7, 0.44, sand)
  walk(43, 53, 91, 44, 7, 0.43, sand)
  for (const x of [-44, -26, -8, 17]) {
    palm(x, 58, 0, 9)
    bench(x, 64)
  }
  box(-11, 0, 35, 56, 0, 13, brick)
  box(-11, 0, 36, 57, 13, 13.8, white)
  box(-11, 0, 32, 53, 13.8, 14, concrete)
  for (let i = 0; i < 5; i++) {
    box(-11, -26.4 + i * 13.2, 36, 1.4, 0, 13.1, ivory)
    if (i < 4) box(-28.6, -19.8 + i * 13.2, 0.55, 11, 2, 11.8, 0x598999)
  }
  box(9, -7, 34, 37, 0, 14, 0x78bdcb)
  const deck = (y, w, d) => oval(12, 7, w, d, y)
  for (const y of [0, 6, 12]) {
    wall(deck(y, 18, 23), deck(y + 5.5, 18, 23), y === 6 ? 0x58a9b7 : 0x3d7f9c)
    wall(deck(y + 5.45, 18.4, 23.4), deck(y + 6, 18.4, 23.4), white)
  }
  for (let i = 0; i <= 13; i++) {
    const a = -1.08 + i * 0.235
    box(12 + 18 * cos(a), 7 + 23 * sin(a), 0.58, 0.58, 0, 18, ivory)
  }
  wall(deck(17.9, 22, 27), deck(18.94, 22, 27), white)
  cap(deck(18.94, 22, 27), white)
  cap(deck(19, 20, 25), 0xcedae0)
  box(-8, 28.2, 18, 0.8, 0, 15.8, ivory)
  sign('YMCA', -8, 11.5, 28.7, 13, 4, 0, blue)
  for (const x of [-26, -18, 3, 22]) palm(x, 34, 0, 10)
  for (const x of [-19, -11]) box(x, -6, 5, 9, 14, 15.55, 0xa9b5b8)

  // Riverside. The Olmsted oval, riverside balustrade and winged figure of Life.
  // https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/memorial-park
  at(-1868, 1593, 92, -0.25)
  box(0, 0, 162, 158, 0, 0.24, 0x86c267)
  cap(oval(0, -7, 66, 55, 0.36, 56), ivory)
  cap(oval(0, -7, 60, 49, 0.42, 56), grass)
  box(0, 72, 162, 13, 0.32, 0.58, sand)
  box(0, 78, 162, 1, 0.57, 1, ivory)
  box(0, 78, 162, 1, 2.2, 2.55, white)
  for (let i = -40; i <= 40; i++) box(i * 2, 78, i % 4 === 0 ? 1.2 : 0.48, 0.9, 1, 2.35, ivory)
  for (const k of both) {
    walk(53 * k, -34, 77 * k, -79, 5)
    walk(49 * k, 25, 70 * k, 69, 5)
    walk(41 * k, 36, 10 * k, 62, 5)
    for (let i = 0; i < 8; i++) oak(k * (69 + sin(i * 3) * 4), -53 + i * 15, 11 + cos(i * 2) * 3)
    for (let i = 0; i < 4; i++) {
      oak(k * (14 + i * 13), -69 + cos(i * 3) * 5, 12 + (i % 3))
      palm(k * (24 + i * 13), 60, 0.25, 11 + 2 * (i % 2))
    }
    for (let i = 0; i < 3; i++) bench(k * (27 + i * 12), 67)
  }
  walk(0, -80, 0, -57, 9)
  walk(0, 43, 0, 65, 9)
  disk(0, 59, 16, 0.32, 0.54, ivory)
  disk(0, 59, 11, 0.54, 1.32, concrete)
  disk(0, 59, 10, 1.32, 1.38, 0x62c6cf)
  disk(0, 59, 5, 1.38, 2.15, ivory)
  block(6.3, 6.3, 2.15, 3.82, sand, { z: 59, scale: 0.84 })
  // Bronze globe and outstretched wings, enlarged slightly for the map camera.
  const globe = (r, h) => oval(0, 59, r, r, h, 12)
  wall(globe(1.4, 3.8), globe(2.38, 5.5), bronze)
  wall(globe(2.38, 5.5), globe(1.35, 7.25), 0x418476)
  cap(globe(1.35, 7.25), bronze)
  for (const k of both) {
    beam([0.69 * k, 7.12, 59], [0, 9.5, 59], 0.53, 0.48, bronze)
    beam([0.4 * k, 10.72, 59], [2.85 * k, 11.36, 58.8], 0.33, 0.36, bronze)
    for (let j = 0; j < 4; j++)
      beam([0.45 * k, 9.9 + j * 0.34, 59.3], [(3 + j * 0.66) * k, 10.9 + j * 1.1, 60], 0.55, 0.83, 0x498971)
  }
  block(0.91, 0.83, 9.1, 11.01, bronze, { z: 59, scale: 1.6 })
  disk(0, 59, 0.57, 11, 12.08, bronze, 7)

  // The Shoppes of Avondale along St. Johns Avenue. Alternating parapets,
  // shaded shop windows, projecting striped awnings and pavement dining.
  // https://www.moderncities.com/article/2020-nov-walkable-jacksonville-shoppes-of-avondale
  for (let i = -2; i <= 2; i++) at(-4286 - i * 10, 3234 + i * 10, 13)
  at(-4286, 3234, 17, 2.34)
  box(0, 8, 70, 9, 0, 0.29, ivory)
  const fronts = [0xe59f6d, 0xffefce, 0xffd598, 0xbdddc9, 0xe7a889]
  const canopies = [bronze, red, 0x263f49, 0x357596, 0x9e3631]
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 14,
      h = [8, 7.4, 11, 8.4, 7.8][i],
      c = fronts[i]
    box(x, -2, 13.9, 20, 0, h, c)
    box(x, -2, 14, 20.6, h - 0.43, h + 0.29, ivory)
    box(x, -2, 13, 19, h + 0.29, h + 0.42, 0xb8b3a7)
    box(x, 8, 12, 0.28, 0.53, 4.48, glass)
    for (let j = -3; j <= 3; j++) box(x + j * 1.98, 8.15, 0.16, 0.24, 0.4, 4.6, ivory)
    box(x, 8.3, 2, 0.35, 0.3, 3.65, ink)
    box(x, 8.1, 13.8, 0.61, 5.1, 5.39, ivory)
    for (let j = 0; j < 13; j++)
      beam([x - 6 + j, 4.87, 8.1], [x - 6 + j, 3.59, 10.59], 1, 0.24, j % 2 && i % 2 ? white : canopies[i])
    box(x, 10.66, 13, 0.3, 3.1, 3.58, canopies[i])
    if (i === 2) {
      box(x, 7.7, 10, 1, 11, 11.75, c)
      box(x, 7.7, 7, 1, 11.74, 12.54, c)
      for (let j = -2; j <= 2; j++) box(x + j * 2.3, 8.1, 1.64, 0.32, 6.32, 9.5, glass)
    } else {
      box(x, 8, 7, 0.36, 5.96, 6.9, canopies[i])
      box(x, 8.2, 5.7, 0.1, 6.27, 6.53, ivory)
    }
    box(x, -3, 3, 4, h + 0.42, h + 1.1, concrete)
    if (i % 2 === 0) {
      disk(x + 4, 11, 1.14, 0.3, 1.2, sand, 8)
      disk(x + 4, 11, 0.1, 1.2, 3.1, bronze, 6)
      roof(x + 4, 11, 1.83, 2.94, 0.86, gold)
    }
  }
  for (const x of [-33, -19, 7, 28]) palm(x, 11.5, 0.3, 8)

  // Springfield's Klutho Park bandstand, on the octagonal footprint near 3rd Street.
  // https://cityclts.coj.net/docs/2016-0387/Reports/Staff%20Report%20FINAL.pdf#page=26
  at(187, -1568, 47, 0.08)
  disk(0, 9, 29, 0.05, 0.24, grass, 36)
  disk(0, 5, 18, 0.24, 0.37, sand, 32)
  cap(oval(0, 8, 33, 28, 0.3), ivory)
  cap(oval(0, 8, 29, 24, 0.34), grass)
  walk(0, -23, 0, 34, 5, 0.46)
  walk(-30, 3, 31, 3, 4, 0.44)
  walk(-23, -8, -46, -23, 4, 0.42)
  walk(25, 22, 51, 32, 4, 0.42)
  walk(49, 32, 54, 99, 4, 0.41)
  disk(0, 0, 9, 0.52, 1.92, brick, 8)
  disk(0, 0, 9.2, 1.9, 2.3, ivory, 8)
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4,
      x = 7.8 * cos(a),
      z = 7.8 * sin(a)
    box(x, z, 1.03, 1.03, 2.3, 7.9, ivory)
    box(x, z, 1.37, 1.37, 2.3, 3.55, white)
    box(x, z, 1.58, 1.58, 7.3, 8, white)
    if (i !== 2) {
      const pos = (r, h) => [r * cos(a + PI / 8), h, 5 + r * sin(a + PI / 8)]
      beam(pos(15, 0.76), pos(22, 0.76), 1.45, 0.68, ivory)
    }
  }
  for (let i = 0; i < 7; i++) box(0, 12.6 - i * 0.61, 5, 0.65, 0.48, 0.72 + i * 0.25, ivory)
  disk(0, 0, 10, 7.9, 8.55, white, 8)
  roof(0, 0, 10.36, 8.5, 4.54, 0x226c57)
  disk(0, 0, 0.29, 12.78, 14.29, gold, 8)
  for (let i = 0; i < 3; i++) for (const k of both) bench(5 * k, 15 + 4 * i)
  for (const x of [-28, -17, 17, 28]) oak(x, -6 + 3 * cos(x), 11 + 3 * sin(x))

  // San Marco Square. The cinema's gold fins and neon marquee survive
  // above the pizza restaurant's street tables.
  // https://digitalcommons.unf.edu/historical_architecture_main/3371/
  // https://www.electricdoughpizza.com/landing-page
  at(572, 2369, 22, -2.81)
  box(0, 17, 22, 12, 0, 0.33, 0xb26243)
  box(0, 0, 21.5, 37, 0, 12, white)
  box(0, -1, 20.6, 34, 12, 12.28, 0x9baba9)
  for (const side of both) {
    box(10.51 * side, 0, 0.48, 37, 12, 12.85, ivory)
    for (let i = 0; i < 5; i++) box(side * 10.73, -16 + i * 8, 0.29, 1.2, 0, 11.86, sand)
    box(5.8 * side, -9, 4.1, 6.4, 12.28, 13.7, concrete)
    for (const z of [-10.42, -7.58]) disk(side * 5.8, z, 1.18, 13.69, 13.82, ink, 10)
    box(5.8 * side, -1, 1.6, 10, 12.28, 12.98, 0x81979e)
  }
  box(0, 18.5, 18, 0.56, 0.3, 4.92, 0x173d4b)
  for (let i = -4; i <= 4; i++) box(i * 2, 18.9, 0.17, 0.32, 0.35, 4.9, sand)
  box(0, 18.9, 18, 0.25, 3.35, 3.58, sand)
  // Slender illuminated vertical panels between stepped gilded ribs.
  box(0, 18.4, 10.8, 1.7, 5, 17, 0xbf833c)
  for (let i = -1; i <= 1; i++) {
    const h = 18.96 - Math.abs(i) * 2.16
    box(i * 3, 19.2, 1.54, 0.62, 7, h, 0x76a2a4)
    for (let j = 0; j < 6; j++) box(i * 3, 19.55, 1.6, 0.14, h - j * 1.3, h - j * 1.3 + 0.1, 0xbb8035)
  }
  for (const k of both) {
    box(k * 8.04, 18.5, 5.4, 1.3, 4, 13.38, white)
    for (const h of [9.6, 10.4, 11.2]) box(k * 8, 19.23, 5.4, 0.29, h, h + 0.23, 0xd89f4d)
    for (let i = 0; i < 3; i++) {
      const x = k * (1.5 + 3 * i), h = 20.2 - i * 2.62
      box(x, 19.38, 1.36, 1.28, 6.5, h, 0xe2a044)
      box(x, 20.1, 0.61, 0.38, 7, h + 0.28, 0xffd174)
    }
    disk(k * 9.9, 22, 0.13, 0.3, 5.9, ink, 6)
    disk(k * 9.9, 22, 0.42, 5.8, 6.68, 0xffe690, 6)
    roof(k * 9.9, 22, 0.61, 6.68, 0.54, ink, 6)
    for (const x of [4.6, 8]) {
      disk(k * x, 20.92, 0.13, 0.3, 1.36, ink, 6)
      disk(k * x, 20.92, 0.88, 1.31, 1.46, white, 8)
      for (const d of both) box(k * x + d * 1.1, 20.92, 0.44, 0.84, 0.34, 1.55, 0xe86e30)
    }
  }
  terrace(0, 20, 18.3, 5, 1.86, 0, 4.4, 2, 0xffe690)
  for (const y of [4.4, 4.76, 6.05, 6.4]) terrace(0, 20, 18.7, 5.24, 2, 0, y, 0.18, 0xad4a36)
  sign('OPEN DAILY', 0, 5.48, 22.56, 10, 1.13, 0, ink)
  box(0, 21.86, 16.66, 0.4, 6.58, 9.32, ivory)
  sign('SAN MARCO', 0, 7.95, 22.11, 16.66, 2.74, 0, 0xd52242)

  // Three Lions Fountain on the brick plaza in Balis Park. Keep the
  // entire composition low so the proposed platform stays in view.
  // https://www.visitjacksonville.com/things-to-do/shopping/boutiques/
  at(558, 2307, 0, PI)
  disk(0, 0, 9.1, 0, 0.29, 0xb9684e, 24)
  disk(0, 0, 7.47, 0.29, 0.32, sand, 24)
  disk(0, 0, 7.12, 0.32, 0.35, 0xb9684e, 24)
  disk(0, 0, 4.44, 0.35, 0.83, ivory, 24)
  disk(0, 0, 4.02, 0.83, 0.85, 0x41d6da, 24)
  disk(0, 0, 2.32, 0.85, 1.12, sand)
  disk(0, 0, 2.48, 1.12, 1.23, ivory)
  for (const k of both) {
    bench(k * 5, -6)
    walk(k * 5.2, 6.2, k * 8.5, 9.5, 2.66, 0.2, sand)
  }
  // Bronze bodies, paws, manes and muzzles, each facing a different way.
  for (let i = 0; i < 3; i++) {
    const a = i * tau / 3
    const turn = (x, y, z) => [x * cos(a) + z * sin(a), y, z * cos(a) - x * sin(a)]
    const metal = 0x956036, mane = 0x5d3e2a
    const height = i === 0 ? 2.38 : 2.06
    const [x, , z] = turn(0, 0, 1.56)
    const ring = (y, size) => oval(x, z, size, size, height + y, 8)
    wall(ring(-0.71, 0.4), ring(0, 0.7), mane)
    wall(ring(0, 0.7), ring(0.48, 0.42), mane)
    cap(ring(0.48, 0.42), metal)
    beam(turn(0, 1.53, 0.32), turn(0, height - 0.32, 1.55), 0.84, 0.72, metal)
    beam(turn(0, height, 1.88), turn(0, height, 2.34), 0.74, 0.68, metal)
    beam(turn(0, height - 0.11, 2.31), turn(0, height - 0.11, 2.6), 0.48, 0.32, 0xbb8752)
    beam(turn(0, height, 2.59), turn(0, height, 2.65), 0.2, 0.14, ink)
    for (const k of both) {
      const [u, , v] = turn(k * 0.33, 0, 1.9)
      disk(u, v, 0.14, height + 0.2, height + 0.58, metal, 6)
      beam(turn(k * 0.22, height + 0.12, 2.33), turn(k * 0.22, height + 0.12, 2.39), 0.12, 0.08, ink)
      beam(turn(k * 0.31, height - 0.48, 1.49), turn(k * 0.31, 1.38, 1.85), 0.28, 0.35, metal)
      beam(turn(k * 0.31, 1.38, 1.71), turn(k * 0.31, 1.38, 2.33), 0.32, 0.28, 0xab7646)
      let from = turn(k * 0.4, 1.24, 2.39)
      for (let j = 1; j <= 4; j++) {
        const to = turn(k * 0.4, 1.24 - 0.4 * (j / 4) ** 2, 2.39 + j * 0.24)
        beam(from, to, 0.13, 0.13, 0xb3fafa)
        from = to
      }
    }
  }

  // LaVilla. Ritz Theatre & Museum, including the surviving facade and projecting neon blade.
  // https://www.ritzjacksonville.com/
  at(-663, -1100, 39, 1.82)
  box(0, 0, 58, 46, 0, 13.4, peach)
  box(0, 0, 59, 47, 13.4, 14.09, ivory)
  box(0, 0, 56, 44, 14.09, 14.22, concrete)
  box(-5, -5, 37, 25, 14.21, 17.7, 0xde9a61)
  box(-5, -5, 38, 26, 17.65, 18.1, ivory)
  for (const x of [18, 24]) box(x, -11, 4, 12, 14.2, 16.2, 0x8b9a9f)
  box(0, 22, 54, 3, 0, 14, ivory)
  box(0, 23.56, 52, 0.25, 0.36, 4.54, glass)
  for (let i = -5; i <= 5; i++) {
    const x = i * 4.7
    box(x, 23.87, 0.72, 0.92, 0, 13.5, 0xe6c094)
    const arch = []
    for (let j = 0; j <= 8; j++)
      arch.push(point(x + 2.35 + 1.33 * cos((PI * j) / 8), 10.82 + 1.66 * sin((PI * j) / 8), 23.72))
    if (i < 5) {
      box(x + 2.35, 23.64, 2.66, 0.16, 7.12, 10.85, glass)
      paint.setHex(glass)
      for (let j = 1; j < 8; j++) triangle(arch[0], arch[j], arch[j + 1])
      box(x + 2.35, 23.8, 0.15, 0.21, 7.12, 12.35, ivory)
    }
  }
  box(0, 23.78, 54, 1.7, 13.47, 14.1, white)
  box(0, 25, 24, 5.69, 4.67, 6.96, red)
  box(0, 27.92, 23, 0.27, 5.02, 6.63, ivory)
  sign('RITZ THEATRE & MUSEUM', 0, 5.85, 28.11, 21.7, 1.43, 0, ink, ivory)
  for (const x of [-5, 5]) box(x, 23.66, 1.32, 1.47, 7, 18, gold)
  box(0, 24.5, 2.5, 4.6, 7, 23, red)
  box(0, 26.7, 3.56, 3.56, 7.32, 22.32, gold)
  box(0, 26.75, 3.26, 3.75, 7.56, 22, blue)
  for (const [i, letter] of Array.from('RITZ').entries())
    sign(letter, 0, 20.11 - 3.55 * i, 28.68, 2.98, 3.18, 0, 0xffdb66, 0xc22f30)
  for (const x of [-23, -16, 16, 23]) palm(x, 26, 0, 10)

  // New Town. Edward Waters University's three-storey brick Centennial Hall.
  // https://www.ew.edu/files/campus-renovation-rfp/?tmstv=1774643237#page=22
  at(-2379, -2108, 31, 0)
  box(0, 0, 56, 19.2, 0, 16.65, brick)
  box(0, 0, 56.4, 19.6, 0, 1.38, concrete)
  for (const h of [10.74, 15.97]) box(0, 0, 56.7, 19.9, h, h + 0.46, ivory)
  box(0, 0, 54.7, 18.1, 16.65, 16.91, 0x6c797d)
  for (const side of both) {
    for (let j = -8; j <= 8; j++) {
      const x = j * 3.16
      if (Math.abs(j) < 2 && side > 0) continue
      for (let i = 0; i < 3; i++) {
        const y = 1.86 + 4.72 * i
        box(x, side * 9.65, 1.74, 0.22, y, y + 3.07, glass)
        box(x, side * 9.73, 2.13, 0.36, y - 0.13, y + 0.15, ivory)
      }
    }
  }
  box(0, 10.3, 9.4, 2.34, 0.38, 15.39, brick)
  for (let i = 0; i < 7; i++) box(0, 15 - i * 0.53, 8, 0.55, 0, 0.32 + i * 0.23, concrete)
  box(0, 11.53, 3.34, 0.35, 1.69, 5.2, ink)
  for (const x of [-4, -3, 3, 4]) {
    box(x, 11.47, 0.73, 1, 1.62, 10.67, ivory)
    box(x, 11.47, 0.95, 1.35, 10.14, 10.67, white)
  }
  box(0, 11.69, 10, 1.58, 10.63, 11.92, ivory)
  sign('CENTENNIAL HALL', 0, 11.26, 12.53, 8.99, 0.94, 0, ink, ivory)
  // A low freestanding campus marker leaves the historic inscription intact.
  box(9.5, 13.2, 8.4, 1.6, 0, .55, concrete)
  box(9.5, 13.2, 7.8, 1.2, .55, 4.36, 0x30164b)
  box(9.5, 13.2, 8.1, 1.4, 4.36, 4.58, ivory)
  sign('EWU', 9.5, 2.45, 13.88, 7.6, 3.7, 0, white)
  for (const x of [-24, 24]) {
    oak(x, 13, 10)
    palm(x * .7, 13, 0, 9)
  }
  walk(0, 14, 0, 15, 5)

  // Durkeeville's J.P. Small Memorial Stadium, home plate at the southwest corner.
  // https://deadballbaseball.com/2013/09/j-p-small-memorial-park-jacksonvilles-oldest-ballfield/
  at(-1427, -2388, 83, 0.785)
  const outfield = [
    [-68, -12],
    [-48, -47],
    [-6, -69],
    [9, -69],
    [49, -46],
    [67, -11],
  ]
  ground([...outfield, [18, 62], [-18, 62]], 0.36, 0x519d4f)
  // Alternating strips of mown grass terminate at the fence or foul line.
  const edge = (z) => (z < -46 ? 7 + (z + 69) * 1.8 : z < -12 ? 48 + (z + 46) * 0.56 : (51 - z) * 1.065)
  for (let z = -64; z < 36; z += 13) {
    const a = edge(z),
      b = edge(z + 6)
    ground(
      [
        [-a, z],
        [a, z],
        [b, z + 6],
        [-b, z + 6],
      ],
      0.39,
      0x62aa51,
    )
  }
  const dirt = 0xcc8049
  for (let i = 0; i < outfield.length - 1; i++) {
    const [u, v] = outfield[i],
      [a, b] = outfield[i + 1]
    beam([u, 2.1, v], [a, 2.1, b], 0.67, 4.1, 0x21574d)
    beam([u, 4.23, v], [a, 4.23, b], 0.84, 0.27, gold)
    walk(u, v, a, b, 4, 0.44, dirt)
  }
  disk(0, 31, 25, 0.4, 0.57, dirt, 28)
  ground(
    [
      [0, 14],
      [17, 31],
      [0, 48],
      [-17, 31],
    ],
    0.65,
    grass,
  )
  disk(0, 31, 4, 0.67, 0.81, dirt, 12)
  disk(0, 51, 5, 0.43, 0.71, dirt, 12)
  for (const k of both) {
    walk(0, 51, 66 * k, -10, 0.46, 0.91, white)
    walk(19 * k, 31, 0, 11, 0.4, 0.9, white)
    box(19 * k, 31, 1.76, 1.76, 0.62, 1.04, white)
    box(66 * k, -10, 0.5, 0.5, 0, 21, gold)
  }
  for (const z of [11, 51]) box(0, z, 1.7, 1.7, 0.79, 0.95, white)
  // Three sections meet behind home plate. Each carries a separate steel canopy.
  function stands(x, z, u, v) {
    const span = Math.hypot(u - x, v - z),
      nx = (v - z) / span,
      nz = (x - u) / span
    const p = (t, offset, h) => [x + t * (u - x) + nx * offset, h, z + t * (v - z) + nz * offset]
    for (let i = 0; i < 7; i++)
      beam(
        p(0, i * 1.65, 0.7 + i * 0.8),
        p(1, i * 1.65, 0.7 + i * 0.8),
        1.78,
        1.5,
        i % 2 ? 0x305f57 : 0x5c9887,
      )
    beam(p(0, 11, 3.75), p(1, 11, 3.75), 2.61, 7.5, brick)
    for (let j = 0; j <= 4; j++) {
      beam(p(j / 4, 10, 6), p(j / 4, 10, 12.6), 0.41, 0.41, ivory)
      beam(p(j / 4, 10, 9.8), p(j / 4, 2.4, 12.8), 0.37, 0.4, ivory)
    }
    beam(p(0, 6, 13.24), p(1, 6, 13.24), 14, 0.83, concrete)
    beam(p(0, -1, 13.39), p(1, -1, 13.39), 0.53, 0.96, bronze)
  }
  stands(-13, 59, -40, 32)
  stands(13, 59, -13, 59)
  stands(40, 32, 13, 59)
  for (const k of both) {
    const wedge = [
      [13, 59],
      [22.19, 68.19],
      [13, 72],
    ].map(([x, z]) => [k * x, z])
    if (k < 0) wedge.reverse()
    ground(wedge, 13.66, concrete)
    beam([k * 13, 4, 70], [k * 21, 4, 67], 2.6, 8, brick)
  }
  box(0, -66, 18, 1.7, 4.3, 11.7, bronze)
  sign('J.P. SMALL', 0, 9.7, -65.08, 16.5, 3, 0, white, bronze)
  for (const x of both)
    for (const z of [-32, 25]) {
      const dx = x * (z < 0 ? 62 : 51)
      box(dx, z, 0.72, 0.72, 0, 25, concrete)
      box(dx, z, 6, 1.2, 24.7, 27.1, ivory)
      for (const j of [-2, 0, 2]) box(dx + j, z + 0.74, 1.5, 0.31, 25.1, 26.8, white)
    }

  // Eastside. A. Philip Randolph Heritage Park's amphitheatre and play area.
  // https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/a-philip-randolph-heritage-park
  at(1610, -1180, 59, -0.02)
  box(0, -9, 102, 124, 0, 0.28, grass)
  walk(-42, -64, -42, 41, 5, 0.42)
  walk(40, -63, 40, 42, 5, 0.42)
  walk(-44, -62, 43, -62, 5, 0.44)
  walk(-43, 39, 42, 39, 5, 0.44)
  walk(-42, 15, 40, 15, 4, 0.47)
  walk(-42, -27, 42, -27, 5, 0.45)
  disk(0, -25, 29, 0.48, 0.64, sand, 32)
  disk(0, -34, 11, 0.63, 1.85, ivory, 16)
  for (const x of [-9, 9]) for (const z of [-39, -29]) box(x, z, 0.7, 0.7, 1.1, 8.83, ivory)
  box(0, -39, 18, 1.1, 1.77, 8.8, peach)
  box(0, -34, 23, 15, 8.6, 9.17, white)
  block(24, 16, 9.17, 12.37, brick, { x: 0, z: -34, scale: 0.27 })
  for (let row = 0; row < 4; row++) {
    const p = (i) => {
      const a = (i - 6) * 0.163,
        r = 14 + row * 4.2
      return [sin(a) * r, 1.13 + row * 0.26, -34 + cos(a) * r]
    }
    for (let i = 0; i < 12; i++) if (i !== 5 && i !== 6) beam(p(i), p(i + 1), 1.95, 1.19 + row * 0.49, ivory)
  }
  disk(-18, 21, 14, 0.49, 0.71, 0xdba459)
  for (const x of [-24, -13]) {
    for (const s of both) for (const k of both) box(x + 1.9 * s, 18 + 1.9 * k, 0.32, 0.32, 0.6, 6.8, blue)
    box(x, 18, 4, 4, 3.8, 4.3, gold)
    roof(x, 18, 3.9, 6.58, 2.3, red, 4)
    beam([x, 4, 20], [x, 1, 28], 1.9, 0.27, gold)
  }
  box(-18, 18, 10, 2.2, 3.92, 4.33, blue)
  for (const d of both) box(-18, 18 + d, 10, 0.21, 5.16, 5.44, gold)
  for (const x of [11, 24]) {
    oak(x, 27, 11)
    bench(x, 19)
  }
  for (const k of both)
    for (let i = 0; i < 5; i++) oak(k * (33 + cos(i * 2) * 3), -49 + i * 14, 10 + 3 * sin(i))
}
