// Campus footprints use the same OpenStreetMap metre grid as geo.json.
// Roofs and floor heights are simplified to read at the game's zoom levels.
export function addCampuses(kit) {
  const { site, point, block, terrace, palm, disk, beam, sign, lamp, both } = kit
  const sandstone = 0xe4c99e,
    brick = 0xac5c43,
    clay = 0xbd7255,
    brown = 0x764531
  const glass = 0x38758d,
    blueGlass = 0x38637c,
    nightGlass = 0x76a2a4
  const trim = 0xfff4db,
    metal = 0x657986,
    zinc = 0x9facac,
    grey = 0xcfd5cc
  const path = 0xe3d6be,
    lawn = 0x89af58,
    green = 0x22584f,
    navy = 0x1c4469
  const place = (x, z, r, angle = 0) => site(30.325 - z / 110900, x / 96150 - 81.66, r, angle)
  const box = (x, z, w, d, y, h, c, bevel = 0) => block(w, d, y, y + h, c, { x, z, bevel })
  function planter(x, z, y, h) {
    disk(x, z, 2.2, y, y + 0.35, trim, 10)
    disk(x, z, 1.96, y + 0.35, y + 0.47, lawn, 10)
    palm(x, z, y + 0.45, h)
  }
  function light(x, z) {
    box(x, z, 0.26, 0.26, 0.3, 4.8, metal)
    box(x, z, 0.77, 0.77, 5.1, 0.6, 0xffe690)
    box(x, z, 1.14, 1.14, 5.7, 0.22, metal)
    lamp(x, 5.4, z, 0xffdb8f)
  }
  function rooftop(x, z, w, d, y) {
    box(x, z, w + 1, d + 1, y, 0.7, trim)
    box(x, z, w - 1, d - 1, y + 0.7, 0.3, grey)
    if (w > 44) {
      for (const side of both) {
        box(x + side * w * 0.3, z, w * 0.17, d * 0.43, y + 1, 0.36, zinc)
        for (let i = -1; i <= 1; i++)
          box(x + side * w * 0.3, z + i * d * 0.132, w * 0.15, d * 0.1, y + 1.36, 0.13, blueGlass)
      }
    }
    for (const u of [-3, 3]) {
      box(x + u, z, 4.8, 6, y + 1, 1.4, metal)
      box(x + u, z, 4.85, 6.05, y + 2.4, 0.22, zinc)
      for (const v of [-1.42, 1.42]) disk(x + u, z + v, 1.13, y + 2.62, y + 2.86, metal, 10)
    }
  }
  // A stepped strip of cylindrical roofing with standing seams.
  function vault(x, z, w, d, y, rise) {
    const p = (i, dz) => [x + (i * w) / 16, y + rise * (1 - (i / 8) ** 2), z + dz]
    for (let i = -8; i < 8; i++) {
      beam(p(i, 0), p(i + 1, 0), d, 0.41, grey)
      for (const side of both) beam(p(i, (side * d) / 2), p(i + 1, (side * d) / 2), 0.83, 0.84, trim)
      beam(p(i, -d / 2), p(i, d / 2), 0.19, 0.59, zinc)
    }
  }

  // UF Jacksonville, proposed Building 1A between Forsyth and Bay.
  // https://news.ufl.edu/2026/11/uf-jacksonville-building-approval/
  // Set the projecting balconies back from the curve east of LaVilla.
  place(-1027, -423, 44, 0.25)
  box(0, 0, 72, 62, 0, 0.38, path, 3)
  const orange = 0xeb7327
  box(0, -3, 64, 39, 0.38, 5.4, blueGlass, 2)
  for (const side of both) {
    const x = side * 16.1,
      storeys = side < 0 ? 6 : 8,
      h = storeys * 5 + 0.65
    const z = side < 0 ? -5 : -1
    // Recess the shopfronts below projecting upper floors and a colonnade.
    box(x, z, 32.2, 41, 5.6, h - 5.6, glass, 1.3)
    for (let floor = 1; floor <= storeys; floor++) {
      const y = floor * 5 + 0.6
      box(x, z, 33.7, 42.4, y - 0.48, 0.9, trim, 1.35)
      if (floor === storeys) break
      box(x, z, 32.6, 41.48, y + 0.38, 0.86, 0x598195, 1.2)
      for (let i = -3; i <= 3; i++)
        if ((i + floor * 3 + side) % 4 === 0) box(x + i * 4, z + 20.55, 3.8, 0.25, y + 1.4, 2.91, nightGlass)
    }
    for (let i = -4; i <= 4; i++) {
      box(x + i * 3.91, z + 20.64, 0.39, 1, 5.7, h - 5.7, sandstone)
      box(x + side * 16.37, z + i * 4.8, 0.92, 0.42, 5.7, h - 5.7, trim)
      if (i % 2 === 0) box(x + i * 3.8, z + 19, 0.92, 0.92, 0.38, 5.4, trim)
    }
    rooftop(x, z - 5, 27, 23, h + 0.02)
    box(x, z + 13, 29, 11, h + 0.09, 0.7, lawn, 1)
    for (let i = -1; i <= 1; i++) planter(x + i * 9, z + 13, h + 0.79, 3.3)
    // Terraced balconies and low translucent guards.
    for (let floor = 2; floor < storeys; floor += 2) {
      const y = floor * 5 + 0.65
      box(x - 5 * side, z + 23, 16, 5.6, y, 0.47, trim)
      box(x - 5 * side, z + 25.66, 16, 0.25, y + 0.47, 1.04, nightGlass)
      box(x - 5 * side, z + 25.66, 16, 0.26, y + 1.51, 0.16, metal)
    }
    for (let i = 0; i < 3; i++) planter(34.5 * side, -12 + 14 * i, 0.4, 8 + i)
  }
  box(3, 19, 9.4, 4.9, 0.4, 34, clay)
  box(3, 21.58, 8, 0.36, 0.45, 33.95, blueGlass)
  for (let i = 1; i < 7; i++) box(3, 21.86, 8, 0.46, i * 5, 0.47, trim)
  box(24, 20.43, 10.8, 0.68, 34.4, 6.4, navy)
  box(24, 20.53, 10.8, 0.68, 33.88, 0.52, orange)
  sign('UF', 24, 37.5, 20.96, 6.15, 6.15, 0, trim)
  box(-16, 18, 28, 8, 5.1, 0.58, trim)
  for (const x of [-28, -21, -14, -7]) {
    box(x, 19, 0.34, 0.34, 0.38, 4.9, metal)
    lamp(x, 4.8, 19, 0xffcc86)
  }
  terrace(-19, 26, 23, 7, 2, 0, 0.4, 0.25, lawn)
  for (const x of [-27, -19, -11]) planter(x, 26, 0.65, 6.2)
  for (const x of [-5, 13, 26]) light(x, 29)

  // Jacksonville University's arts entrance at University Boulevard.
  // https://www.ju.edu/music/facilities-and-resources.php
  // Phillips Fine Arts angles away from the theater beside the lawn.
  place(5339, -2848, 41, -0.32)
  box(0, 0, 61, 40, 0, 0.39, path)
  box(0, -4, 56, 27, 0.39, 10.6, brick)
  for (let i = -5; i <= 5; i++) {
    box(i * 4.8, 9.55, 3.9, 0.42, 1.4, 8.45, i % 3 ? blueGlass : nightGlass)
    box(i * 4.8, 9.91, 4, 0.35, 5.1, 0.65, sandstone)
  }
  rooftop(0, -4, 56, 27, 11)
  for (let x = -24; x <= 24; x += 8) box(x, 15, 0.66, 0.66, 0.39, 5.4, trim)
  box(0, 12, 54, 7, 5.79, 0.52, green)
  place(5410, -2867, 38, -0.05)
  box(0, 0, 46, 65, 0, 0.3, path)
  box(0, -9, 21, 43, 0.3, 12.3, brick)
  box(0, -22, 22, 16, 12.6, 8.6, clay)
  rooftop(0, -22, 22, 16, 21.2)
  box(0, -0.6, 22, 26, 12.6, 0.6, metal)
  for (const x of [-9, -6, -3, 0, 3, 6, 9]) box(x, -13.8, 0.7, 0.67, 13, 7.8, brown)
  box(0, 16, 36, 16, 0.4, 10.7, brick, 1)
  box(0, 24, 27, 0.6, 0.6, 8.8, glass)
  for (let x = -12; x <= 12; x += 3) box(x, 24.5, 0.33, 0.65, 0.4, 9.1, trim)
  rooftop(0, 16, 36, 16, 11.1)
  box(0, 26, 32, 7, 4.6, 0.78, green)
  box(0, 29.3, 32, 0.8, 5.3, 0.5, trim)
  sign('SWISHER THEATER', 0, 10.06, 24.65, 23, 1.65, 0, trim, brown)
  for (const x of [-16, 16]) planter(x, 29, 0.36, 9)
  place(5460, -2867, 26)
  box(0, 0, 35, 38, 0, 0.35, path)
  box(0, -3, 30, 28, 0.35, 12.7, clay)
  box(2, 13, 24, 11, 0.35, 9.15, glass)
  for (let x = -10; x <= 14; x += 4) box(x, 18.6, 1, 1.5, 0.35, 9.9, trim)
  vault(0, -3, 32, 30, 13, 3.65)
  for (const side of both) {
    box(side * 14, -1, 3.8, 31, 0.35, 14, brick)
    for (let z = -14; z <= 10; z += 6) box(side * 16, z, 0.55, 2.6, 1, 10.3, sandstone)
  }
  box(2, 15, 25, 11, 9.5, 0.94, trim)
  box(2, 20.4, 25, 0.4, 8.1, 1.6, green)
  sign('TERRY CONCERT HALL', 2, 8.9, 20.69, 19, 1.54, 0, trim)
  place(5407, -2824, 22)
  box(0, -1, 143, 22, 0, 0.37, lawn, 5)
  box(0, -4, 141, 5, 0.37, 0.12, path)
  for (const x of [-53, 3, 55]) box(x, -13, 5, 24, 0.37, 0.14, path)
  for (const x of [-28, 28]) {
    box(x, -25, 13, 29, 0, 0.32, lawn, 3)
    for (const z of [-17, -30]) planter(x, z, 0.32, 8.8)
  }
  box(3, 2, 30, 2, 0.4, 6, brick)
  box(3, 2, 30.6, 2.4, 6.4, 0.45, trim)
  box(3, 3.1, 27.6, .42, .88, 5.52, green)
  sign('JACKSONVILLE UNIVERSITY', 3, 3.64, 3.38, 27, 5.45, 0, green, trim)
  for (const x of [-66, -45, -28, 33, 47, 66]) planter(x, 4, 0.4, 9.3)
  for (const x of [-60, -19, 24, 59]) light(x, 5)

  // UNF Student Union, split into east and west wings by Osprey Plaza.
  // https://digitalcommons.unf.edu/historical_architecture_main/5753/
  place(14491, 5892, 70, -0.15)
  box(0, -1, 108, 85, 0, 0.4, path, 3)
  for (const side of both) {
    const x = side * 32,
      z = side < 0 ? 1 : -5
    box(x, z, 37, 69, 0.4, 15.6, sandstone, 2.8)
    box(x, z, 37.3, 65, 1.2, 13.8, glass, 1.3)
    for (let y = 5; y <= 15; y += 5) box(x, z, 38.7, 68.4, y, 1, trim, 1.8)
    for (let i = -4; i <= 4; i++) box(x - side * 18.9, z + 7.5 * i, 1.7, 0.88, 0.4, 16.8, trim)
    for (let i = -3; i <= 3; i++)
      box(x + 4.8 * i, z + 34.5, 3.92, 0.55, 1, 13.8, i % 3 === 0 ? nightGlass : blueGlass)
    rooftop(x, z, 37, 69, 16)
    for (const u of [-8, 8]) {
      box(x + u, z - 20, 9, 19, 17, 0.35, zinc)
      for (let i = -2; i <= 2; i++) box(x + u, z - 20 + 3.5 * i, 8.3, 3, 17.35, 0.18, blueGlass)
    }
    box(x + side * 8, z + 21, 16, 31, 15.7, 2.6, zinc, 1.2)
    for (let i = -3; i <= 3; i++) box(x + side * 8 + 2 * i, z + 21, 0.25, 31.5, 18.3, 0.24, grey)
    for (const u of [-4, 4]) box(x + u, z + 38, 0.7, 0.7, 0.4, 4.8, metal)
    box(x, z + 37, 34, 6, 5.1, 0.67, grey)
    for (const v of [-31, -15, 1, 17, 33]) {
      box(side * 11, v, 1.16, 1.16, 0.4, 17.6, trim)
      beam([side * 11, 12, v], [side * 4, 20.4, v], 0.73, 0.73, metal)
      box(side * 6, v, 1.9, 3.5, 0.4, 0.45, brown)
      lamp(side * 11, 10, v, 0xffce83)
    }
  }
  vault(0, 0, 28, 76, 17.8, 2.86)
  for (const z of [-25, 26]) {
    box(0, z, 28, 6, 5, 1, grey)
    box(0, z, 28, 6, 6, 3.65, glass)
    box(0, z, 28, 6, 9.65, 0.65, trim)
    for (let i = -5; i <= 5; i++) box(2 * i, z, 0.17, 6.35, 6, 3.65, metal)
  }
  box(31.9, 29.84, 19.4, .94, 8, 7.7, navy)
  sign('UNF', 31.9, 11.85, 30.38, 19, 7.4, 0, trim, navy)
  terrace(0, 48, 89, 13, 5, 0, 0.4, 0.28, path)
  for (const x of [-38, -23, -13, 13, 23, 38]) planter(x, 48, 0.68, 9.8)
  for (const x of [-44, -18, 18, 44]) light(x, 45)
  // Outdoor stage and stepped lawn seating at the Coxwell Amphitheater.
  place(14373, 5888, 34)
  box(-13, 0, 12, 24, 0.08, 1.4, grey)
  box(-18, 0, 1.7, 25, 1.5, 5.8, metal)
  for (const z of [-11, 11]) box(-8, z, 0.63, 0.63, 1.5, 7.8, grey)
  beam([-19, 7.4, 0], [-6, 9.7, 0], 26, 0.6, trim)
  for (let i = 0; i < 7; i++) {
    const row = (t) => [Math.cos(t) * (14 + 3 * i) - 9, 0.55 + 0.51 * i, Math.sin(t) * (14 + 3 * i)]
    for (let j = -7; j < 7; j++)
      beam(row(j * 0.157), row((j + 1) * 0.157), 3.2, 0.88, i % 2 ? lawn : 0x96bd60)
  }

  // The five FSCJ sites share shaded walkways, banded windows and brick
  // service cores. Each plan below follows its individual campus footprints.
  function classroom(x, z, w, d, floors, color) {
    const height = floors * 4.5 + 0.8
    box(x, z, w, d, 0.3, height - 0.3, color)
    for (let floor = 0; floor < floors; floor++) {
      const y = 1.4 + floor * 4.5
      box(x, z, w + 0.4, d + 0.4, y, 2.5, floor % 2 ? glass : blueGlass)
      box(x, z, w + 1, d + 1, y + 2.5, 0.4, trim)
    }
    for (const side of both) {
      box(x + side * (w / 2 - 2), z, 4, d + 1, 0.3, height, brick)
      for (let i = 7; i < w - 5; i += 8) box(x - w / 2 + i, z + (side * d) / 2, 0.75, 1, 0.3, height, color)
    }
    rooftop(x, z, w, d, height + 0.3)
  }
  function walk(x, z, w, d) {
    box(x, z, w, d, 0.25, 0.37, path)
    box(x, z, w, d, 4.6, 0.62, trim)
    box(x, z, w - 0.45, d - 0.45, 5.22, 0.18, zinc)
    for (let t = 3; t < Math.max(w, d); t += 9) {
      const u = x + (w > d ? t - w / 2 : 0),
        v = z + (d > w ? t - d / 2 : 0)
      box(u, v, 0.51, 0.51, 0.62, 4, metal)
      lamp(u, 4.38, v, 0xffcc84)
    }
  }

  // The Downtown campus faces State Street. Hogan Creek separates it
  // from the north entrance and the proposed platform.
  place(25, -1090, 99, 0.246)
  box(8, -5, 215, 125, 0.01, 0.34, path, 7)
  classroom(-29, -9, 98, 35, 4, clay)
  classroom(79, -9, 81, 35, 4, sandstone)
  classroom(-41, -46, 74, 21, 2, brick)
  classroom(13, 40, 194, 27, 3, sandstone)
  walk(31, 1, 9, 62)
  walk(-19, 17, 124, 7)
  box(30, 39, 27, 34, 0.36, 18, brick)
  box(30, 56, 19, 1, 0.36, 12, glass)
  for (const x of [22, 26, 30, 34, 38]) box(x, 56.6, 0.46, 0.43, 0.4, 11.6, trim)
  box(30, 59, 28, 7, 4.75, 0.65, trim)
  sign('FSCJ', 30, 15.3, 56.22, 23, 5.65, 0, trim, navy)
  // Frame the two public entrances without planting through their awnings.
  for (const x of [-74, -58, -42, 3, 49, 95]) planter(x, 58, 0.35, 8)

  // Kent's long buildings frame a narrow garden and paths to Park Street.
  // https://www.fscj.edu/docs/default-source/campuses/campus-maps/kent-campus-map.pdf
  place(-5678, 2756, 98)
  box(-1, -3, 169, 156, 0, 0.3, lawn, 4)
  classroom(-54, -43, 59, 57, 2, brick)
  classroom(-65, 1, 37, 32, 2, sandstone)
  classroom(4, -13, 18, 68, 3, clay)
  classroom(61, -12, 32, 67, 2, sandstone)
  classroom(71, -59, 17, 27, 2, brick)
  classroom(54, 48, 21, 50, 2, clay)
  classroom(-14, 48, 38, 28, 2, brick)
  walk(12, 26, 76, 5)
  walk(28, 3, 5, 122)
  walk(12, 59, 93, 6)
  box(8, 66, 30, 3.1, 0.32, 4.1, brick)
  sign('FSCJ KENT', 8, 2.4, 67.62, 28, 3.8, 0, trim, navy)
  for (const z of [-45, -21, 3]) for (const x of [20, 36]) planter(x, z, 0.3, 6.9)
  for (const x of [-59, -42, 35, 56]) planter(x, 68, 0.3, 8)

  // North Campus has a rounded lakeside building and a pair of classroom
  // blocks connected by galleries across the quad.
  place(-5571, -11550, 98, -0.02)
  box(0, -25, 197, 137, 0, 0.36, lawn, 8)
  classroom(-60, -12, 72, 50, 2, sandstone)
  classroom(58, -12, 63, 50, 2, clay)
  classroom(0, -72, 51, 35, 2, sandstone)
  walk(0, -44, 174, 8)
  walk(0, -4, 8, 111)
  walk(0, 26, 166, 7)
  box(0, 53, 88, 27, 0.4, 8.2, brick, 2)
  const p = (t, y) => [44 * Math.sin((t * Math.PI) / 16), y, 46 + 44 * Math.cos((t * Math.PI) / 16)]
  for (let i = -8; i < 8; i++) {
    beam(p(i, 4.55), p(i + 1, 4.55), 0.64, 7, glass)
    beam(p(i, 8.35), p(i + 1, 8.35), 2.65, 0.73, trim)
    beam(p(i, 1), p(i, 8.6), 0.65, 0.65, sandstone)
  }
  const arc = Array.from({ length: 17 }, (_, i) => point(...p(i - 8, 8.72)))
  kit.cap(arc.reverse(), grey)
  box(0, 53, 89, 28, 8.6, 0.61, trim, 2)
  box(0, 89.85, 22, 1.8, 2.8, 5.28, navy)
  sign('FSCJ', 0, 5.44, 90.81, 21.8, 5.2, 0, trim, navy)
  for (const x of [-14, 14]) for (const z of [-24, 1, 33]) planter(x, z, 0.4, 7.5)

  // South Campus quadrangle and corner entrance pavilions.
  place(14484, 3675, 58)
  box(0, 0, 93, 93, 0, 0.3, path, 5)
  box(0, 0, 42, 42, 0.3, 0.18, lawn)
  for (const side of both) {
    classroom(0, side * 28, 72, 16, 2, sandstone)
    classroom(side * 28, 0, 16, 38, 2, clay)
    for (const other of both) {
      box(side * 34, other * 32, 19, 19, 0.3, 12, brick, 4)
      block(20, 20, 12.3, 14.5, metal, { x: side * 34, z: other * 32, bevel: 4, scale: 0.58 })
      planter(side * 13, other * 13, 0.48, 7)
    }
  }
  walk(0, 40, 41, 7)
  sign('FSCJ SOUTH', 0, 7.8, 36.8, 32, 4.3, 0, trim, navy)
  disk(0, 0, 7, 0.48, 0.99, trim)
  disk(0, 0, 6.4, 0.99, 1.13, 0x3bb4c7)

  // Deerwood Center is a broad, low building on Old Baymeadows Road.
  place(10226, 11421, 87)
  box(0, 0, 126, 126, 0.02, 0.36, path, 13)
  box(-4, 4, 119, 109, 0.38, 9, sandstone, 19)
  box(12, -15, 96, 93, 0.38, 10.1, clay, 12)
  rooftop(-3, 14, 100, 78, 9.35)
  rooftop(10, -18, 73, 72, 10.48)
  box(-4, 51, 93, 24, 0.38, 9.4, glass, 4)
  for (let x = -45; x <= 36; x += 9) box(x, 63, 0.86, 1.9, 0.38, 9.4, trim)
  box(-4, 53, 93, 23, 9.78, 0.8, trim, 4)
  walk(-4, 67, 106, 6)
  sign('FSCJ DEERWOOD CENTER', -4, 7.45, 64.1, 48, 4, 0, trim, navy)
  for (let x = -46; x <= 38; x += 21) planter(x, 75, 0.08, 7.2)
}
