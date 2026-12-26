import { BufferGeometry, Color, Float32BufferAttribute } from 'three'

// As on the HD street, +X follows the lane and -Z points off the curb.
const iron = 0x344043, steel = 0x9da7a8, black = 0x1b2426
const tau = 2 * Math.PI

function fixture() {
  const positions = [], colors = [], lit = [], indices = []
  const color = new Color()
  function vertex(x, y, z, tint, light = 0, shade = 1) {
    positions.push(x, y, z)
    color.setHex(tint).multiplyScalar(shade).toArray(colors, lit.length * 3)
    return lit.push(light) - 1
  }
  const quad = (a, b, c, d) => indices.push(a, b, c, a, c, d)
  function face(a, b, c, d, tint, shade = 1) {
    const make = p => vertex(...p, tint, 0, shade)
    quad(make(a), make(b), make(c), make(d))
  }
  // Hard corners for slats, brackets and castings. Omit hidden undersides.
  function box(x, y, z, width, height, depth, tint, tilt = 0) {
    const c = Math.cos(tilt), s = Math.sin(tilt)
    const corner = (u, v, w) => [
      x + u * width / 2,
      y + (c * v * height - s * w * depth) / 2,
      z + (s * v * height + c * w * depth) / 2,
    ]
    const rim = v => [corner(-1, v, 1), corner(1, v, 1), corner(1, v, -1), corner(-1, v, -1)]
    const bottom = rim(-1), top = rim(1)
    face(...top, tint, 1.13)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face(bottom[i], bottom[j], top[j], top[i], tint, i % 2 ? 0.78 : 1)
    }
  }
  const ring = (n, point) => Array.from({ length: n }, (_, i) => point(tau * i / n, i))
  function join(a, b) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      quad(a[i], a[j], b[j], b[i])
    }
  }
  function cap(rim) {
    for (let i = 2; i < rim.length; i++) indices.push(rim[0], rim[i - 1], rim[i])
  }
  // Sweep a tapered tube along the YZ plane, sharing each bend's ring.
  function tube(profile, sides, tint, close = true) {
    let last
    profile.forEach(([y, z, radius, paint = tint], i) => {
      const a = profile[Math.max(0, i - 1)], b = profile[Math.min(i + 1, profile.length - 1)]
      const angle = Math.atan2(a[1] - b[1], b[0] - a[0])
      const next = ring(sides, t => {
        const r = radius * Math.cos(t)
        return vertex(radius * Math.sin(t), y + r * Math.sin(angle), z + r * Math.cos(angle), paint)
      })
      if (last) join(last, next)
      last = next
    })
    if (close) cap(last)
  }
  function finish() {
    const mesh = new BufferGeometry()
    mesh.setAttribute('position', new Float32BufferAttribute(positions, 3))
    mesh.setAttribute('color', new Float32BufferAttribute(colors, 3))
    mesh.setAttribute('lit', new Float32BufferAttribute(lit, 1))
    mesh.setIndex(indices)
    mesh.computeVertexNormals()
    return mesh
  }
  return { vertex, indices, face, box, ring, join, cap, tube, finish }
}

