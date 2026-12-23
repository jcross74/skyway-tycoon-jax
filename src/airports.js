// Layout follows the terminal and gate footprints in the OpenStreetMap
// extract. The 2027 scenario includes the six planned gates of Concourse B.
// https://www.flyjacksonville.com/PDFs/JAXMP/JAX-master-plan-2012/MP-JAX-all.pdf#page=56
// https://www.flyjacksonville.com/PDFs/PFC26-14-C-00-JAX.pdf#page=1
export function addAirports(kit) {
  const { site, point, block, beam, cap, wall, disk, terrace, lamp, palm, sign, both } = kit
  const trim = 0xfff7e7,
    roof = 0xdde2db,
    steel = 0x9cabb5,
    blue = 0x34627a,
    glass = 0x38758d
  const navy = 0x1b4058,
    concrete = 0xb6b9b3,
    stone = 0xcbb69c,
    gold = 0xfaba42
  const ink = 0x26363f,
    teal = 0x0e979a,
    glow = 0xffe690
  const place = (x, z, r, angle) => site(30.325 - z / 110900, x / 96150 - 81.66, r, angle)
  const box = (x, z, w, d, y, h, c, bevel = 0) => block(w, d, y, y + h, c, { x, z, bevel })
  const angle = 0.2
  function apron(x = 0, z = 0, yaw = 0, r = 0) {
    place(
      -2440 + x * Math.cos(angle) - z * Math.sin(angle),
      -18478 + z * Math.cos(angle) + x * Math.sin(angle),
      r,
      angle + yaw,
    )
  }
  function vents(x, z, y) {
    box(x, z, 9, 5, y, 1.3, steel)
    box(x, z, 9.2, 5.2, y + 1.3, 0.22, roof)
    for (const s of both) disk(x + s * 2.2, z, 1.66, y + 1.52, y + 1.73, ink, 8)
  }

  // Local x runs from tail to nose. Circular cross sections also shape
  // the nacelles, with opposing end caps for the inlet and exhaust.
  function airliner(x, z, dir, livery) {
    const [body, accent] = livery
    const p = (a, y, b) => point(x + dir * a, y, z + dir * b)
    const ring = (a, y, b, r, n = 12) =>
      Array.from({ length: n }, (_, i) => {
        const t = (i * 2 * Math.PI) / n
        return p(a, y + Math.cos(t) * r, b - Math.sin(t) * r)
      })
    const profile = [
      [-20, 5.4, 0.29],
      [-16, 5.15, 1.09],
      [-11, 4.43, 1.9],
      [-7.4, 4.33, 2.09],
      [12.6, 4.33, 2.09],
      [15.4, 4.26, 1.93],
      [17.4, 4, 1.51],
      [19.2, 3.84, 0.91],
      [20, 3.84, 0.23],
    ]
    const sections = profile.map(([a, y, r]) => ring(a, y, 0, r))
    cap([...sections[0]].reverse(), steel)
    for (let i = 1; i < sections.length; i++) wall(sections[i - 1], sections[i], i < 3 ? body : trim)
    cap(sections.at(-1), trim)
    // A flared rudder and two swept-back horizontal stabilizers.
    const fin = (side, outline) => outline.map(([a, h]) => p(a, h, side))
    const shell = (a, b, c) => {
      wall(a, b, c)
      cap(b, c)
      cap(a.reverse(), c)
    }
    const keel = [
      [-18, 5.3],
      [-12, 5.3],
      [-17.5, 12.5],
      [-19.8, 12.5],
    ]
    shell(fin(0.31, keel), fin(-0.31, keel), body)
    const stripe = [
      [-19, 9],
      [-14.75, 9],
      [-15.8, 10.35],
      [-19.4, 10.35],
    ]
    shell(fin(0.34, stripe), fin(-0.34, stripe), accent)
    const nose = (a, y, b) => [x + dir * a, y, z + dir * b]
    for (const s of both) {
      const wing = (base, tip, plan, c) => {
        const contour = (y) => plan.map(([a, b, h]) => p(a, y + h, b * s))
        const low = contour(base),
          high = contour(tip)
        if (s < 0) {
          low.reverse()
          high.reverse()
        }
        shell(low, high, c)
      }
      wing(
        3.03,
        3.7,
        [
          [-5, 1, 0],
          [5.9, 1, 0],
          [-4.3, 17.7, 1.69],
          [-6.4, 17.7, 1.69],
        ],
        roof,
      )
      wing(
        5.1,
        5.5,
        [
          [-18.4, 0.6, 0],
          [-12.5, 0.6, 0],
          [-17.3, 6.8, 0.65],
          [-19.2, 6.8, 0.65],
        ],
        steel,
      )
      beam(nose(-5.32, 5, s * 17.5), nose(-6.7, 7.3, s * 18.5), 1.56, 0.36, body)
      lamp(...nose(-6.7, 7.3, s * 18.5), s === 1 ? 0x23eacf : 0xff534a)
      const engine = (a, r) => ring(a, 2.43, 5.9 * s, r, 9)
      const exhaust = engine(-0.8, 0.87),
        motor = engine(0.45, 1.29),
        inlet = engine(3.28, 1.34)
      wall(exhaust, motor, steel)
      wall(motor, inlet, body)
      wall(inlet, engine(3.58, 1.18), trim)
      cap(engine(3.58, 1.18), ink)
      cap(engine(3.62, 0.45), steel)
      cap(exhaust.reverse(), ink)
      // Wrap the windshield across the nose. Each row of windows is
      // aligned with a section of the fuselage rather than a floating box.
      const windshield = [p(15, 4.62, s * 2), p(15.5, 5.51, s * 1.53), p(17.38, 5.42, 0), p(18.35, 4.76, 0)]
      cap(s > 0 ? windshield : windshield.reverse(), ink)
      for (let i = -7; i <= 12; i++) {
        const rect = [
          p(i - 0.29, 4.45, s * 2.11),
          p(i - 0.29, 5.02, s * 1.96),
          p(i + 0.29, 5.02, s * 1.96),
          p(i + 0.29, 4.45, s * 2.11),
        ]
        cap(s > 0 ? rect : rect.reverse(), navy)
      }
      beam(nose(-10, 4.03, s * 2), nose(12, 4.03, s * 2.05), 0.2, 0.28, body)
    }
    for (const [a, b] of [
      [-1, -2.7],
      [-1, 2.7],
      [13, 0],
    ]) {
      const xx = x + dir * a,
        zz = z + dir * b
      disk(xx, zz, 0.2, 0.7, 3.3, steel, 6)
      box(xx, zz, 1.32, 1.17, 0.2, 1.07, ink, 0.34)
    }
    lamp(...nose(0, 6.49, 0), 0xfe4436)
  }

  // Hold the planes and telescoping jet bridges in one coordinate frame.
  // Positive side is the eastern apron at A and C.
  function gate(side, z, livery, style) {
    const x = side * 18
    const walk = (ax, az, bx, bz) => {
      const a = (y) => [ax, y, az],
        b = (y) => [bx, y, bz]
      beam(a(5.6), b(5.6), 3.72, 3.52, steel)
      beam(a(5.9), b(5.9), 3.84, 1.46, blue)
      beam(a(7.49), b(7.49), 4.1, 0.37, roof)
    }
    walk(x, z, side * 27, z)
    disk(side * 27, z, 2.61, 0.2, 7.86, concrete, 8)
    walk(side * 27, z, side * 38, z + side * 6)
    box(side * 38, z + side * 6, 5.3, 4.5, 3.48, 4.28, roof, 0.55)
    box(side * 38, z + side * 6, 5.4, 4.63, 4.99, 1.7, blue, 0.55)
    box(side * 38, z + side * 6, 2, 2, 0.1, 3.57, steel)
    const axis = z + side * 9.84
    box(side * (livery ? 60 : 48), axis, livery ? 48 : 24, 0.57, 0.18, 0.08, gold)
    if (livery) for (const offset of [-21, 21]) box(side * 60, axis + offset, 42, 0.42, 0.18, 0.08, trim)
    for (const dx of [41, 45, 49]) box(side * dx, axis, 0.49, 3.5, 0.27, 0.08, gold)
    if (livery) airliner(side * 54, axis, -side, livery)
    // Baggage tug and dollies.
    const line = axis - side * 16
    for (let i = 0; i < 3; i++) {
      const tx = side * (29 + i * 4.6)
      box(tx, line, 4, 2.25, 0.29, 0.73, ink)
      box(tx, line, 3.8, 2.3, 1, i ? 1.56 : 0.96, i ? steel : style)
      if (!i) box(tx, line, 2.14, 2.16, 1.96, 1.28, blue)
    }
    lamp(side * 19.6, 9, z, 0xffdb95)
  }

  const atlantic = [0x12567b, 0xffb435],
    coral = [0xd25642, 0xfdd65b],
    lagoon = [0x008c88, 0x7edce1]
  function concourse(name, x, z, yaw, length, style, positions) {
    apron(x, z, yaw, 113)
    box(0, 0, 35, length, 0, 5.7, concrete, 2.5)
    box(0, 0, 36, length + 0.25, 5.7, 6.9, glass, 3.2)
    box(0, 0, 37, length + 0.7, 6.1, 0.86, trim, 3)
    box(0, 0, 37.8, length + 1.8, 11.83, 0.9, style, 4)
    box(0, 0, 39.8, length + 3.8, 12.73, 1.32, trim, 4)
    box(0, 0, 37, length, 14.05, 0.25, roof, 2)
    // Narrow clerestories and standing seams on a curved central roof.
    const d = length / 2 - 4
    box(0, 0, 17, 2 * d, 14.3, 1.4, 0x76a2a4)
    const crown = (i) => [i * 2, 16.9 - 0.075 * i * i, 0]
    for (let i = -5; i < 5; i++) beam(crown(i), crown(i + 1), 2 * d + 0.8, 0.45, i % 2 ? roof : 0xc5d6d9)
    for (const s of both) {
      for (let i = -d; i <= d; i += 6.8) box(s * 18, i, 0.5, 0.69, 6.96, 4.89, trim)
      for (let i = -d + 5; i < d; i += 27) {
        vents(s * 13.5, i, 14.3)
        box(s * 16.89, i, 1.1, 14, 14.36, 0.28, steel)
      }
      sign(name, 0, 9.41, s * (length / 2 + 0.25), 6, 5, s > 0 ? 0 : Math.PI, trim, style)
    }
    for (const [side, offset, livery] of positions) gate(side, offset, livery, style)
  }
  concourse('A', -46, -140, -0.27, 168, navy, [
    [-1, -58, atlantic],
    [-1, -9, lagoon],
    [-1, 43, null],
    [1, -66, null],
    [1, -17, coral],
    [1, 34, atlantic],
  ])
  concourse('C', -43, 127, 0.245, 169, navy, [
    [-1, -37, null],
    [-1, 13, coral],
    [-1, 63, atlantic],
    [1, -47, lagoon],
    [1, 5, null],
    [1, 55, coral],
  ])
  concourse('B', -136, -6, Math.PI / 2, 145, teal, [
    [-1, -24, null],
    [-1, 23, atlantic],
    [-1, 70, lagoon],
    [1, -39, null],
    [1, 9, coral],
    [1, 58, atlantic],
  ])
  apron(0, 0, 0, 235)
  box(-47, -6, 51, 24, 0, 11.42, stone)
  box(-47, -6, 53, 26, 11.42, 1.05, trim)
  // Link all three concourses through the terminal courtyard.
  function hall(x, z, w, d, h) {
    box(x, z, w, d, 0, h, stone, 3)
    box(x, z, w + 0.65, d + 0.65, 6.55, h - 7.5, glass, 3)
    box(x, z, w + 2.6, d + 2.6, h - 0.95, 1.7, trim, 3.4)
    box(x, z, w - 1, d - 1, h + 0.75, 0.48, roof, 2)
  }
  hall(3, -5, 86, 97, 16.3)
  hall(85, -7, 89, 76, 13.6)
  for (const s of both) {
    for (let i = -1; i <= 1; i++) vents(29 * i, 34 * s - 5, 17.53)
    for (const i of [1, 3]) {
      box(-41, -5 + i * 10 * s, 2.1, 10.2, 7.2, 6.58, navy)
      box(-41, -5 + i * 10 * s, 2.3, 10.45, 13.78, 0.59, teal)
    }
    for (let i = 0; i < 3; i++) vents(60 + 22 * i, 25 * s - 7, 14.83)
    for (let i = 0; i < 5; i++) box(50 + 16 * i, 38.5 * s - 7, 1.4, 1.4, 0, 13, trim)
  }
  const atrium = (x, z, y, w, d, rise) => {
    const arc = (i) => [x, y + rise * (1 - (i * i) / 36), z + (i * d) / 12]
    for (let i = -6; i < 6; i++) {
      beam(arc(i), arc(i + 1), w, 0.62, 0x669894)
      for (let j = -2; j <= 2; j++) {
        const seam = (n) => [x + (j * w) / 4, arc(n)[1] + 0.29, arc(n)[2]]
        beam(seam(i), seam(i + 1), 0.72, 0.49, trim)
      }
    }
    for (let j = -5; j <= 5; j += 2)
      beam(
        [x - w / 2, arc(j)[1] + 0.19, arc(j)[2]],
        [x + w / 2, arc(j)[1] + 0.19, arc(j)[2]],
        0.34,
        0.46,
        steel,
      )
  }
  atrium(0, -5, 17.57, 42, 45, 7)
  atrium(83, -7, 14.89, 56, 23, 4.1)
  // The sweeping landside ticketing hall follows the curb on the east.
  hall(157, -9, 61, 85, 17)
  for (const side of both) {
    apron(174, side * 66 - 10, -side * 0.47)
    hall(0, 0, 58, 81, 16.8)
    for (let i = -3; i <= 3; i++) {
      box(29.9, i * 10.1, 1.32, 1.36, 0, 16.9, trim)
      box(35, i * 10.1, 1.65, 1.58, 0, 12.4, steel)
      box(0, i * 10.1, 55, 0.45, 18.04, 0.16, steel)
    }
    box(35, 0, 15, 82, 11.71, 0.81, trim)
    box(42.2, 0, 0.74, 82, 11.7, 0.85, teal)
    for (const i of [-25, 0, 25]) vents(0, i, 18.03)
  }
  apron(0, 0)
  atrium(156, -9, 18.25, 42, 62, 4.9)
  box(193, -9, 13, 69, 11.68, 0.78, trim)
  for (let i = -3; i <= 3; i++) box(198, i * 10 - 9, 1.31, 1.36, 0, 11.7, steel)
  // Airline blue rooftop identification board, legible from the apron.
  box(-30, -7, 2.2, 42, 17.54, 10, navy)
  sign('JAX', -31.28, 22.6, -7, 32, 8.6, -Math.PI / 2, trim)
  sign('JAX', 188, 14.85, -9, 20, 5.24, Math.PI / 2, trim, navy)
  for (const i of [-1, 0, 1]) lamp(-31.4, 27.74, -7 + i * 18, 0xffd966)
  kit.finish?.('Jacksonville International Airport')
  cecilCenter()

  function cecilCenter() {
    // The academic building at 18550 FSCJ Cecil Drive. Aviation training
    // is provided separately at the annex near the airfield to the south.
    // https://www.fscj.edu/docs/default-source/campuses/campus-maps/cecil-center-map.pdf
    place(-22176, 8293, 84, -0.026)
    const brick = 0xae654e,
      terracotta = 0x94513c,
      lawn = 0x729f51,
      paving = 0xe9dabe
    // The academic wing wraps the small courtyard beside the auditorium.
    function wing(x, z, w, d, h) {
      box(x, z, w, d, 0, h, brick, 0.9)
      box(x, z, w + 0.34, d + 0.34, 0.48, 0.72, stone, 1)
      const floors = h > 10 ? 2 : 1
      for (let i = 0; i < floors; i++) {
        const y = 1.38 + i * 4.62
        box(x, z, w + 0.55, d + 0.55, y, 2.8, glass, 1.1)
        box(x, z, w + 1, d + 1, y + 2.8, 0.44, trim, 1.1)
        for (const s of both) {
          for (let j = -Math.floor((w - 2) / 8); j <= Math.floor((w - 2) / 8); j++) {
            box(x + j * 4, z + (s * d) / 2, 0.55, 1.06, y, 2.81, brick)
            if ((i + j) % 3 === 0) box(x + j * 4 + 1.6, z + s * (d / 2 + 0.32), 2.34, 0.09, y, 2.81, 0x76a2a4)
          }
          for (let j = -Math.floor((d - 2) / 8); j <= Math.floor((d - 2) / 8); j++)
            box(x + (s * w) / 2, z + j * 4, 1.06, 0.55, y, 2.81, brick)
        }
      }
      box(x, z, w + 1.5, d + 1.5, h - 0.58, 0.64, trim, 1.3)
      box(x, z, w - 0.6, d - 0.6, h + 0.06, 0.21, steel)
      vents(x, z, h + 0.28)
    }
    wing(-22, 7, 24, 59, 10.85)
    wing(-19.6, 40, 18.5, 15.1, 7.42)
    wing(9, -16.6, 42, 25, 10.63)
    wing(35, -14, 10.8, 16.6, 7.1)
    wing(26, 9, 18, 24, 11.72)
    for (const x of [-31, -13]) box(x, 36, 2.4, 1.36, 0, 11.23, stone)
    for (let i = -2; i <= 2; i++) box(35.3, 9 + i * 4.55, 1.18, 2.85, 0.42, 11.2, brick)
    box(26.2, 9, 17.4, 23.6, 12.04, 0.49, terracotta)
    // A tall glass entrance and a fan-shaped canopy over the drop-off.
    terrace(-19, -18, 23, 23, 7, 0, 0.3, 13.15, glass)
    terrace(-19, -18, 24, 24, 7, 0, 12.84, 1.06, trim)
    terrace(-19, -18, 22, 22, 7, 0, 13.9, 0.73, terracotta)
    terrace(-19, -18, 19, 19, 7, 0, 14.63, 0.36, brick)
    for (let i = -4; i <= 4; i++) {
      const a = i * 0.26,
        xx = Math.sin(a),
        zz = -Math.cos(a)
      const pivot = (r, h) => [-19 + r * xx, h, -18 + r * zz]
      beam(pivot(11.75, 0.45), pivot(11.75, 12.91), 0.61, 0.61, stone)
      if (i % 2 === 0) beam(pivot(16, 0.45), pivot(16, 5.49), 0.64, 0.64, trim)
      const segment = (r, h) => point(...pivot(r, h))
      if (i === 0) continue
      const b = a - Math.sign(i) * 0.26
      const edge = (r, h) => point(-19 + r * Math.sin(b), h, -18 - r * Math.cos(b))
      const outline = (h) => [edge(11, h), edge(18, h), segment(18, h), segment(11, h)]
      const ring = (h) => (i < 0 ? outline(h).reverse() : outline(h))
      wall(ring(5.28), ring(5.94), stone)
      cap(ring(5.94), trim)
      lamp(...pivot(15, 5.12), 0xffd5a2)
    }
    for (const x of [-28, -10]) box(x, -28.15, 2.8, 4.2, 0.45, 14.76, brick, 0.42)
    box(-19, -30.51, 15.3, 0.45, 7.37, 4.95, navy, 0.15)
    sign('FSCJ', -19, 9.78, -30.88, 12.37, 3.82, Math.PI, trim)
    box(-19, -30.79, 14.35, 0.27, 7.24, 0.42, gold)
    // Campus walk and a landscaped entrance island.
    box(0, -38.4, 88, 16.6, 0, 0.43, paving, 3)
    box(-16, -24.4, 53, 15.8, 0, 0.41, paving, 3)
    terrace(-21, -52.3, 92, 11.5, 4, 0, 0.1, 0.26, 0x798692)
    // The narrow service drive is omitted from the street map's road layer.
    const drive = [
      [-62, -52],
      [-62, -69],
      [-50, -84],
      [-15, -84],
      [5, -77],
      [20, -61],
      [20, -52],
    ]
    for (let i = 1; i < drive.length; i++) {
      const a = drive[i - 1],
        b = drive[i]
      beam([a[0], 0.2, a[1]], [b[0], 0.2, b[1]], 8, 0.26, 0x798692)
      disk(b[0], b[1], 4, 0.06, 0.34, 0x798692, 14)
    }
    beam([-49, 0.18, -84], [-45, 0.18, -140], 9, 0.25, 0x798692)
    box(-53, -13, 19, 87, 0.03, 0.24, 0x798692, 3)
    for (let i = -9; i <= 9; i++) box(-53, -11 + i * 3.9, 16, 0.12, 0.28, 0.06, trim)
    for (let i = -8; i <= 8; i += 2) {
      const x = i % 4 ? -48.5 : -57.5,
        z = -9.1 + i * 3.9
      box(x, z, 5, 2.4, 0.28, 0.98, i % 3 ? steel : navy, 0.34)
      box(x, z, 2.9, 2.11, 1.26, 0.75, blue, 0.24)
      box(x, z, 2.36, 1.91, 2.01, 0.12, i % 3 ? steel : navy, 0.21)
    }
    for (const x of [-46, -33, -20, -7]) palm(x, -65, 0.15, 7.4)
    terrace(-21, -53.1, 39, 3.8, 1.4, 0, 0.38, 0.35, lawn)
    for (let i = -4; i <= 4; i++) box(-14 + i * 1.29, -42, 0.68, 9.55, 0.44, 0.05, trim)
    for (const x of [-39, -31, -6, 26, 38]) {
      disk(x, -40, 2.87, 0.38, 0.87, stone, 12)
      disk(x, -40, 2.53, 0.87, 1.04, lawn, 12)
      palm(x, -40, 1.04, x === -31 ? 9.45 : 7.98)
    }
    for (let i = 0; i < 9; i++) {
      box(9 + i * 2.6, -32, 1.95, 1.72, 0.42, 1.03, 0x54824a, 0.46)
      if (i % 2 === 0) lamp(9 + i * 2.6, 1.67, -32, 0xffe28a)
    }
    box(12, -40.1, 17, 1.88, 0.42, 2.26, brick)
    box(12, -40.1, 17.5, 2.2, 2.68, 0.43, stone)
    sign('CECIL CENTER', 12, 1.61, -41.13, 15.6, 1.81, Math.PI, trim, navy)
    for (const x of [-33, 24, 36]) {
      disk(x, -45, 0.16, 0.43, 4.38, navy, 6)
      disk(x, -45, 0.52, 4.38, 4.99, glow, 8)
      disk(x, -45, 0.66, 4.99, 5.16, navy, 8)
      lamp(x, 4.79, -45, 0xffce7f)
    }
  }
}
