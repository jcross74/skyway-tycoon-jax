// St. Johns Avenue. Local u runs northeast along the mapped road centreline.
// Lay out each shop facing local +Z so a sign and its shade use the same datum.
// Restaurant pins and 2026 tenants:
// https://jaxtoday.org/2026/10/15/eat-and-drink-st-johns-avenue-avondale/
// https://www.moderncities.com/article/2020-nov-walkable-jacksonville-shoppes-of-avondale-page-2
// Original shop artwork from biscottis.net, josephineavondale.com,
// southerngrounds.com and thehappycakeshop.com. Other signs are local redraws.
export function addAvondale({ site, point, paint, triangle, block, disk, beam, sign, palm, lamp, both }) {
  const angle = -0.80089156,
    c = Math.cos(angle),
    s = Math.sin(angle)
  const cream = 0xf3e5cf,
    charcoal = 0x263034,
    oak = 0x9b603f,
    brass = 0xb98e52
  function at(u, v, r = 0, reverse = false) {
    const x = -4299.26 + c * u - s * v,
      z = 3220.396 + s * u + c * v
    site(30.325 - z / 110900, -81.66 + x / 96150, r, angle + (reverse ? Math.PI : 0))
  }
  // Replace just the mapped parcels in each row. Leave the courtyards, houses
  // to the south and the approach along the west edge of the block intact.
  for (const [u, v] of [
    [-45, -27],
    [-20, -36],
    [19, -36],
    [41, -35],
    [130, -39],
    [216, -41],
    [-50, 30],
    [-28, 25],
    [-11, 29],
    [0, 19],
    [21, 25],
    [66, 29],
    [86, 20],
    [106, 21],
    [123, 26],
    [154, 28],
    [188, 27],
  ])
    at(u, v, 10)

  function face(a, b, c, d, tint) {
    paint.setHex(tint)
    triangle(a, b, c)
    triangle(a, c, d)
  }
  function panel(x, y, z, w, h, tint) {
    const l = x - w / 2,
      r = x + w / 2
    face(point(l, y, z), point(r, y, z), point(r, y + h, z), point(l, y + h, z), tint)
  }
  function strip(x, z, w, d, y, h, tint) {
    block(w, d, y, y + h, tint, { x, z })
  }
  function mark(name, y, w, h, ink, z = 0.21, x = 0) {
    sign(name, x, y, z, w, h, 0, ink)
  }

  // Air handlers, dark roof wells and narrow cornice shadows are visible from
  // the passing train. Each shop also gets an apron out to the public sidewalk.
  function shell(u, north, w, d, h, tint, coping = cream) {
    const depth = north ? 17.85 : 14.5
    at(u, north ? -depth : depth, 0, !north)
    strip(0, -d / 2, w - 0.04, d, 0, h, tint)
    strip(0, -d / 2, w, d + 0.29, h - 0.07, 0.2, coping)
    strip(0, -d / 2, w - 0.53, d - 0.5, h + 0.13, 0.025, 0x7e7b73)
    const unit = (u % 3) * 1.3
    strip(unit, -d * 0.61, 2.45, 1.8, h + 0.16, 0.76, 0xa8a499)
    strip(unit, -d * 0.61, 2.6, 1.94, h + 0.91, 0.084, 0xd3d3cf)
    for (const dir of both) disk(unit + 0.62 * dir, -d * 0.61, 0.51, h + 0.99, h + 1.04, charcoal, 8)
    const apron = depth - 9.85
    strip(0, apron / 2, w, apron, 0.01, 0.19, 0xc6b39e)
    const count = Math.ceil(w / 2.2)
    for (let i = 0; i < count; i++) {
      const l = (i / count - 0.5) * w + 0.016,
        r = l + w / count - 0.032
      for (let p = 0; p < 2; p++) {
        const a = (p * apron) / 2,
          b = a + apron / 2 - 0.03
        face(
          point(l, 0.212, a),
          point(l, 0.212, b),
          point(r, 0.212, b),
          point(r, 0.212, a),
          [0xd9c9b7, 0xddccba, 0xd6c6b6][(i + p) % 3],
        )
      }
    }
    for (const side of both) {
      const x = side * (w / 2 - 0.28)
      strip(x, 0.09, 0.43, 0.27, 0.21, h - 0.31, tint)
      strip(x, 0.13, 0.5, 0.32, 0.21, 0.36, coping)
    }
  }

  // Paired doors, metal pulls and a transom light over the display glass.
  function shop(x, w, frame = charcoal, door = false, sill = frame) {
    const n = Math.max(2, Math.round(w / 1.54)),
      pitch = (w - 0.18) / n
    panel(x, 0.21, 0.041, w, 3.44, frame)
    for (let i = 0; i < n; i++) {
      const a = x + (i - (n - 1) / 2) * pitch
      panel(a, 0.67, 0.069, pitch - 0.079, 2.07, [0x285671, 0x38637c, 0x2a6179, 0x346681][i % 4])
      panel(a, 2.83, 0.071, pitch - 0.079, 0.68, i % 4 ? 0x76a2a4 : 0x669894)
      panel(a, 0.32, 0.077, pitch - 0.12, 0.29, sill)
    }
    strip(x, 0.123, w, 0.23, 0.604, 0.093, frame)
    if (!door) return
    strip(x, 0.161, 2.42, 0.19, 0.21, 2.57, frame)
    for (const side of both) {
      const u = x + side * 0.585
      panel(u, 0.34, 0.272, 1.042, 2.29, 0x285671)
      panel(u, 0.28, 0.278, 1.08, 0.18, sill)
      strip(x + side * 0.154, 0.332, 0.054, 0.065, 1, 0.69, brass)
      for (const y of [1.04, 1.61]) strip(x + side * 0.154, 0.288, 0.038, 0.09, y, 0.036, brass)
    }
  }

  function canvas(x, w, tint, stripe, depth = 1.9) {
    const count = stripe ? Math.ceil(w / 0.3) | 1 : 1
    const step = w / count
    for (let i = 0; i < count; i++) {
      const l = x - w / 2 + i * step,
        r = l + step,
        col = i % 2 ? stripe : tint
      const a = point(l, 3.16, depth),
        b = point(r, 3.16, depth)
      face(a, b, point(r, 3.99, 0.12), point(l, 3.99, 0.12), col)
      face(point(l, 2.85, depth), point(r, 2.85, depth), b, a, col)
      if (stripe) {
        paint.setHex(col)
        triangle(point(l, 2.85, depth), point((r + l) / 2, 2.76, depth), point(r, 2.85, depth))
      }
    }
    // The back of the cloth is visible from the restaurant terrace.
    const left = x - w / 2,
      right = x + w / 2
    face(
      point(left, 3.99, 0.12),
      point(right, 3.99, 0.12),
      point(right, 3.16, depth),
      point(left, 3.16, depth),
      stripe ? 0xcfc3aa : tint,
    )
    for (const side of both) {
      const u = x + side * (w / 2 - 0.018)
      beam([u, 3.14, 0.13], [u, 3.14, depth], 0.052, 0.057, charcoal)
      beam([u, 3.94, 0.12], [u, 3.14, depth], 0.043, 0.048, charcoal)
    }
  }

  function urn(x, z, tint = 0x805446) {
    block(0.54, 0.54, 0.21, 0.87, tint, { x, z, bevel: 0.13, scale: 1.4 })
    strip(x, z, 0.78, 0.78, 0.83, 0.099, tint)
    for (let j = 0; j < 17; j++) {
      const a = 2.4 * j,
        r = 0.34 + j * 0.014
      const tip = point(x + r * Math.cos(a), 1.56 - 0.042 * j, z + r * Math.sin(a))
      const leaf = (n) =>
        point(x + 0.28 * Math.cos(a + n), 1.24 + 0.12 * Math.sin(j), z + 0.28 * Math.sin(a + n))
      paint.setHex([0x235740, 0x577937, 0x487342, 0x638948][j % 4])
      triangle(point(x, 0.87, z), leaf(0.54), tip)
      triangle(point(x, 0.87, z), tip, leaf(-0.54))
    }
  }

  function table(x, z, fabric = 0x97674b) {
    disk(x, z, 0.29, 0.216, 0.276, charcoal, 8)
    strip(x, z, 0.1, 0.1, 0.27, 0.65, charcoal)
    disk(x, z, 0.53, 0.915, 0.985, oak, 10)
    for (const side of both) {
      const u = x + side * 0.81
      strip(u, z, 0.49, 0.5, 0.65, 0.063, fabric)
      for (const edge of both) {
        strip(u - side * 0.19, z + edge * 0.212, 0.039, 0.039, 0.21, 0.45, charcoal)
        strip(u + side * 0.21, z + edge * 0.212, 0.043, 0.042, 0.21, 1, charcoal)
      }
      for (const y of [0.94, 1.095]) strip(u + side * 0.21, z, 0.046, 0.465, y, 0.095, fabric)
      disk(x + side * 0.26, z, 0.123, 0.986, 1.007, cream, 7)
    }
    strip(x, z - 0.15, 0.115, 0.115, 0.986, 0.143, 0xf1c881)
  }

  function parasol(x, z, cloth) {
    strip(x, z, 0.051, 0.051, 0.99, 2.15, cream)
    const rim = (i, y) =>
      point(x + 1.43 * Math.cos((i * Math.PI) / 5), y, z + 1.43 * Math.sin((i * Math.PI) / 5))
    for (let i = 0; i < 10; i++) {
      const a = rim(i, 2.58),
        b = rim(i + 1, 2.58)
      paint.setHex(cloth[i % 2])
      triangle(point(x, 3.19, z), b, a)
      triangle(point(x, 3.18, z), a, b)
      face(a, b, rim(i + 1, 2.46), rim(i, 2.46), cloth[i % 2])
    }
  }
  function boutique(u, north, w, d, tint, stripe) {
    shell(u, north, w, d, 5.46, tint)
    shop(0, w - 1.3, charcoal, true, 0x485255)
    if (u === 197 || u === 150 || u === -28.25) {
      // Family-owned shops with interrupted awnings and a separate entry.
      for (const side of both) canvas(side * (w / 4 + 0.54), w / 2 - 2.19, stripe)
      strip(0, 0.66, 2.92, 1.39, 3.48, 0.17, stripe)
    } else if (u === 61.75 || u === 86 || u === 210 || u === -10) {
      strip(0, 0.91, w - 0.85, 1.97, 3.39, 0.19, stripe)
      for (const n of [-1, 0, 1]) {
        const a = n * (w / 2 - 0.86)
        beam([a, 4.38, 0.03], [a, 3.52, 1.82], 0.049, 0.049, charcoal)
      }
    } else canvas(0, w - 0.96, stripe, cream)
    strip(0, 0.115, w - 0.41, 0.24, 4.94, 0.14, cream)
    for (const side of both) urn(side * (w / 2 - 0.94), 1.07)
  }

  // The western block, where the guideway turns over the side street.
  shell(-51, true, 14, 13, 6.16, 0xf6d7d1)
  shop(0, 12.67, 0x65555b, true, 0xca8881)
  for (const side of both) {
    canvas(side * 4.13, 4.16, 0xd86c82, cream)
    urn(side * 1.88, 0.95)
  }
  strip(0, 0.12, 2.32, 0.32, 3.63, 2.16, cream)
  mark('The Happy Cake Shop', 4.7, 2.27, 2.13, 0xad4562, 0.302)
  boutique(-39, true, 10, 14, 0xe8ceaa, 0x315646)
  shell(-17.5, true, 33, 23, 6.21, 0xeee5d2)
  for (let i = -2; i <= 2; i++) {
    const x = i * 6.35
    shop(x, 5.88, 0x4b3830, !i, 0x683735)
    canvas(x, 5.9, 0x863242)
    for (const dir of both) {
      const dx = x + dir * 3.046
      disk(dx, 0.22, 0.109, 0.35, 4.44, cream, 7)
      strip(dx, 0.22, 0.27, 0.28, 4.3, 0.23, cream)
    }
  }
  strip(0, 0.19, 32.83, 0.54, 4.47, 0.18, cream)
  mark('UNDERWOOD’S', 5.18, 8.5, 0.97, 0x453126)
  beam([0, 6, 0.14], [0, 5.73, 0.65], 32.88, 0.16, 0xb4583c)
  for (let i = -45; i <= 45; i++) beam([i * 0.36, 6.08, 0.14], [i * 0.36, 5.81, 0.65], 0.087, 0.061, 0xd48254)

  // DCOOP's Mellow Mushroom. The metal brow at the entrance sits higher
  // than the fabric shades, with vertical sconces either side of the doors.
  // https://www.dcoop.com/commercial/mellow-mushroom-avondale
  shell(32, true, 45, 27, 6.96, 0xeac9b6, 0xf7ebd3)
  for (const side of both) {
    for (const n of [0, 1]) {
      const x = side * (8.71 + n * 8.81)
      shop(x, 8.2, 0x442f2a, false, 0x744939)
      canvas(x, 8.16, 0x796255)
      table(x, 2.25, 0x55342c)
      urn(x + side * 3.22, 2.1, charcoal)
    }
    for (const x of [4.27, 13.15, 22.15]) {
      strip(side * x, 0.18, 0.48, 0.54, 0.2, 6.95, 0xd8ae98)
      strip(side * x, 0.18, 0.72, 0.72, 6.88, 0.32, cream)
    }
    strip(side * 2.97, 0.25, 0.33, 0.28, 2.33, 1.07, brass)
    panel(side * 2.97, 2.41, 0.41, 0.21, 0.89, 0xffe690)
    lamp(side * 2.97, 2.84, 0.49, 0xffd791)
    urn(side * 2.92, 1, charcoal)
  }
  shop(0, 4.77, 0x968e83, true, 0xb8b9b8)
  strip(0, 0.98, 7.95, 2.11, 3.75, 0.32, cream)
  face(
    point(-3.97, 3.75, -0.08),
    point(3.97, 3.75, -0.08),
    point(3.97, 3.75, 2.04),
    point(-3.97, 3.75, 2.04),
    0xd7c5ad,
  )
  for (const x of [-2.69, 0, 2.69]) strip(x, 1.54, 0.21, 0.21, 3.72, 0.04, 0xffe690)
  strip(0, 2, 7.96, 0.089, 3.77, 0.06, 0x7d6254)
  mark('Mellow Mushroom', 5.19, 5.98, 2.02, 0x563933)
  boutique(61.75, true, 14.5, 13, 0xe1ddce, 0x282e35)

  // The Brick Restaurant at the next corner. Staggered headers, lintels,
  // a long orange-red fabric canopy and a strand of warm bulbs.
  // https://www.thebrickofavondale.com/
  function masonry(w, base, rows) {
    for (let j = 0; j < rows; j++) {
      const y = base + 0.121 * j
      panel(0, y, 0.02, w, 0.011, 0xc29075)
      for (let x = -w / 2 + 0.16 + (j % 2) * 0.15; x < w / 2 - 0.17; x += 0.945)
        if (Math.sin(j * 7 + x * 15) > -0.2)
          panel(x, y + 0.013, 0.029, 0.29, 0.097, j % 3 ? 0x874739 : 0xb16146)
    }
  }
  shell(106, true, 18, 29, 6.97, 0x9b5038, 0xae664f)
  masonry(17.81, 3.71, 26)
  for (const side of [-1, 0, 1]) shop(side * 5.58, 5.14, 0x373331, !side, 0x6b382c)
  canvas(0, 17.63, 0xd9542c, null, 4.3)
  strip(0, 0.17, 7.79, 0.34, 4.26, 2.33, 0xfff4da)
  mark('Brick Restaurant', 5.4, 7.48, 2.23, 0xb64c35, 0.36)
  for (const side of both) {
    for (const x of [2.98, 5.2, 7.42]) table(side * x, 2.33, 0xb16c40)
    for (const x of [8.54, 1.65]) {
      strip(side * x, 4, 0.077, 0.077, 0.21, 2.96, charcoal)
      urn(side * x, 4.57)
    }
    strip(side * 5.1, 4, 6.98, 0.069, 1.13, 0.076, charcoal)
    for (let k = 0; k < 18; k++) strip(side * (1.69 + k * 0.4), 4, 0.036, 0.041, 0.21, 0.95, charcoal)
  }
  for (let j = 0; j < 4; j++) {
    const y = 2.97 - 0.18 * Math.sin((j * Math.PI) / 4)
    const y1 = 2.97 - 0.18 * Math.sin(((j + 1) * Math.PI) / 4)
    beam([-8.5 + j * 4.25, y, 3.9], [-4.25 + j * 4.25, y1, 3.9], 0.034, 0.031, charcoal)
    for (let k = 0; k < 6; k++)
      disk(
        -8.5 + (j + k / 6) * 4.25,
        3.9,
        0.064,
        y + ((y1 - y) * k) / 6 - 0.12,
        y + ((y1 - y) * k) / 6,
        0xffe690,
        6,
      )
  }
  boutique(122, true, 14, 26, 0xece2d7, 0x27272a)
  mark('E M O R Y', 4.46, 5.5, 0.75, charcoal)
  boutique(136, true, 14, 26, 0x9abfb8, 0x2c625d)
  boutique(150, true, 14, 26, 0xe5bd98, 0x86414d)
  shell(165, true, 16, 32, 6.36, cream)
  shop(0, 14.76, 0x51544b, true, 0x7c5541)
  mark('Josephine', 4.84, 5.9, 2.32, 0x91422e)
  for (const side of both) {
    canvas(side * 4.88, 5.37, 0xc6886b)
    urn(side * 2.02, 1.27)
    table(side * 5.47, 1.94)
  }

  // The Blue Fish, 3551 St. Johns. Shaded terrace and upstairs ribbon windows.
  // https://bluefishjax.com/
  shell(202, true, 18, 33, 8.04, 0x67b4bf)
  shop(0, 16.84, charcoal, true, 0x5497a1)
  panel(0, 5.33, 0.06, 16.28, 1.94, charcoal)
  for (let i = -4; i <= 4; i++) panel(i * 1.8, 5.42, 0.08, 1.69, 1.73, i % 3 ? 0x38637c : 0x669894)
  strip(0, 1.97, 17.53, 3.91, 3.58, 0.14, charcoal)
  face(
    point(-8.76, 3.58, 0),
    point(8.76, 3.58, 0),
    point(8.76, 3.58, 3.92),
    point(-8.76, 3.58, 3.92),
    charcoal,
  )
  strip(0, 3.91, 17.56, 0.16, 3.46, 1.04, 0x192329)
  mark('The Blue Fish', 3.99, 5.86, 1.04, 0xbbe8ef, 4.014)
  for (const side of both) {
    for (const x of [2.88, 8.38]) strip(x * side, 3.8, 0.101, 0.101, 0.2, 3.4, charcoal)
    table(5.84 * side, 5.3, charcoal)
    parasol(5.84 * side, 5.3, [0x276983, 0x4c91a6])
    palm(2.93 * side, 5.81, 0.21, 5.2)
    urn(2.93 * side, 4.45)
  }
  boutique(216, true, 10, 21, cream, 0xbd2e2d)
  mark('WHIT’S', 4.47, 4.39, 0.82, 0x2d6790)
  boutique(226, true, 10, 27, 0xcabb9e, 0x744536)
  mark('CORK THYME', 4.46, 5.73, 0.72, 0x3f392e)

  // South sidewalk, including the side-street gap between Sushiko and Old Cup.
  shell(-46, false, 19, 23, 5.28, 0xcbb397)
  shop(0, 17.72, charcoal, true, 0x756a5e)
  strip(0, 1, 18.63, 2.18, 3.61, 0.24, 0x444749)
  strip(0, 2.05, 18.63, 0.21, 3.43, 1.32, 0x164990)
  mark('Shores', 4.09, 9.5, 1.24, cream, 2.17)
  for (const x of both) {
    strip(x * 8.81, 1.87, 0.113, 0.113, 0.2, 3.51, charcoal)
    strip(x * 1.69, 1.48, 0.12, 0.12, 0.2, 1, 0xe5af3b)
  }
  boutique(-28.25, false, 16.5, 21, 0xdbd6ce, 0x853945)
  boutique(-10, false, 20, 19, 0xead9ba, 0x566d57)
  // https://sushikojax.com/
  shell(17, false, 12, 16, 5.61, 0xdbc5ae)
  shop(0, 10.87, charcoal, true, 0x603934)
  canvas(0, 11.47, 0xb52626, null, 2.16)
  strip(0, 0.12, 6.11, 0.31, 3.93, 1.56, 0x84211e)
  mark('Sushiko', 4.69, 5.86, 1.47, cream, 0.298)
  for (const side of both) {
    table(side * 3.73, 1.47, charcoal)
    for (const offset of [2.12, 4.89]) {
      const x = side * offset
      strip(x, 1.49, 0.047, 0.047, 2.33, 0.97, charcoal)
      disk(x, 1.49, 0.173, 2.41, 2.83, 0xde4931, 8)
      disk(x, 1.49, 0.126, 2.36, 2.42, brass, 8)
      lamp(x, 2.41, 1.49, 0xffad65)
    }
  }
  boutique(31.5, false, 17, 16, cream, 0x285b4e)
  boutique(66.5, false, 19, 19, 0xdbbcae, 0x603945)
  mark('OLD CUP CAFÉ', 4.47, 5.89, 0.7, 0x623346)
  for (const side of both) table(side * 4.15, 1.71)
  boutique(86, false, 20, 15, 0xcac8c1, 0x393c43)
  boutique(103, false, 14, 16, 0xf2d1b6, 0x8a5731)

  // The Fox's short gingham café curtains stop half way up the panes.
  shell(117, false, 14, 17, 5.57, 0xf5eddb, 0x70999e)
  shop(0, 12.97, 0x25433d, true, 0x377269)
  strip(0, 0.19, 13.71, 0.39, 3.26, 0.14, 0x334c40)
  mark('The Fox', 4.41, 6.87, 1.96, 0x235448)
  for (const side of both) {
    panel(side * 3.92, 0.72, 0.092, 4.83, 0.74, cream)
    for (let i = 0; i < 25; i++) panel(side * (1.55 + i * 0.197), 0.72, 0.114, 0.088, 0.74, 0x699f92)
    for (let j = 0; j < 4; j++) panel(side * 3.92, 0.77 + j * 0.19, 0.133, 4.83, 0.078, 0x548578)
    urn(side * 5.89, 0.87, 0x305442)
  }
  panel(-3.67, 1.84, 0.14, 1.55, 0.55, charcoal)
  mark('OPEN', 2.12, 1.29, 0.5, 0xff5b51, 0.17, -3.67)
  boutique(129.5, false, 11, 22, 0xf1dfac, 0x546356)

  // https://mojobbq.com/ and the G4 Design storefront study
  // https://www.g4designinc.com/hospitality-projects/southern-grounds-avondale-jacksonville-florida
  shell(145, false, 20, 29, 6.53, 0x6f362d, 0x3d332c)
  masonry(19.34, 3.74, 22)
  shop(0, 18.64, charcoal, true, 0x67362a)
  canvas(0, 19.64, charcoal, null, 2.94)
  strip(0, 0.19, 7.21, 0.43, 4.07, 2.25, 0x32231f)
  mark('MOJO No. 4', 5.23, 6.85, 2.17, cream, 0.428)
  for (const x of [-7.46, -4.62, 4.62, 7.46]) table(x, 1.62, 0x95512d)
  shell(164.5, false, 19, 29, 6.26, 0xeeeade)
  for (const side of [-1, 0, 1]) {
    const x = side * 6.06
    shop(x, 5.5, charcoal, !side, 0x464845)
    panel(x, 1.7, 0.108, 5.37, 0.072, charcoal)
    for (const i of [-3, -1, 1, 3]) panel(x + i * 0.666, 0.64, 0.112, 0.057, 2.83, charcoal)
  }
  strip(0, 1.39, 18.12, 2.78, 3.47, 0.189, charcoal)
  for (let i = -2; i <= 2; i++) beam([4.32 * i, 4.54, 0.1], [4.32 * i, 3.6, 2.66], 0.048, 0.046, charcoal)
  mark('Southern Grounds', 4.91, 9.94, 2.19, charcoal)
  for (const side of both) {
    urn(side * 2.37, 2.49, charcoal)
    table(side * 4.71, 1.56, charcoal)
    table(side * 7.26, 1.56, charcoal)
  }

  // Biscottis, 3556. A segmental brick arch over each of three bowed fabric
  // shades, each carrying the restaurant's brush lettering and a metal lamp.
  // https://www.biscottis.net/
  shell(182, false, 16, 19, 5.91, 0x985943, 0x9e634e)
  masonry(15.81, 3.79, 17)
  strip(0, -0.149, 7.79, 0.54, 5.89, 0.42, 0x985943)
  strip(0, -0.149, 4.93, 0.54, 6.31, 0.29, 0xa06449)
  strip(0, -0.149, 5.18, 0.68, 6.56, 0.117, 0xd8b48e)
  for (const i of [-1, 0, 1]) {
    const x = 5.11 * i
    shop(x, 4.59, 0x4c6569, !i, 0x768e91)
    for (const dir of both) {
      const u = x + dir * 2.33
      strip(u, 0.12, 0.31, 0.25, 0.21, 3.32, 0x8b4938)
      strip(u, 0.166, 0.44, 0.32, 3.33, 0.23, 0xc99773)
    }
    function bow(j, width, y, z, rise) {
      const t = (j * Math.PI) / 16
      return point(x - width * Math.cos(t), y + rise * Math.sin(t), z)
    }
    for (let j = 0; j < 16; j++) {
      const ring = (k) => bow(k, 2.36, 3.56, 0.152, 1.15)
      const upper = (k) => bow(k, 2.59, 3.56, 0.152, 1.44)
      const brow = (k) => bow(k, 2.26, 3.46, 0.16, 1.17)
      const lip = (k) => bow(k, 2.26, 3.28, 1.51, 0.31)
      const edge = (k) => bow(k, 2.26, 2.87, 1.51, 0.025)
      face(ring(j), ring(j + 1), upper(j + 1), upper(j), j % 3 ? 0xb57255 : 0xd5976c)
      face(lip(j), lip(j + 1), brow(j + 1), brow(j), j % 2 ? 0x513a33 : 0x563e35)
      face(brow(j), brow(j + 1), lip(j + 1), lip(j), 0x392e25)
      face(edge(j), edge(j + 1), lip(j + 1), lip(j), 0x402b27)
      paint.setHex(0x3c2b23)
      triangle(point(x, 3.46, 0.15), brow(j + 1), brow(j))
    }
    mark('Biscottis', 3.206, 2.36, 0.626, cream, 1.533, x)
    beam([x, 5.25, 0.14], [x, 5.48, 0.91], 0.067, 0.068, charcoal)
    beam([x, 5.48, 0.91], [x, 5.29, 1.1], 0.067, 0.067, charcoal)
    disk(x, 1.1, 0.208, 5.14, 5.32, charcoal, 8)
    disk(x, 1.1, 0.137, 5.083, 5.14, 0xffe690, 8)
    lamp(x, 5.04, 1.1, 0xffd698)
    if (i) table(x, 1.83, 0x457075)
  }
  for (const side of both) for (const x of [2.51, 7.43]) urn(side * x, 1.114, 0x677674)
  boutique(197, false, 14, 15, 0xeee3c9, 0x603b31)
  mark('PETERBROOKE', 4.47, 6.51, 0.75, 0x3c2323)
  boutique(210, false, 12, 15, 0xf0d7c6, 0x313f42)
  boutique(223, false, 14, 15, 0xf0c9d4, 0x4b363e)
  mark('le macaron', 4.47, 5.41, 0.82, 0x5d303c)
}