function pole(signal) {
  const { vertex, face, box, ring, join, cap, tube, finish } = fixture()
  box(0, 0.05, 0, 0.68, 0.12, 0.68, 0x9f9483)
  tube([
    [0.09, 0, 0.32, iron], [0.21, 0, 0.31, black], [0.77, 0, 0.235, iron],
    [0.9, 0, 0.16], [7.29, 0, 0.093],
  ], signal ? 5 : 6, signal ? iron : steel)
  if (signal) {
    tube([[6.97, 0, 0.129], [7.23, -6.9, 0.076]], 5, iron)
    tube([[6.42, 0, 0.058], [7.06, -2.4, 0.047]], 3, iron, false)
    box(0, 1.22, -0.19, 0.24, 0.43, 0.17, 0xdc9723)
    face([-0.087, 1.25, -0.28], [-0.087, 1.39, -0.28], [0.087, 1.39, -0.28], [0.087, 1.25, -0.28], 0xffebc9)
    cap(ring(6, t => vertex(0.069 * Math.sin(t), 1.141 + 0.069 * Math.cos(t), -0.287, black)))
    for (const z of [-2.35, -6.25]) {
      box(0, 6.99, z, 0.092, 0.47, 0.1, steel)
      box(0, 6.14, z, 0.24, 1.42, 0.63, black)
      // Amber border, dark inset and three shaded lenses facing -X.
      const panel = (x, w, h, tint) => {
        const p = (u, v) => [x, 6.14 + h * v, z + w * u]
        face(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), tint)
      }
      panel(-0.13, 0.296, 0.691, 0xd69b31)
      panel(-0.15, 0.248, 0.637, 0x252826)
      for (let i = 0; i < 3; i++) {
        const y = 5.74 + 0.4 * i
        const visor = (x, v, u) => [x, y + v, z + u]
        face(visor(-0.42, 0.153, 0.192), visor(-0.14, 0.193, 0.192),
          visor(-0.14, 0.193, -0.192), visor(-0.42, 0.153, -0.192), black)
        const tint = [0x37ffa7, 0x6c4421, 0x732520][i]
        cap(ring(6, t => vertex(-0.17, y + 0.16 * Math.sin(t), z + 0.16 * Math.cos(t), tint, i ? 0 : -1)))
      }
    }
  } else {
    tube([
      [6.88, 0, 0.095], [7.45, -0.46, 0.082], [7.8, -1.19, 0.07],
      [7.94, -1.91, 0.061], [7.98, -2.66, 0.054],
    ], 5, steel, false)
    const oval = (y, w, d, tint, light = 0) =>
      ring(8, t => vertex(w * Math.sin(t), y, -2.98 + d * Math.cos(t), tint, light))
    const lip = oval(7.92, 0.248, 0.55, black)
    const edge = oval(8.016, 0.255, 0.56, iron)
    const lid = oval(8.13, 0.156, 0.396, steel)
    join(lip, edge)
    join(edge, lid)
    cap(lid)
    join(oval(7.924, 0.228, 0.51, black), lip)
    const lens = oval(7.882, 0.20, 0.424, 0xffe6bd, 1)
    join(lens, oval(7.924, 0.228, 0.51, 0xffefce, 1))
    cap(lens.reverse())
  }
  return finish()
}

function hydrant() {
  const { tube, ring, vertex, join, cap, finish } = fixture()
  const amber = 0xdf8818
  tube([
    [0, 0, 0.25, 0x9b4d16], [0.096, 0, 0.25], [0.143, 0, 0.175],
    [0.6, 0, 0.177], [0.638, 0, 0.221, 0x9a4219],
    [0.699, 0, 0.216], [0.823, 0, 0.078, 0xffbc3c],
  ], 7, amber)
  tube([[0.818, 0, 0.065], [0.91, 0, 0.056]], 5, iron)
  for (const angle of [0, Math.PI / 2, -Math.PI / 2]) {
    const s = Math.sin(angle), c = Math.cos(angle)
    const end = (distance, radius, tint) => ring(5, t => {
      const r = radius * Math.sin(t)
      return vertex(distance * s + r * c, 0.43 + radius * Math.cos(t), -distance * c + r * s, tint)
    })
    const neck = end(0.228, 0.115, 0xfca624)
    const plug = end(0.331, 0.098, 0x933618)
    join(end(0.115, 0.132, amber), neck)
    join(neck, plug)
    cap(plug)
  }
  return finish()
}

function bench() {
  const { box, finish } = fixture()
  for (const x of [-0.74, 0.74]) {
    box(x, 0.038, 0, 0.139, 0.076, 0.615, iron)
    box(x, 0.248, 0, 0.095, 0.416, 0.102, iron)
    box(x, 0.68, 0.288, 0.081, 0.62, 0.079, iron, 0.2)
    box(x, 0.574, -0.236, 0.064, 0.247, 0.064, iron)
    box(x, 0.689, 0.028, 0.08, 0.061, 0.592, iron)
  }
  const wood = [0xbe7843, 0x94522d, 0xb06a3b, 0x9e5d36]
  for (let i = 0; i < 4; i++) {
    box(0, 0.469, -0.21 + 0.14 * i, 2.14, 0.058, 0.119, wood[i])
    if (i < 3) box(0, 0.573 + 0.15 * i, 0.209 + 0.031 * i, 2.14, 0.127, 0.054, wood[2 - i], 0.2)
  }
  return finish()
}

