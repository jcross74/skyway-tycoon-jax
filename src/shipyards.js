// The public Riverwalk is the south edge of all three parcels. The office,
// hotel, and marina use separate map centers and one shared street grid.
// https://www.hksinc.com/what-we-do/projects/four-seasons-hotel-and-private-residences-jacksonville/
export function addShipyards(kit) {
  const { site, point, wall, cap, block, terrace, beam, sign, disk, palm, both, paint, triangle } = kit
  const white = 0xfffcf2,
    limestone = 0xebe4d5,
    sand = 0xe3cda8,
    timber = 0xad7449,
    navy = 0x23465a
  const metal = 0x75949a,
    sage = 0x68a854,
    green = 0x498751
  const officeGlass = [0x2c6474, 0x437e88, 0x43878d, 0x326f7c, 0x48888c]
  const hotelGlass = [0x5892a6, 0x649dab, 0x74afb9, 0x84b9be, 0x568aa0]
  const rotate = (x, z, a, dx, dz) => [
    x + dx * Math.cos(a) - dz * Math.sin(a),
    z + dx * Math.sin(a) + dz * Math.cos(a),
  ]

  // Horizontal sections around the four rounded corners. The office's
  // limestone eyebrows sweep out over alternating sides of the glass.
  function rim([x, z, w, d, r, a], y, extend = 0, wave = 0) {
    const result = []
    for (let k = 0; k < 20; k++) {
      const corner = Math.floor(k / 5)
      const b = ((corner + (k % 5) / 4) * Math.PI) / 2
      const radius = r + extend + wave * Math.sin(corner * Math.PI * 0.5 + 1.5)
      const u = (corner === 1 || corner === 2 ? -1 : 1) * (w / 2 - r) + Math.cos(b) * radius
      const v = (corner > 1 ? -1 : 1) * (d / 2 - r) + Math.sin(b) * radius
      const [px, pz] = rotate(x, z, a, u, v)
      result.push(point(px, y, pz))
    }
    return result
  }
  // One outward face per pane and a narrow strip for each mullion.
  // Vertical framing is kept flat so hundreds of individual boxes aren't needed.
  function glazing(shape, base, top, level, office = false) {
    const palette = office ? officeGlass : hotelGlass
    const outline = rim(shape, base)
    const inset = rim(shape, base, -1)
    let distance = 0
    let col = 0
    for (let i = 0; i < outline.length; i++) {
      const [x, , z] = outline[i],
        next = outline[(i + 1) % outline.length]
      const dx = next[0] - x,
        dz = next[2] - z
      const length = Math.hypot(dx, dz)
      const n = Math.max(1, Math.round(length / (office ? 3.4 : 4.1)))
      const radial = (t) => {
        if (i % 5 === 4) return // the straight run between corner arcs
        const other = inset[i + 1]
        const u = (x - inset[i][0]) * (1 - t) + (next[0] - other[0]) * t
        const v = (z - inset[i][2]) * (1 - t) + (next[2] - other[2]) * t
        const norm = Math.hypot(u, v)
        return [u / norm, v / norm]
      }
      const p = (t, h) => [x + (t * dx) / n, h, z + (t * dz) / n]
      function panel(start, end, color) {
        const a = p(start, base),
          b = p(start, top),
          c = p(end, top),
          d = p(end, base)
        paint.setHex(color)
        if (palette.includes(color)) {
          const u = (t) => distance + length * t / n
          kit.windowPanel(a, b, c, d, u(start), u(end), radial(start / n), radial(end / n))
          return
        }
        triangle(a, b, c)
        triangle(a, c, d)
      }
      for (let j = 0; j < n; j++, col++) {
        const bar = col % 3 === 0 ? 0.095 : 0.045
        panel(j, j + bar, col % 3 === 0 ? limestone : navy)
        panel(
          j + bar,
          j + 1,
          (level * 7 + col * 3) % 29 === 0 ? 0xe0c69f : palette[(col * 7 + Math.floor(col / 4) + level) % 5],
        )
      }
      distance += length
    }
  }
  function balcony(shape, y, level, office = false) {
    const depth = office ? 1.7 : 2.35
    const wave = office ? 1.16 * Math.cos(level * 0.89) : 0.36 * Math.sin(level)
    const edge = (h, delta = 0) => rim(shape, y + h, depth + delta, wave)
    const top = edge(1.12)
    const soffit = edge(-0.05, -0.34)
    wall(soffit, edge(0.25), sand)
    cap(soffit.reverse(), office ? 0x915f3c : 0xbe9872)
    wall(edge(0.25), top, white)
    cap(top, limestone)
    if (!office) {
      const rail = edge(2.56, -0.25),
        inside = edge(2.56, -0.55)
      const glassBase = edge(1.12, -0.25)
      wall(glassBase, edge(2.36, -0.25), 0x84b9be, true)
      wall(edge(2.36, -0.25), rail, white)
      wall(rail, inside, white)
      wall(inside, edge(1.12, -0.55), 0x82aeb3)
      // Narrow joint caps subdivide the balcony glass on the two long faces.
      // Only the outward faces are visible between the slab and handrail.
      paint.setHex(0xc7dadb)
      for (const i of [4, 14]) {
        const [x, h, z] = glassBase[i], [u, , v] = glassBase[i + 1]
        const length = Math.hypot(u - x, v - z), count = Math.ceil(length / 2.65)
        const dx = (u - x) / length, dz = (v - z) / length
        const p = (k, height) => [x + dx * k + .035 * dz, h + height, z + dz * k - .035 * dx]
        for (let j = 1; j < count; j++) {
          const k = length * j / count
          const a = p(k, 0), b = p(k, 1.24), c = p(k + .06, 1.24), d = p(k + .06, 0)
          triangle(a, b, c)
          triangle(a, c, d)
        }
      }
    }
  }
  function planter(x, z, w, d, y) {
    block(w, d, y, y + 0.72, white, { x, z, bevel: 0.35 })
    block(w - 0.25, d - 0.25, y + 0.72, y + 1.65, green, { x, z, bevel: 0.48, scale: 0.94 })
  }
  function parasol(x, z, y) {
    disk(x, z, 0.13, y, y + 2.6, timber, 6)
    const edge = Array.from({ length: 8 }, (_, i) =>
      point(x + 2.4 * Math.cos((i * Math.PI) / 4), y + 2.62, z + 2.4 * Math.sin((i * Math.PI) / 4)),
    )
    const top = point(x, y + 3.46, z)
    for (let i = 0; i < 8; i++) {
      paint.setHex(i % 2 ? 0xfff5dc : 0x58a7b5)
      triangle(top, edge[(i + 1) % 8], edge[i])
    }
  }
  function table(x, z, y, shade = true) {
    disk(x, z, 0.36, y, y + 0.9, navy, 6)
    disk(x, z, 1.42, y + 0.9, y + 1.12, white, 8)
    for (const side of both) block(1.48, 1.24, y, y + 0.9, timber, { x: x + side * 2, z })
    if (shade) parasol(x, z, y + 1)
  }
  function lounge(x, z, y) {
    block(1.65, 3.8, y, y + 0.44, timber, { x, z })
    block(1.48, 3.6, y + 0.44, y + 0.68, white, { x, z })
    beam([x, y + 0.69, z + 1], [x, y + 1.55, z + 2.08], 1.5, 0.22, white)
    block(1.5, 0.82, y + 0.68, y + 0.75, 0x1f929e, { x, z: z - 0.9 })
  }
  function pool(x, z, y, w, d, a = 0) {
    const width = Math.min(w, d)
    terrace(x, z, w + 3, d + 3, width * 0.4, a, y, 0.48, white)
    terrace(x, z, w, d, width * 0.36, a, y + 0.48, 0.25, 0x169fb6)
    terrace(x, z, w - 1, d - 1, width * 0.32, a, y + 0.73, 0.11, 0x41d6da)
    for (let i = 0; i < 3; i++) {
      const [px, pz] = rotate(x, z, a, -w / 2 + 1.2 + i, 0)
      const depth = d - width * 0.65 + i * 0.4
      const ends = both.map((side) => rotate(px, pz, a, 0, side * depth * 0.5))
      beam([ends[0][0], y + 0.87, ends[0][1]], [ends[1][0], y + 0.87, ends[1][1]], 0.84, 0.06, 0x8de4e1)
    }
  }

  // Bay Street arrivals based on the HKS presentation, pp. 183, 186–188, 194.
  // https://dia.jacksonville.gov/cms/getattachment/9940d340-eb78-4c67-a906-a063843760c2/20230511_DDRB-AGENDA-PACKET#page=186
  // The traffic mesh owns the curb. Stop both aprons at the back of its sidewalk.
  function forecourt(x, z, width, depth, hotel) {
    const front = z - depth / 2, rear = z + depth / 2
    terrace(x, z, width, depth, 4, 0, 0, .14, 0xd2c6af)
    terrace(x, z, width - 5, depth - 1.6, 4, 0, .14, .05, hotel ? 0xb09d88 : 0x777875)
    const planting = hotel ? 10 : 4.15
    const island = front + planting / 2 + .25
    terrace(x, island, width - 26, planting, planting * .44, 0, .19, .17, limestone)
    terrace(x, island, width - 27, planting - .75, planting * .36, 0, .36, .07, 0x598253)
    for (const side of both) {
      const u = x + side * (width / 2 - 8)
      block(8, 2.2, 0, .16, 0xb8b1a4, { x: u, z: front })
      for (let i = -3; i <= 3; i++)
        block(.57, 1.76, .19, .222, 0xe7deca, { x: u + i, z: front + 1.86 })
      for (const offset of [4, 11]) {
        const v = x + side * offset
        disk(v, rear - 1.16, .17, .19, 1.34, 0x4f585a, 8)
        disk(v, rear - 1.16, .18, 1.34, 1.51, 0xffe690, 8)
      }
      const lampX = x + side * (width / 2 - 15.5)
      disk(lampX, island, .12, .4, 5.25, navy, 6)
      disk(lampX, island, .55, 5.22, 5.45, 0xffe690, 8)
      disk(lampX, island, .64, 5.45, 5.56, navy, 8)
      kit.lamp(lampX, 5.34, island, 0xffce89)
    }
    // Bronze door pulls, transoms, sidelights and a projecting light trough.
    const bottom = hotel ? 2.6 : 1.35, face = hotel ? -37.47 : -16.47
    block(11.6, .64, bottom, bottom + 4.58, navy, { x, z: face + .3 })
    for (let i = 0; i < 8; i++) {
      const u = x + (i - 3.5) * 1.43
      block(1.34, .18, bottom + .08, bottom + 3.3, i % 3 ? 0x285671 : 0x346681, { x: u, z: face - .08 })
      block(1.34, .18, bottom + 3.42, bottom + 4.5, 0x76a2a4, { x: u, z: face - .08 })
      if (i >= 2 && i < 6) {
        block(.09, .16, bottom + .72, bottom + 2.3, 0xd5ae72, { x: u + (i % 2 ? -.49 : .49), z: face - .23 })
      }
    }
    block(12.4, .95, bottom + 4.58, bottom + 4.84, timber, { x, z: face })
    block(11.7, 1.04, bottom + 4.59, bottom + 4.68, 0xffe690, { x, z: face })
  }

  // One Tower Court. The glass has a continuous silver ribbon flowing
  // between floors, visible behind the ceremony in photos 6 and 7.
  // https://www.jaguars.com/photos/k000608-jaguars-one-tower-court-grand-opening-ceremony
  function ribbon(level, center, endFace = false) {
    const p = (i, lift) => {
      const t = i / 14, k = center + (t - .5) * 10.4
      const v = level % 2 ? t : 1 - t
      const y = 9.21 + 7 * level + v * v * (3 - 2 * v) * 5.47 + lift
      return endFace ? point(-29.69, y, -k) : point(k, y, -19.69)
    }
    for (let i = 0; i < 14; i++) {
      for (const [from, to, color] of [[-.22, 0, navy], [0, .3, 0xe8edeb]]) {
        paint.setHex(color)
        const a = p(i, from), b = p(i + 1, from), c = p(i + 1, to), d = p(i, to)
        triangle(a, d, c)
        triangle(a, c, b)
      }
    }
  }
  site(30.3214167, -81.6413611, 46, 0.274)
  block(74, 59, 0, 1.35, limestone, { bevel: 9 })
  glazing([0, 0, 52, 32, 8, 0], 1.35, 8, 1, true)
  forecourt(0, -36.55, 63, 14.8, false)
  for (const side of both) {
    for (let x = -21; x <= 21; x += 14) disk(x, side * 18, 0.82, 1.35, 8.1, white, 8)
    block(17, 5, 6.4, 6.84, timber, { z: side * 18.5 })
    block(17, 5, 6.84, 7.2, white, { z: side * 18.5 })
    for (const x of [-22, 22]) planter(x, side * 23.7, 13, 2.6, 1.35)
    for (let i = 0; i < 6; i++) block(17, .42, 0, 1.35 - i * .19, limestone, { z: side * (29.7 + i * .42) })
    for (const x of [-8, 0, 8]) {
      beam([x, 2.43, side * 29.43], [x, 1.35, side * 32], .11, .1, metal)
      for (const [z, h] of [[29.5, 2.43], [31.9, 1.39]]) block(.1, .1, .18, h, metal, { x, z: side * z })
    }
    for (const x of [-32, 32]) palm(x, side * 18, 1.35, 11)
    sign('ONE TOWER COURT', 0, 7.24, side * 21.18, 15, 1.65, side > 0 ? 0 : Math.PI, white, navy)
  }
  const office = [0, 0, 59, 39, 9, 0]
  for (let i = 0; i <= 5; i++) {
    const y = 8 + i * 7
    balcony(office, y, i, true)
    if (i < 5) {
      glazing(office, y + 1.12, y + 7, i, true)
      wall(rim(office, y + 6.72, 0.1), rim(office, y + 7, 0.1), navy)
      for (const x of [-12.5, .5, 13.5]) ribbon(i, x + (i % 2 ? 1 : -1))
      ribbon(i, i % 2 ? 2 : -2, true)
    }
  }
  // Recessed mechanical plant, air handlers and shaded roof terrace.
  terrace(0, 0, 56, 36, 9, 0, 44.12, 0.55, 0xabc0bb)
  terrace(2, -2, 35, 19, 5, 0, 44.67, 4.1, limestone)
  terrace(2, -2, 32, 16, 4, 0, 48.77, 0.3, 0x9caeb0)
  for (let j = -1; j <= 1; j++) {
    block(6.2, 7, 49.07, 50.45, metal, { x: 2 + j * 8, z: -2 })
    for (const z of [-3.6, -0.4]) disk(2 + j * 8, z, 1.35, 50.45, 50.6, navy, 10)
  }
  for (const x of [-18, 18]) {
    planter(x, 12.7, 12, 2.6, 44.67)
    planter(x, -13, 10, 2.45, 44.67)
  }
  for (const x of [-6, 6]) table(x, 12.9, 44.67, false)
  // Crests face the river and Bay Street. The address stays above the lobby.
  for (const side of both) {
    const z = -2 + side * 9.5
    block(12, .75, 44.67, 53.2, navy, { x: 2, z: z + side * .34, bevel: .18 })
    block(12.2, .95, 53.2, 53.54, limestone, { x: 2, z: z + side * .34 })
    sign('JAGUARS', 2, 48.96, z + side * .8, 11.6, 8.4, side > 0 ? 0 : Math.PI, white)
  }

  // The hotel lobby and ballroom share a stone podium with the residences.
  site(30.320816, -81.640155, 90, 0.274)
  terrace(-8, 5, 119, 108, 13, 0, 0, 2, limestone)
  terrace(-8, 4, 116, 106, 13, 0, 2, 0.6, sand)
  glazing([-6, -5, 113, 64, 15, 0], 2.6, 12.4, 0)
  terrace(-6, -5, 114, 65, 15, 0, 4.95, 0.46, limestone)
  terrace(-6, -5, 116, 67, 16, 0, 12.4, 1.6, limestone)
  forecourt(-3, -62, 92, 25.5, true)
  // Sheltered hotel drop-off. Steps meet the drive at grade, with the
  // double-height glass lobby behind the stepped limestone canopy.
  terrace(-3, -39, 46, 13, 5, 0, 9, 1.3, white)
  block(35, 7.9, 8.56, 9, 0x935f43, { x: -3, z: -41.2 })
  block(32, .2, 8.54, 8.75, 0xffe690, { x: -3, z: -45.16 })
  block(28, 1.5, 0, 2.6, sand, { x: -3, z: -49.52 })
  for (let i = 1; i <= 12; i++) block(25, .39, 0, 2.6 - i * .185, limestone, { x: -3, z: -50.08 - i * .39 })
  for (const x of [-15, -8, 2, 9]) {
    beam([x, 3.62, -50.3], [x, 1.32, -55], .1, .11, metal)
    for (const t of [0, .5, 1]) {
      const y = 3.62 - t * 2.3
      block(.11, .11, y - 1.16, y, metal, { x, z: -50.3 - t * 4.7 })
    }
  }
  for (const side of both) {
    const x = -3 + 24 * side
    terrace(x, -69, 11, 5.5, 2, 0, .43, .54, 0x335837)
    terrace(x, -69, 10.5, 5, 2, 0, .97, .39, 0x63804b)
    for (const k of [-4, 4]) palm(x + k, -69, 1.36, 9.3 + side * .6)
    const fins = -3 + 29 * side
    for (let i = -5; i <= 5; i++) block(.26, .8, 5.35, 12.4, 0xa57a54, { x: fins + i, z: -37.3 })
    planter(x, -46, 15, 3, 2.6)
  }
  for (const x of [-20, 14]) disk(x, -42, 0.68, 2.6, 9, limestone, 8)
  for (const x of [-51, -33, 32, 44]) palm(x, -40, 2.6, 10.7)
  block(26, .6, 8.65, 13.2, white, { x: -3, z: -45.62 })
  sign('FOUR SEASONS', -3, 10.94, -46, 25, 4.45, Math.PI, navy, white)
  // Two wings, one facing the marina and one angled downriver.
  const wings = [
    [[6, -4, 76, 32, 12, 0.41], 10],
    [[-42, 14, 34, 49, 12, -0.24], 9],
  ]
  for (const [shape, levels] of wings) {
    const [x, z, w, d, r, a] = shape
    if (levels === 9) glazing(shape, 2.6, 14, 0)
    for (let i = 2; i <= levels; i++) {
      const y = i * 7
      balcony(shape, y, i)
      if (i < levels) glazing(shape, y + 1.12, y + 7, i)
    }
    const y = levels * 7 + 1.12
    terrace(x, z, w - 1, d - 1, r - 1, a, y, 0.41, sand)
    const [px, pz] = rotate(x, z, a, 0, -3)
    const restaurant = [px, pz, w - 13, d - 15, 7, a]
    glazing(restaurant, y + 0.41, y + 5.7, 4)
    terrace(px, pz, w - 10, d - 12, 8, a, y + 5.7, 1.16, white)
    terrace(px, pz, w - 15, d - 17, 6, a, y + 6.86, 0.23, 0xc4d1c2)
    if (levels === 10) {
      const [fx, fz] = rotate(x, z, a, 0, 6.15)
      terrace(fx, fz, 31.4, .95, .22, a, y + .56, 5.12, navy)
      const [sx, sz] = rotate(fx, fz, a, 0, .56)
      sign('FOUR SEASONS', sx, y + 3.12, sz, 30.4, 5, -a, white, navy)
      for (let j = -2; j <= 2; j++) {
        const [tx, tz] = rotate(x, z, a, j * 10, 11.2)
        table(tx, tz, y + 0.41, Math.abs(j) === 2)
      }
      const [ax, az] = rotate(x, z, a, -15, -3)
      terrace(ax, az, 18, 8, 2.6, a, y + 7.09, 1.6, limestone)
      for (const sign of both) {
        const [cx, cz] = rotate(ax, az, a, sign * 4, 0)
        disk(cx, cz, 2.7, y + 8.69, y + 8.85, metal, 12)
      }
    } else {
      pool(px, pz, y + 7.09, 10, 20, a)
      for (const dz of [-9, -3, 3, 9]) {
        const [lx, lz] = rotate(x, z, a, -12, dz)
        lounge(lx, lz, y + 0.41)
      }
    }
  }
  pool(-2, 41, 2.6, 37, 12.5)
  pool(-9, 20, 14, 21, 7.6)
  for (const x of [-17, -14, -9, -6, 0, 3, 8, 11]) lounge(x, 51.4, 2.6)
  for (const x of [-15.5, -7.5, 1.5, 9.5]) parasol(x, 54, 2.6)
  for (const x of [-26, 20]) palm(x, 43, 2.6, 10)
  planter(-43, 49, 23, 4, 2.6)
  planter(30, -29, 14, 2.65, 14)
  terrace(34, 40, 24, 23, 9, 0, 2.6, 7, navy)
  glazing([34, 40, 24.3, 23.3, 9, 0], 2.6, 9.6, 2)
  terrace(34, 40, 26.8, 25.8, 10, 0, 9.6, 0.75, timber)
  terrace(34, 40, 28, 27, 10, 0, 10.35, 1.2, white)
  for (const x of [-34, -22, 18, 35]) palm(x, 63, 1, 11.8)
  block(115, 35, 0, 1, sage, { x: -8, z: 75, bevel: 6 })
  block(114, 6, 1, 1.16, limestone, { x: -8, z: 71 })
  for (const x of [-48, 4, 33]) {
    block(6, 36, 1, 1.18, limestone, { x, z: 75 })
    for (let i = 0; i < 4; i++) block(7.4, 1, 1.1, 2 - i * 0.27, white, { x, z: 59.5 + i })
  }
  for (const x of [-56, -32, -18, 18, 42]) {
    planter(x, 86, 11, 3, 1)
    block(5, 1.35, 1, 1.72, timber, { x, z: 82 })
    block(5, 0.25, 1.72, 2.65, timber, { x, z: 82.5 })
  }
  for (const x of [-39, -26, -13, 16, 45]) palm(x, 74, 1, 8.5)

  // The marina building, Riverwalk and three piers with 13 berths per side.
  site(30.32056, -81.64165, 35, 0.274)
  block(8, 155, 0, 0.7, limestone, { x: 44, z: -48 })
  block(115, 7, 0, 0.6, limestone, { x: 16, z: -37 })
  block(5, 53, 0, 0.8, white, { z: -45 })
  block(54, 6, 0, 0.8, limestone, { x: 21, z: 9 })
  block(5, 29, 0, 0.7, limestone, { z: 15 })
  terrace(0, -6, 64, 35, 8, 0, 0, 1.5, sand)
  glazing([0, -9, 53, 21, 7, 0], 1.5, 10, 0)
  terrace(0, -9, 56, 24, 8, 0, 10, 0.77, timber)
  terrace(0, -9, 57, 25, 8, 0, 10.77, 1.1, white)
  terrace(0, -9, 46, 15, 6, 0, 11.87, 0.25, sage)
  for (const x of [-19, -10, 10, 19]) table(x, 6.5, 1.5)
  sign('MARINA', 0, 6.5, 1.58, 14, 2.8, 0, white, navy)
  block(229, 9, 0, 2.3, limestone, { x: 69, z: 32 })
  block(229, 0.82, 2.3, 2.54, 0x428cac, { x: 69, z: 36 })
  for (let i = 0; i < 11; i++) {
    const x = i * 18 - 29
    palm(x, 23, 0, 9 + (i % 3))
    palm(35, i * 12 - 112, 0, 9 + (i % 4))
    if (i % 2 === 0) {
      block(5.2, 1.2, 2.3, 2.99, timber, { x, z: 29 })
      block(5.2, 0.25, 2.99, 3.84, timber, { x, z: 28.5 })
    }
  }
  // Leave a clear channel between the eastern slips and the pavilion.
  for (const x of [2, 60, 118]) {
    block(4.4, 119, 0, 2, 0xe2bd8b, { x, z: 94 })
    for (let i = 0; i < 13; i++) {
      const z = 48 + i * 8
      block(27, 1.7, 0, 1.7, limestone, { x, z })
      for (const side of both) {
        block(0.6, 0.6, 0, 3.2, timber, { x: x + side * 12.8, z })
        if ((i * 29 + side + x) % 5 < 3) continue
        const length = 13 + (i % 3) * 2
        const berth = { x: x + side * (length / 2 + 4), z: z + 4 }
        block(length, 5.3, 0.18, 2, navy, { ...berth, bevel: 2, scale: 1.04 })
        block(length + 0.65, 5.5, 2, 2.85, white, { ...berth, bevel: 2 })
        block(length - 5, 4, 2.85, 4.1, navy, { ...berth, bevel: 1.5, scale: 0.82 })
        block(length - 8, 3.65, 4.1, 4.82, white, berth)
        block(2.3, 2, 4.82, 4.96, 0x5b99ad, berth)
        if ((i + x) % 3 === 0) {
          const px = berth.x + side * 1.5
          block(0.22, 0.22, 4.96, 19, metal, { x: px, z: berth.z })
          beam([px, 18.9, berth.z], [px - side * 6, 2.85, berth.z], 0.12, 0.12, metal)
        }
      }
    }
  }

  site(30.319574, -81.640215, 22, 0.274)
  block(36, 19, 0, 1.8, 0xe2bd8b, { bevel: 3 })
  for (const x of [-13, 0, 13])
    for (const side of both) {
      block(1.2, 1.2, 1.8, 8, white, { x, z: 6 * side })
    }
  block(33, 17, 8, 13, 0x72b1b0, { scale: 0.5 })
  block(5, 39, 0, 1.6, 0xe2bd8b, { z: -28 })
  for (const x of [-8, 8]) table(x, 0, 1.8)
}
