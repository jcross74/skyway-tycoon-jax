// The park footprints follow the two bulkheads in the game's OSM terrain.
// Phase 1 of Riverfront Plaza and the renovated St. Johns River Park are
// interpreted at the scale of the miniature, with wider paths for visibility.
import {
  BufferAttribute,
  BufferGeometry,
  Points,
  PointsMaterial,
  ShapeUtils,
  SplineCurve,
  Vector2,
} from 'three'

const tau = 2 * Math.PI
const cos = Math.cos,
  sin = Math.sin
const spray = new WeakMap()

// Droplets follow the same ballistic curves as the jets. Their flight time
// depends on jet height, so the low sprays turn over faster than the plume.
export function animateFountain(w) {
  const plume = spray.get(w.scene)
  if (!plume) return
  const { cloud, positions, drops } = plume
  const p = w.screen({ x: 18, z: 553 }, 12)
  const pad = 44 * w.scale
  cloud.visible =
    !w.reduce && w.scale > 0.95 && p.x > -pad && p.x < w.w + pad && p.y > -pad && p.y < w.h + pad
  if (!cloud.visible) return
  cloud.material.size = Math.min(2.4, 0.28 * w.scale + 0.65)
  if (plume.time === w.clock) return
  plume.time = w.clock
  drops.forEach(({ a, r, d, h, rate, offset }, i) => {
    const t = (offset + w.clock * rate) % 1
    const x = r + t * d
    positions.setXYZ(i, 18 + cos(a) * x, 1.68 + 4 * h * t * (1 - t), 553 + sin(a) * x)
  })
  positions.needsUpdate = true
}