function grate() {
  const { vertex, indices, ring, cap, join, finish } = fixture()
  const point = (t, r, y, tint) => vertex(r * Math.sin(t), y, r * Math.cos(t), tint)
  cap(ring(12, t => point(t, 1.037, 0.017, 0x2d241d)))
  join(ring(12, t => point(t, 1.04, 0.043, iron)), ring(12, t => point(t, 0.928, 0.046, 0x737977)))
  for (let i = 0; i < 12; i++) {
    const a = tau * i / 12
    indices.push(point(a, 0.404, 0.034, iron), point(a - 0.054, 0.955, 0.034, 0x777975),
      point(a + 0.054, 0.955, 0.034, 0x777975))
  }
  return finish()
}

function garden() {
  const { vertex, indices, ring, join, cap, finish } = fixture()
  let seed = 7602
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  // The open edge catches light. Under the overlapping crowns, darken
  // the mulch and the first few centimetres of each blade together.
  const center = vertex(0, 0.13, 0, 0x221a12)
  const rim = ring(20, t => vertex(
    (3.16 + random() * 0.31) * Math.sin(t), 0.027, (1.06 + random() * 0.36) * Math.cos(t),
    0x614834, 0, 0.44 + random() * 0.77,
  ))
  rim.forEach((v, i) => indices.push(center, v, rim[(i + 1) % rim.length]))
  for (const [x, z, size] of [[-2.87, -0.41, 0.34], [1.36, 0.89, 0.4]]) {
    const base = ring(4, t => vertex(x + size * Math.sin(t + x), 0.042, z + size * 0.82 * Math.cos(t + x), 0x756050))
    const top = ring(4, t => vertex(x + size * 0.65 * Math.sin(t + x), size * (0.6 + random() * 0.38),
      z + size * 0.46 * Math.cos(t + x), 0xb9a88c))
    join(base, top)
    cap(top)
  }
  // Two staggered rows. Broad outer leaves arch down over the next
  // plant, while a lighter spray of narrow blades rises from its crown.
  const greens = [0x5d913e, 0x437444, 0x7c9c43, 0x537832, 0x367452, 0x9eaf52]
  for (let j = 0; j < 13; j++) {
    const x = (j - 6) * 0.44, z = (j % 2 ? -1 : 1) * (0.31 + random() * 0.29)
    const size = 0.9 + 0.32 * random() - 0.18 * (x / 2.64) ** 2
    const phase = random() * tau
    const root = vertex(x, 0.058, z, 0x1e311b)
    for (let i = 0; i < 12; i++) {
      const blade = i >= 7
      const t = phase + i * 2.4 + random() * 0.29
      const dx = Math.sin(t), dz = Math.cos(t)
      const length = size * ((blade ? 0.24 : 0.68) + random() * 0.35)
      const height = size * ((blade ? 0.74 : 0.4) + random() * 0.34)
      const width = size * ((blade ? 0.061 : 0.096) + random() * (blade ? 0.057 : 0.122))
      const tint = greens[(i + j) % greens.length]
      const point = (u, v, w, gain) => vertex(
        x + dx * u * length + dz * w * width, 0.058 + v * height,
        z + dz * u * length - dx * w * width, tint, 0, gain,
      )
      if (blade) {
        indices.push(point(0, 0, -1, 0.16), point(1, 1, 0, 1.45), point(0, 0, 1, 0.33))
      } else {
        const left = point(0.41, 0.8, -1, 0.58), right = point(0.56, 1, 1, 1.11)
        const tip = point(1, 0.42 + random() * 0.4, Math.sin(t * 3) * 0.59, 1.27)
        // Fold a few leaves lengthwise to break up the crosswise arches.
        if (i % 3 === 0) indices.push(root, left, tip, root, tip, right)
        else indices.push(root, left, right, left, tip, right)
      }
    }
  }
  return finish()
}

export function reducedFixtures() {
  return { lamp: pole(false), signal: pole(true), bench: bench(), hydrant: hydrant(), grate: grate(), garden: garden() }
}
