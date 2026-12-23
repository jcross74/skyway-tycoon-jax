import * as T from 'three'

// The old Civic Auditorium houses three different halls. The tall fly
// tower over the Moran stage is at the east end, toward Riverfront Plaza.
// https://pac.jaxevents.com/venue-info/parking/
// https://studio9arch.net/portfolio/times-union-performing-arts-center/
// https://commons.wikimedia.org/wiki/File:Times_Union_Center,_Water_St_2.jpg
export function jacoby({
  stone,
  site,
  box,
  profile,
  offsetRing,
  frames,
  point,
  metal,
  pale,
  offwhite,
  slate,
  limestone,
  scene,
}) {
  const cream = 0xe5d5c2,
    base = 0xc2b8aa,
    joint = 0x9c8f80,
    bronze = 0xb59057,
    glazing = 0x9abccc
  const sides = [-1, 1]
  const frame = (x, z, w, d, lo, hi, color) => box(w, d, lo, hi, color, { x, z })
  // Keep the mapped footprint in world coordinates. Separate the covered
  // drop-off, semicircular south marque and three glazed entrance bays.
  site(-229, 1, 65, 0)
  site(0, 0, 0, 0)
  const hall = [
    [-300, -18],
    [-296, -39],
    [-265, -32],
    [-264, -40],
    [-183, -19],
    [-144, -22],
    [-143, -6],
    [-142, 21],
    [-145, 23],
    [-148, 38],
    [-174, 31],
    [-190, 30],
    [-225, 34],
    [-270, 32],
    [-301, 34],
    [-302, 13],
    [-313, 12],
    [-317, 7],
    [-318, -7],
    [-311, -19],
  ]
  profile(offsetRing(hall, 1), 0.015, 0.66, base)
  profile(hall, 0.66, 12.75, glazing, { floors: 2 })
  profile(offsetRing(hall, 0.32), 12.75, 13.13, cream)
  profile(hall, 13.13, 13.23, 0x9e9d96)
  // Recesses in the precast panels. Batch the shadow lines as strips on
  // the outward-facing wall instead of boxing every individual panel.
  function panels(outline, low, high) {
    const ring = offsetRing(outline, 0.043)
    const stripe = (a, b, min, max, tint) =>
      frames.sides(
        [point(a[0], min, a[1]), point(b[0], min, b[1])],
        [point(a[0], max, a[1]), point(b[0], max, b[1])],
        tint,
        0,
        false,
        false,
      )
    ring.forEach(([x, z], i) => {
      const [a, b] = ring[(i + 1) % ring.length]
      const span = Math.hypot(a - x, b - z)
      if (span < 6) return
      const at = (t) => [x + t * (a - x), z + t * (b - z)]
      const n = Math.round(span / 4.45)
      for (let j = 1; j < n; j++) {
        stripe(at(j / n), at(j / n + 0.053 / span), low, high, 0xab9f92)
        stripe(at(j / n + 0.053 / span), at(j / n + 0.1 / span), low, high, 0xf3eddd)
      }
      stripe([x, z], [a, b], high - 0.36, high - 0.28, 0xb3a493)
      if (low < 1) {
        stripe([x, z], [a, b], low, low + 0.63, 0xbeb5ab)
        stripe([x, z], [a, b], low + 0.63, low + 0.71, joint)
      }
    })
  }
  // Blank, panelled acoustic enclosures flank the shared glazed foyers.
  for (const ring of [
    [
      [-297, -37],
      [-266, -30],
      [-267, 31],
      [-300, 33],
    ],
    [
      [-219, 16],
      [-180, 16],
      [-148, 22],
      [-148, 37],
      [-174, 30],
      [-190, 29],
      [-219, 32],
    ],
    [
      [-182, -18],
      [-145, -21],
      [-145, -7],
      [-182, -6],
    ],
  ]) {
    const shell = offsetRing(ring, 1.4)
    profile(shell, 0.6, 13.5, cream, { skin: stone })
    panels(shell, 0.6, 13.5)
    profile(offsetRing(shell, 0.12), 13.5, 13.76, pale)
  }
  // Clipped corners and a shallow bow on the river side of Jacoby Hall.
  const jacobyHall = [
    [-293, -26],
    [-284, -29],
    [-267, -24],
    [-262, -10],
    [-262, 17],
    [-267, 26],
    [-282, 29],
    [-295, 23],
  ]
  panels(jacobyHall, 13.22, 22.3)
  profile(jacobyHall, 13.22, 22.3, cream, { skin: stone })
  profile(offsetRing(jacobyHall, 0.17), 22.3, 22.59, offwhite)
  profile(jacobyHall, 22.59, 22.68, 0xc2beb5)
  const auditorium = [
    [-228, -27],
    [-185, -16],
    [-168, -13],
    [-168, 17],
    [-216, 22],
    [-233, 12],
  ]
  panels(auditorium, 13.2, 22.5)
  profile(auditorium, 13.2, 22.5, cream)
  profile(offsetRing(auditorium, 0.15), 22.5, 22.74, pale)
  profile(auditorium, 22.74, 22.84, 0xb6b3a9)
  for (const [x, z] of [
    [-280, 4],
    [-207, 4],
    [-254, -13],
  ]) {
    const y = x === -254 ? 13.23 : 22.84
    frame(x, z, 11, 6, y - 0.2, y + 1.15, limestone)
    frame(x, z, 11.23, 6.18, y + 1.15, y + 1.26, pale)
    for (let j = -2; j <= 2; j++) box(1.8, 1.8, y + 1.26, y + 1.4, metal, { x: x + j * 2, z, bevel: 0.52 })
  }
  site(-162, 3, 0, -0.065)
  box(20, 34, 13.2, 30.9, cream)
  box(20.28, 34.22, 30.9, 31.12, pale)
  box(19.98, 33.94, 31.12, 31.2, 0xb5b2ab)
  for (const side of sides) {
    for (let i = -3; i <= 3; i++) {
      frame(side * 10.025, i * 4.25, 0.07, 0.056, 13.2, 30.9, 0xc7bbad)
    }
    for (let i = -3.5; i <= 3.5; i++) frame(side * 10.045, i * 4.25, 0.1, 0.27, 26.25, 29.32, 0xb6ab9e)
    frame(0, side * 17.04, 19.75, 0.09, 26.1, 30.82, 0xb1a99d)
    for (let i = 0; i < 14; i++)
      frame(0, side * 17.12, 19.8, 0.13, 26.2 + 0.33 * i, 26.32 + 0.33 * i, 0xd5ccbd)
    for (let j = -4; j <= 4; j++) frame(j * 2.44, side * 17.16, 0.22, 0.23, 13.2, 31.13, cream)
  }

  // Entrance details all use local +Z towards the visitor.
  function doors(x, z) {
    frame(x, z, 2.64, 0.16, 0.67, 3.57, 0x293940)
    for (const dx of [-1.28, 0, 1.28]) frame(x + dx, z + 0.11, 0.088, 0.1, 0.66, 3.54, offwhite)
    for (const y of [0.68, 3.46]) frame(x, z + 0.1, 2.65, 0.11, y, y + 0.11, pale)
    for (const dx of [-0.125, 0.125]) frame(x + dx, z + 0.22, 0.055, 0.075, 1.38, 1.99, bronze)
  }
  function pier(x, z, h) {
    frame(x, z, 1.08, 1.36, 0.5, h, cream)
    frame(x, z, 1.38, 1.55, 0.55, 3.48, cream)
    frame(x, z, 1.5, 1.65, 0.52, 0.84, base)
    frame(x, z + 0.688, 0.12, 0.062, 3.51, h - 0.27, base)
    frame(x, z + 0.75, 0.34, 0.25, h - 2.62, h - 1.21, slate)
    for (let j = 0; j < 3; j++)
      frame(x, z + 0.87, 0.305, 0.14, h - 2.56 + 0.445 * j, h - 2.16 + 0.445 * j, 0xfff6d8)
  }
  // Broad sweep of unbroken blue glass behind a freestanding arcade.
  // https://commons.wikimedia.org/wiki/File:Times_Union_Center_taken_from_near_St._Johns_River.jpg
  // https://commons.wikimedia.org/wiki/File:CSX_and_Time-Union_Center.JPG
  const rotunda = (a, r) => [-247 + Math.sin(a) * r, 18 + Math.cos(a) * r]
  const arc = (r) => {
    const sweep = Array.from({ length: 41 }, (_, i) => rotunda(0.995 - i * 0.04975, r))
    return [[sweep[0][0], 27], ...sweep, [sweep.at(-1)[0], 27]]
  }
  site(0, 0, 0, 0)
  for (let i = 0; i < 4; i++)
    profile(arc(40.2 - i * 0.51), 0.035 + i * 0.16, 0.195 + i * 0.16, base, { smooth: true })
  profile(arc(32.5), 0.675, 13.15, 0xc0e5ff, { floors: 1, smooth: true })
  for (const [y, r] of [
    [3.57, 32.6],
    [8.91, 32.59],
    [12.53, 32.62],
  ])
    profile(arc(r), y, y + 0.095, pale, { smooth: true, cover: false })
  for (const [y, h, r, c] of [
    [13.15, 13.39, 38.68, offwhite],
    [13.39, 13.55, 38.4, joint],
    [13.55, 14.83, 38.45, cream],
    [14.83, 14.97, 38.5, joint],
    [14.97, 15.23, 38.73, pale],
    [15.23, 15.31, 38.35, 0xaca99e],
  ])
    profile(arc(r), y, h, c, { smooth: true })
  // The helpers batch verticals and tops. The deep arcade also needs an underside.
  const ceiling = (outline, y) => frames.cap(outline.map(([x, z]) => point(x, y, z)).reverse(), cream)
  ceiling(arc(38.67), 13.15)
  for (let j = -5; j <= 5; j++) {
    const a = j * 0.19
    site(-247, 18, 0, -a)
    pier(0, 37.87, 13.2)
    for (const dx of [-0.16, 0.16]) frame(dx, 32.55, 0.073, 0.11, 0.68, 13.14, offwhite)
    if (j < 5) {
      site(-247, 18, 0, -a - 0.095)
      if ([1, 3].includes(Math.floor(Math.abs(j + 0.5)))) doors(0, 32.6)
      else frame(0, 32.55, 0.055, 0.11, 0.68, 13.14, metal)
    }
  }

  // Lower lobby walks terminate on the landside edge of the Riverwalk.
  site(-246, 54, 0, 0)
  frame(0, 0, 47, 9, 0, 0.081, base)
  for (const [u, len] of [
    [-14, 27],
    [5, 24],
    [17, 23],
  ]) {
    frame(u, len / 2, 3.6, len, 0, 0.068, base)
    for (let i = 5; i < len; i += 2.25) frame(u, i, 3.6, 0.045, 0.068, 0.088, joint)
  }
  for (let i = -4; i <= 4; i++) {
    const x = i * 4.6
    frame(x, 5, 0.19, 0.19, 0.02, 1.03, slate)
    frame(x, 5, 0.2, 0.2, 1.03, 1.11, metal)
  }
  // Brick promenade on the Riverfront Plaza side, with a walk leading to
  // Water Street and the river rather than ending the entry stairs in turf.
  site(-125, 9, 0, -0.035)
  frame(0, 0, 8.5, 91, 0.01, 0.092, 0xb6a695)
  for (let i = -8; i <= 8; i++) frame(0, i * 5, 8.45, 0.14, 0.092, 0.11, base)
  for (const side of sides) frame(4 * side, 0, 0.47, 91, 0.092, 0.112, base)
  site(-241.5, -34.18, 0, 0.2535)
  frame(0, -15, 41, 13, 0, 0.094, base)
  for (let i = -5; i <= 5; i++) frame(i * 3.4, -19, 0.045, 4.85, 0.094, 0.112, joint)
  // Water Street is lower than the lobby. The two drop-off aprons rise
  // gently to meet the central porte-cochère on either side of the steps.
  for (const side of sides) {
    const lane = (i, d, h = 0) => {
      const t = i / 12
      return point(
        side * (10 + t * 29 + d * 5 * t),
        0.66 - 0.546 * t + h,
        -9.75 - 13 * t * t + d * 4.14 * (1 - t),
      )
    }
    for (let i = 0; i < 12; i++) {
      const run = (d, u, h = 0) => [lane(i, d, h), lane(i + 1, d, h), lane(i + 1, u, h), lane(i, u, h)]
      const face = (r) => (side > 0 ? r : r.reverse())
      const paving = face(run(-1, 1))
      frames.cap(paving, 0x968e84)
      frames.sides(
        paving.map(([x, , z]) => [x, 0.01, z]),
        paving,
        limestone,
        0,
      )
      for (const edge of sides) frames.cap(face(run(edge - 0.03, edge + 0.03, 0.018)), base)
    }
  }
  // Louvered service bays either side of the river entrance.
  for (const [x, z, yaw] of [
    [-288, 34.18, -0.061],
    [-194, 30.92, -0.104],
  ]) {
    site(x, z, 0, yaw)
    for (const side of sides) {
      frame(side * 2.48, 0.12, 4.25, 0.18, 1.58, 3.03, metal)
      for (let i = 0; i < 6; i++) frame(side * 2.48, 0.24, 4.25, 0.09, 1.61 + 0.24 * i, 1.71 + 0.24 * i, base)
    }
    frame(0, 1.25, 12, 1.83, 0.05, 0.68, base)
    frame(0, 1.25, 11.8, 1.68, 0.68, 1.4, 0x364e31)
  }

  // Fine serif lettering in the suspended Water Street grille and on
  // the east canopy. Use the venue's current name on the historic fascia.
  // https://commons.wikimedia.org/wiki/File:Times_Union_Center,_Water_St_1.jpg
  // https://commons.wikimedia.org/wiki/File:Times_Union_Center_taken_from_Jacksonville_Landing.jpg
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 160
  const ctx = canvas.getContext('2d')
  ctx.textAlign = 'center'
  ctx.fillStyle = '#e8c27b'
  ctx.font = '94px Georgia,serif'
  ctx.fillText('JACKSONVILLE CENTER', 768, 89, 1480)
  ctx.font = 'bold 46px Georgia,serif'
  ctx.fillText('F O R   T H E   P E R F O R M I N G   A R T S', 768, 148, 1460)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 6
  const lettering = new T.MeshBasicMaterial({ map, alphaTest: 0.25, toneMapped: false })
  function entrance(x, z, yaw, depth, width) {
    site(x, z, 0, yaw)
    const front = depth - 0.32,
      h = depth > 10 ? 8.55 : 6.87
    for (let i = 0; i < 4; i++)
      frame(0, depth + 1.4 - i * 0.21, width + 4, 4.4 - i * 0.42, 0.03 + 0.16 * i, 0.19 + 0.16 * i, base)
    frame(0, depth / 2, width + 3, depth + 1, 0.01, 0.67, 0xcfc3af)
    if (depth > 10) frame(0, 9.75, width + 3.04, 8.28, 0.62, 0.678, 0x968e84)
    for (const side of sides) {
      frame(side * (width / 2 - 0.78), 1.26, 0.68, 2.12, 0.66, h, cream)
      frame(side * (width / 2 - 0.78), 1.28, 0.77, 2.25, h - 0.51, h, pale)
    }
    frame(0, depth / 2, width, depth + 0.4, h, h + 0.6, cream)
    ceiling(
      [
        [-width / 2, 0],
        [width / 2, 0],
        [width / 2, depth + 0.2],
        [-width / 2, depth + 0.2],
      ],
      h,
    )
    frame(0, depth / 2, width + 0.64, depth + 0.78, h + 0.6, h + 0.78, pale)
    frame(0, depth / 2, width + 0.21, depth + 0.52, h + 0.78, h + 0.89, 0xb3ada2)
    for (const s of sides) {
      pier(s * (width / 2 - 1.12), front - 0.8, h)
      for (const j of [1, 3]) doors(s * j * 2.38, 0.23)
    }
    // Sloping centre and side rails over the four stone treads.
    for (const dx of [-width * 0.46, -4.9, 4.9, width * 0.46]) {
      const rail = (y, t) => [point(dx - 0.048, y, depth + t), point(dx + 0.048, y, depth + t)]
      for (const [t, height] of [
        [1.78, 1.68],
        [3.65, 1.03],
      ])
        frame(dx, depth + t, 0.084, 0.084, 0.09, height, slate)
      const back = rail(1.6, 1.78),
        near = rail(0.95, 3.65)
      const run = [back[0], back[1], near[1], near[0]]
      const top = run.map(([a, y, b]) => [a, y + 0.083, b])
      frames.sides(run, top, slate, 0)
      frames.cap(top, metal)
    }
    frame(0, front, width - 2, 0.14, h - 1.74, h, 0x544d43)
    for (const s of sides) {
      for (const d of [0, 0.23])
        frame(s * (width / 2 - 1.75 - d), front + 0.1, 0.085, 0.12, h - 1.83, h, pale)
      for (let i = 0; i < 4; i++)
        frame(s * (width / 2 - 1.43), front + 0.13, 1.35, 0.1, h - 1.51 + i * 0.38, h - 1.44 + i * 0.38, pale)
    }
    for (const y of [h - 1.79, h - 0.12]) frame(0, front + 0.1, width - 1.5, 0.15, y, y + 0.1, pale)
    const name = new T.Mesh(new T.PlaneGeometry(14.8, 1.5), lettering)
    name.position.set(...point(0, h - 0.9, front + 0.2))
    name.rotation.y = -yaw
    name.name = 'Jacksonville Center for the Performing Arts'
    scene.add(name)
  }
  entrance(-241.5, -34.18, Math.PI + 0.2535, 16, 19.1)
  for (let j = -6; j <= 6; j++) frame(j * 3.58, 0.038, 0.091, 0.16, 0.67, 12.8, pale)
  for (const y of [3.56, 10.32, 12.34]) frame(0, 0.046, 44, 0.12, y, y + 0.12, offwhite)
  for (const side of sides) {
    frame(side * 17, 18, 11, 2, 0.02, 1.11, base)
    frame(side * 17, 18, 10.5, 1.74, 1.11, 1.94, 0x365531)
    frame(side * 11.4, 18, 0.81, 0.81, 0.15, 7.34, offwhite)
    frame(side * 11.4, 18, 1.23, 1.23, 7.34, 7.82, cream)
  }
  site(-142.53, 7.5, 0, -Math.PI / 2 - 0.035)
  box(25.06, 3.7, 0.71, 13.04, glazing, { z: 1.56, floors: 2 })
  for (let j = -3; j <= 3; j++) frame(j * 3.75, 3.45, 0.121, 0.117, 0.67, 13.01, offwhite)
  frame(0, 1.5, 25.4, 4.1, 13.04, 13.4, pale)
  entrance(-139.1, 7.4, -Math.PI / 2 - 0.035, 5.8, 23)
}