export function addRiverParks({
  scene,
  site,
  point,
  wall,
  cap,
  triangle,
  paint,
  block,
  beam,
  disk,
  terrace,
  sign,
}) {
  const cream = 0xfff2d9,
    sand = 0xe8d2af,
    tile = 0xd4b896,
    slate = 0x345367,
    wood = 0xb17142
  const green = 0x83bd52,
    foliage = [0x32865b, 0x629f3e, 0x489254, 0x7eba44, 0x66ad52]
  const circle = (x, z, r, y, n = 24) =>
    Array.from({ length: n }, (_, i) => point(x + r * cos((tau * i) / n), y, z + r * sin((tau * i) / n)))
  function patch(vertices, y, color) {
    const pts = vertices.map(([x, z]) => new Vector2(x, z))
    paint.setHex(color)
    for (const [a, b, c] of ShapeUtils.triangulateShape(pts, [])) {
      triangle(...[a, c, b].map((i) => point(pts[i].x, y, pts[i].y)))
    }
  }
  // Pair inner and outer paving lines for uninterrupted arcs around a lawn.
  function band(x, z, rx, rz, width, y, color, start = 0, end = tau, n = 48) {
    let prev
    paint.setHex(color)
    for (let i = 0; i <= n; i++) {
      const a = start + ((end - start) * i) / n
      const ring = [-0.5, 0.5].map((k) =>
        point(x + cos(a) * (rx + width * k), y, z + sin(a) * (rz + width * k)),
      )
      if (prev) {
        triangle(prev[0], ring[0], ring[1])
        triangle(prev[0], ring[1], prev[1])
      }
      prev = ring
    }
  }
  function path(points, width, y, color) {
    const track = new SplineCurve(points.map(([x, z]) => new Vector2(x, z)))
    const count = points.length === 2 ? 1 : points.length * 7
    let from
    paint.setHex(color)
    for (let i = 0; i <= count; i++) {
      const p = track.getPoint(i / count),
        t = track.getTangent(i / count)
      const to = [0.5, -0.5].map((k) => point(p.x + k * t.y * width, y, p.y - k * t.x * width))
      if (from) {
        triangle(from[0], from[1], to[1])
        triangle(from[0], to[1], to[0])
      }
      from = to
    }
  }
  function bush(x, z, r, y, c) {
    const base = circle(x, z, r, y, 7),
      rim = circle(x, z, r * 0.67, y + r * 0.7, 7)
    wall(base, rim, c)
    cap(rim, c)
  }
  function oak(x, z, h) {
    block(0.79, 0.79, 0, h * 0.75, 0x80563c, { x, z })
    const j = Math.abs(Math.round(x + 3 * z)) % 5
    const low = circle(x, z, h * 0.22, h * 0.47, 7),
      middle = circle(x, z, h * 0.47, h * 0.72, 7),
      top = circle(x, z, h * 0.32, h, 7)
    wall(low, middle, 0x347557)
    wall(middle, top, foliage[j])
    cap(top, j % 2 ? 0x83bd53 : 0x67aa57)
  }
  function palm(x, z, h) {
    block(0.53, 0.53, 0, h, 0x916540, { x, z, scale: 0.65 })
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4,
        u = cos(a),
        v = sin(a),
        r = ((3.4 + (i % 3) * 0.45) * h) / 10
      const tip = point(x + r * u, h + 1.2 - (i % 4) * 1.13, z + r * v)
      const mid = (k) => point(x + r * 0.49 * u - v * k, h + 1.33 - (i % 4) * 0.48, z + r * 0.49 * v + u * k)
      const base = point(x, h - 0.18, z)
      for (const k of [-0.84, 0.84]) {
        paint.setHex(foliage[(i + (k > 0 ? 0 : 1)) % 5])
        triangle(base, mid(k), tip)
        triangle(tip, mid(k), base)
      }
    }
  }
  function seat(x, z, a, y = 0.58) {
    const p = (u, v, h) => [x + cos(a) * u - sin(a) * v, y + h, z + sin(a) * u + cos(a) * v]
    for (const side of [-1.5, 1.5]) beam(p(side, -0.45, -0.1), p(side, 0.45, -0.1), 0.26, 1, slate)
    beam(p(-2, 0, 0.5), p(2, 0, 0.5), 1, 0.18, wood)
    beam(p(-2, -0.46, 0.97), p(2, -0.46, 0.97), 0.15, 0.54, wood)
  }
  function lamp(x, z) {
    block(0.15, 0.15, 0, 5.2, slate, { x, z })
    block(0.61, 0.61, 5.2, 5.87, 0xffebaa, { x, z })
    block(0.88, 0.88, 5.87, 6.06, slate, { x, z })
  }
  // Northbank, facing south. The oval lawn is framed by looping paths.
  // https://www.jacksonville.gov/departments/parks-and-recreation/jaxparks/all-parks/riverfront-plaza
  for (const [x, z, r] of [
    [-95, 6, 59],
    [-49, 20, 53],
    [50, 29, 56],
    [98, 57, 37],
  ]) {
    site(30.325 - z / 110900, -81.66 + x / 96150, r, 0)
  }
  site(30.325, -81.66, 53, 0)
  patch(
    [
      [-130, -22],
      [-105, -22],
      [-78, -65],
      [12, -40],
      [59, -25],
      [84, 24],
      [89, 72],
      [-44, 56],
      [-131, 61],
    ],
    0.24,
    0x8abb66,
  )
  path(
    [
      [-150, -16],
      [-92, -14],
      [-73, -52],
      [-15, -38],
      [20, -32],
      [39, -22],
      [49, 4],
      [45, 30],
      [22, 68],
    ],
    6,
    0.43,
    cream,
  )
  path(
    [
      [-102, -15],
      [-112, 20],
      [-114, 59],
    ],
    8,
    0.51,
    cream,
  )

  path(
    [
      [-61, -10],
      [-30, -29],
      [-6, -36],
    ],
    6,
    0.59,
    cream,
  )
  path(
    [
      [-44, 35],
      [-64, 41],
      [-73, 54],
    ],
    6,
    0.61,
    cream,
  )
  path(
    [
      [10, -19],
      [14, -25],
      [15, -35],
    ],
    6,
    0.62,
    cream,
  )
  path(
    [
      [34, 7],
      [57, 16],
      [80, 9],
      [87, -10],
      [82, -23],
    ],
    6,
    0.63,
    cream,
  )
  path(
    [
      [63, 12],
      [55, 31],
      [64, 50],
      [78, 75],
    ],
    5,
    0.58,
    cream,
  )
  path(
    [
      [-112, 16],
      [-127, 22],
      [-146, 18],
    ],
    5,
    0.6,
    cream,
  )
  for (let i = 0; i < 11; i++) bush(-70 + i * 3, -31 + cos(i * 0.31) * 6, 2.2, 0.26, foliage[i % 5])
  const lawn = Array.from({ length: 50 }, (_, j) => {
    const a = (tau * j) / 50
    return point(-11 + 45 * cos(a), 0.72, 14 + 34 * sin(a))
  })
  cap(lawn, green)
  band(-11, 14, 47.2, 35.5, 5.6, 0.75, cream)
  band(-11, 14, 44.7, 33, 1, 0.79, 0x64aa48)
  for (let i = 0; i < 6; i++) {
    const a = -0.93 + i * 0.35
    seat(-11 + 48 * cos(a), 14 + 36 * sin(a), a + Math.PI / 2, 0.74)
  }
  // Curved seawall, broad granite Riverwalk, timber edge and guardrails.
  const bank = (x) => 60 + (x < -44 ? (-44 - x) * 0.056 : (x + 44) * 0.209)
  for (const [x, u] of [
    [-139, -44],
    [-44, 126],
  ]) {
    const span = (d, h, w, t, c) => beam([x, h, bank(x) - d], [u, h, bank(u) - d], w, t, c)
    span(5.7, 0.44, 13, 0.8, sand)
    span(1.2, 0.88, 2.2, 0.13, tile)
    span(9.2, 0.91, 0.5, 0.17, cream)
    span(0.2, 2.12, 0.17, 0.17, slate)
    span(0.2, 1.55, 0.1, 0.1, slate)
  }
  for (let x = -137; x < 126; x += 5) block(0.24, 0.24, 0.77, 2.2, slate, { x, z: bank(x) - 0.2 })
  for (let x = -130; x < 118; x += 20) {
    lamp(x, bank(x) - 3)
    if (x > -110) seat(x + 5, bank(x + 5) - 8, x < -44 ? -0.06 : 0.21, 0.85)
  }
  for (const [x, z, h] of [
    [-124, -9, 8],
    [-127, 8, 11],
    [-124, 25, 10],
    [-123, 40, 10],
    [-88, -30, 10],
    [-79, -42, 10],
    [-30, -32, 8],
    [-44, -25, 9],
    [3, -29, 10],
    [19, -21, 10],
    [36, -9, 9],
    [44, 40, 11],
    [53, 33, 10],
    [55, 16, 9],
    [60, -3, 10],
    [77, 40, 9],
    [67, 53, 7],
    [-79, 44, 7],
    [-97, 41, 9],
  ])
    oak(x, z, h)
  for (const x of [-103, -86, -67, -49, -30, 12, 33, 57, 78, 97, 118]) palm(x, bank(x) - 13, 10 + Math.sin(x))
  for (let i = 0; i < 16; i++) bush(55 + i * 1.8, 18 + i * 2.6, 2.8, 0.29, foliage[i % 5])
  // The planted play roof rises from the western approach to the cafe.
  terrace(-82, 9, 49, 49, 15, 0.07, 0.25, 1.1, cream)
  terrace(-82, 9, 44, 42, 13, 0.07, 1.35, 5.7, 0x397284)
  for (let j = -2; j <= 2; j++) {
    block(0.96, 0.96, 1.33, 7.3, cream, { x: -82 + j * 7, z: 29.1 + j * 0.48 })
    block(0.96, 0.96, 1.33, 7.3, cream, { x: -61.1 - j * 0.48, z: 9 + j * 7 })
  }
  terrace(-82, 9, 49, 48, 15, 0.07, 7, 1.05, cream)
  terrace(-82, 9, 47, 46, 14, 0.07, 8, 0.32, 0x92bf59)
  terrace(-82, 8, 41, 36, 13, 0.07, 8.28, 0.13, 0xf1ba76)
  sign('RIVERFRONT PLAZA', -82, 5.52, 30.48, 19, 1.65, -0.07, 0xfffce9, 0x2a5459)
  beam([-92, 0.5, -27], [-92, 8.1, 0], 9, 0.72, cream)
  for (const x of [-96, -88]) beam([x, 1.69, -27], [x, 9.34, 0], 0.21, 0.21, slate)
  // Tiered climbing towers, ropewalk, stainless slides and water garden.
  for (const [x, z, h, c] of [
    [-91, 1, 15, 0x47815a],
    [-77, 4, 17, 0x228589],
    [-87, 17, 13, 0xb7cf48],
  ]) {
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8
      block(0.32, 0.32, 8.4, h + 1.6, wood, { x: x + cos(a) * 2.8, z: z + sin(a) * 2.8 })
    }
    disk(x, z, 3.15, h - 0.35, h, 0xe1994d, 8)
    wall(circle(x, z, 3.65, h + 1.65, 8), circle(x, z, 0.3, h + 4.6, 8), c)
    for (const k of [-1, 1])
      beam([x + 1, h - 0.18, z + k * 0.67], [x + 7, 8.55, z + 3 + k * 0.67], 0.42, 0.42, 0xaac6cd)
    beam([x + 1, h - 0.38, z], [x + 7, 8.44, z + 3], 1.4, 0.25, 0xe6f0ed)
  }
  beam([-91, 15, 1], [-77, 17, 4], 1.5, 0.5, wood)
  for (const k of [-1, 1]) beam([-91, 16.1, 1 + k * 0.75], [-77, 18.1, 4 + k * 0.75], 0.14, 0.14, slate)
  disk(-71, 17, 6, 8.4, 8.54, 0x57cbd6)
  for (let i = 0; i < 7; i++) {
    const x = -71 + cos(i * 0.9) * 3,
      z = 17 + sin(i * 0.9) * 3
    block(0.26, 0.26, 8.54, 9.6 + (i % 3), 0xdaffff, { x, z })
  }
  for (let i = 0; i < 7; i++) bush(-94 + i * 4, 29, 1.7, 8.21, foliage[i % 5])

  // Southbank. The ship playground and gardens flank the 200-foot fountain.
  // https://landscapearchitect.com/landscape-articles/st-johns-river-park-at-friendship-fountainst-johns-river-park-at-friendship-fountain-35026
  site(30.325 - 612 / 110900, -81.66 - 9 / 96150, 16, 0)
  site(30.325 - 547 / 110900, -81.66 + 92 / 96150, 26, 0)
  site(30.325 - 555 / 110900, -81.66 - 43 / 96150, 40, 0)
  site(30.325 - 568 / 110900, -81.66 + 64 / 96150, 30, 0)
  site(30.325 - 553 / 110900, -81.66 + 18 / 96150, 60, 0)
  patch(
    [
      [-91, -36],
      [74, -49],
      [72, 47],
      [30, 57],
      [-46, 65],
      [-89, 44],
    ],
    0.28,
    0x8bbe5c,
  )
  path(
    [
      [-94, -33],
      [81, -47],
    ],
    9,
    0.52,
    sand,
  )
  beam([-94, 1.9, -37], [81, 1.9, -51], 0.18, 0.16, slate)
  for (let x = -93; x < 82; x += 5) block(0.17, 0.17, 0.5, 2, slate, { x, z: -44.52 - 0.08 * x })
  path(
    [
      [-92, -35],
      [-86, -14],
      [-60, -24],
      [-34, -15],
    ],
    5,
    0.49,
    cream,
  )
  path(
    [
      [-86, -17],
      [-85, 7],
      [-78, 27],
      [-56, 12],
      [-32, 10],
    ],
    6,
    0.5,
    cream,
  )
  path(
    [
      [72, 42],
      [39, 60],
      [18, 55],
      [7, 37],
    ],
    8,
    0.45,
    sand,
  )
  path(
    [
      [47, -41],
      [57, -18],
      [59, 21],
      [49, 35],
      [26, 59],
    ],
    5,
    0.45,
    cream,
  )
  path(
    [
      [-53, 17],
      [-48, 32],
      [-29, 39],
      [-8, 36],
    ],
    5,
    0.54,
    cream,
  )
  path(
    [
      [-29, 39],
      [-24, 49],
      [-13, 59],
      [24, 57],
    ],
    5,
    0.55,
    cream,
  )
  path(
    [
      [-70, -17],
      [-66, -26],
      [-68, -36],
    ],
    5,
    0.56,
    cream,
  )
  path(
    [
      [36, -14],
      [49, -19],
      [70, -28],
      [79, -41],
    ],
    5,
    0.57,
    cream,
  )
  band(-57, 1, 20, 23, 4, 0.65, cream)
  disk(0, 0, 40, 0.18, 0.72, sand, 72)
  band(0, 0, 38, 38, 2, 0.76, cream)
  band(0, 0, 33, 33, 0.72, 0.77, tile)
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24,
      u = cos(a),
      v = sin(a)
    beam([31 * u, 0.8, 31 * v], [39 * u, 0.8, 39 * v], 0.42, 0.1, 0xc6aa8e)
    if (i % 3 === 1) lamp(39 * u, 39 * v)
    if (i % 3 === 0) seat(37 * u, 37 * v, a + Math.PI / 2, 0.72)
  }
  for (const [x, z, h] of [
    [-83, -4, 11],
    [-79, 14, 12],
    [-68, 31, 10],
    [-50, 34, 13],
    [-40, 46, 9],
    [-36, 33, 10],
    [35, 34, 10],
    [45, 27, 12],
    [53, -29, 11],
    [66, -31, 10],
    [67, -14, 9],
    [-68, -8, 7],
    [-49, -9, 8],
  ])
    oak(x, z, h)
  for (const x of [-79, -62, -44, -27, 24, 35, 70]) palm(x, -32 - 0.08 * x, 9 + cos(x))
  for (let i = 0; i < 17; i++) {
    const a = (tau * i) / 17
    bush(-57 + 16 * cos(a), 1 + 18 * sin(a), 2.4, 0.25, foliage[i % 5])
  }
  // Slatted shade pergola in the west garden and round pump house.
  for (const x of [-66, -57, -48]) for (const z of [-4, 5]) block(0.6, 0.6, 0, 5.4, cream, { x, z })
  for (const z of [-4, 5]) beam([-67, 5.35, z], [-47, 5.35, z], 0.5, 0.6, wood)
  for (let x = -67; x <= -47; x += 1.25) block(0.5, 12, 5.65, 6.1, 0xd38e54, { x, z: 0.5 })
  seat(-57, 5, Math.PI)
  disk(-27, 59, 11, 0.2, 5.4, tile)
  disk(-27, 59, 12, 5.4, 6.3, cream)
  disk(-27, 59, 9.5, 6.3, 6.51, 0xc8b99e)
  // La Trinité play ship. Two tapered decks, masts, yardarms and canvas.
  disk(55, 3, 15, 0.37, 0.64, 0xefcd86, 32)
  disk(55, 3, 13, 0.64, 0.79, 0x4dbdd3, 32)
  band(55, 3, 14, 14, 0.6, 0.86, cream)
  const hull = (r, y) =>
    [
      [-4, -6],
      [-2, -9],
      [1, -9],
      [4, -6],
      [4, 5],
      [0, 11],
      [-4, 5],
    ].map(([x, z]) => point(55 + r * x, y, 3 + r * z))
  wall(hull(0.73, 0.76), hull(1, 3.9), wood)
  wall(hull(1, 3.9), hull(1, 4.3), cream)
  cap(hull(1, 4.3), 0xd28e4d)
  for (const z of [-1, 6]) {
    const h = z < 0 ? 16 : 12
    block(0.44, 0.44, 4.2, h, wood, { x: 55, z })
    beam([50, h - 2, z], [60, h - 2, z], 0.36, 0.36, wood)
    wall([point(51, h - 6, z), point(59, h - 6, z)], [point(51, h - 2, z), point(59, h - 2, z)], cream)
    beam([55, h - 0.5, z], [58, h - 0.5, z], 0.15, 1, 0xea6436)
  }
  beam([52, 4.2, -1], [44, 1, 3], 2, 0.35, 0xe9ecde)
  for (const x of [45, 66]) palm(x, 17, 10)
  // Basin, underwater mosaic rings, stepped nozzle platforms and foam.
  disk(0, 0, 31, 0.7, 1.58, cream, 72)
  disk(0, 0, 30, 1.58, 1.61, 0x30a9be, 72)
  band(0, 0, 27.6, 27.6, 3.4, 1.64, 0x6dd4d6)
  band(0, 0, 17, 17, 2.7, 1.65, 0x69dbe0)
  band(0, 0, 10, 10, 1, 1.65, 0x4bcad8)
  disk(0, 0, 7, 1.62, 2.26, 0x277688, 36)
  disk(0, 0, 4, 2.26, 2.85, slate, 24)
  const drops = []
  function jet(a, r, d, h, radius, color) {
    const u = cos(a),
      v = sin(a)
    let prev
    for (let i = 0; i <= 12; i++) {
      const t = i / 12,
        s = r + t * d,
        slope = 4 * h * (1 - 2 * t),
        norm = Math.hypot(d, slope)
      const current = Array.from({ length: 5 }, (_, j) => {
        const q = cos((tau * j) / 5) * radius,
          b = (sin((tau * j) / 5) * radius) / norm
        return point(
          u * (s - slope * b) - v * q,
          1.68 + 4 * h * t * (1 - t) + d * b,
          v * (s - slope * b) + u * q,
        )
      })
      if (prev) wall(prev, current, color)
      prev = current
    }
    cap(circle((r + d) * u, (r + d) * v, 1.36, 1.72, 9), 0xbaf9f7)
    for (let i = 0; i < 17; i++)
      drops.push({
        a: a + 0.039 * sin(i * 17),
        r,
        d: d + cos(i * 23) * 1.2,
        h: h + 1.4 * sin(i * 19),
        offset: (i * 0.618 + a) % 1,
        rate: Math.sqrt(9.81 / (8 * h)),
      })
  }
  for (let i = 0; i < 24; i++) jet((tau * i) / 24, 26, -9, 7, 0.24, 0xb3fafa)
  for (let i = 0; i < 14; i++) jet((tau * i) / 14, 6, 9, 14, 0.36, 0xceffff)
  for (let i = 0; i < 8; i++) jet((tau * i) / 8, 1.2, 4, 28 + cos(i * 9) * 2, 0.53, 0xe6ffff)
  if (scene) {
    const positions = new BufferAttribute(new Float32Array(3 * drops.length), 3)
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', positions)
    const cloud = new Points(
      geometry,
      new PointsMaterial({
        color: 0xf6ffff,
        transparent: true,
        opacity: 0.76,
        depthWrite: false,
        sizeAttenuation: false,
      }),
    )
    cloud.visible = false
    cloud.frustumCulled = false
    scene.add(cloud)
    spray.set(scene, { cloud, positions, drops })
  }
}
