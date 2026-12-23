import { BufferGeometry, Color, Float32BufferAttribute, MathUtils } from 'three'

// One indexed shell and four fixed wheels for traffic beyond the close shots.
// Use the same dimensions, roof stations and axle offsets as the Blender mesh.
export function distantCar({ name, length, width, height, axle, radius, track, front, belt, cabin, base }) {
  const pickup = name === 'PickupPaint'
  const tall = pickup || name === 'UtilityPaint'
  const sunroof = name === 'UtilityPaint' || name === 'SedanPaint'
  const [back, rearPost, frontPost, windshield] = cabin
  const tail = front - length
  const positions = [],
    colors = [],
    mask = [],
    indices = []
  const rgb = new Color()
  const rubber = 0x171a21,
    glass = 0x344557,
    paint = 0,
    rim = 0x9ca8b3
  const vertices = new Map()
  function index(p, tint) {
    const key = [tint, ...p].join(',')
    if (vertices.has(key)) return vertices.get(key)
    const i = mask.length
    vertices.set(key, i)
    positions.push(...p)
    rgb.setHex(tint || 0xffffff).toArray(colors, 3 * i)
    mask.push(tint ? 0 : 1)
    return i
  }
  const same = (a, b) => a === b || (a[0] === b[0] && a[1] === b[1] && a[2] === b[2])
  function tri(a, b, c, tint, reverse) {
    if (same(a, b) || same(b, c) || same(c, a)) return
    indices.push(index(reverse ? c : a, tint), index(b, tint), index(reverse ? a : c, tint))
  }
  function quad(a, b, c, d, tint, reverse) {
    tri(a, b, c, tint, reverse)
    tri(a, c, d, tint, reverse)
  }
  const arch = radius + (pickup ? 0.084 : tall ? 0.058 : 0.038)
  // Longitudinal cuts meet the returns of both wheel wells. All surfaces
  // use the same cuts, so no seams open up at the belt or windscreen.
  const cuts = new Set([tail, tail + 0.145, back, rearPost, frontPost, windshield, front - 0.16, front])
  const pillar = MathUtils.lerp(rearPost, frontPost, 0.5)
  cuts.add(pillar - 0.058).add(pillar + 0.058)
  for (const end of [-1, 1]) {
    for (let i = 0; i <= 6; i++) cuts.add(end * axle + arch * Math.cos((i * Math.PI) / 6))
    cuts.add(end * axle - arch - 0.015).add(end * axle + arch + 0.015)
  }
  const split = (s, k, t) => s[k].map((n, j) => MathUtils.lerp(n, s[k + 1][j], t))
  const windowEdge = (s) => {
    const at = s[5][0]
    const gap = at < rearPost ? 0.096 : 0.052
    const rise = Math.max(0.001, s[6][1] - s[5][1])
    return split(s, 5, Math.max(0, 1 - gap / rise))
  }
  const stations = [...cuts].sort((a, b) => a - b)
  for (const sign of [-1, 1]) {
    const flip = sign < 0
    quad(
      [tail, base, 0],
      [front, base, 0],
      [front, base, sign * 0.56],
      [tail, base, sign * 0.56],
      rubber,
      flip,
    )
    const section = (x) => {
      const t = Math.max(x / front, x / tail)
      const w = width / 2 - (pickup ? 0.075 : 0.14) * t ** 12
      const dx = Math.abs(Math.abs(x) - axle)
      const low = dx > arch + 0.001 ? base : radius + Math.sqrt(Math.max(0, arch * arch - dx * dx))
      const shoulder = belt + (x < 0 ? 0.05 : -0.04) * t - (pickup ? 0 : 0.085) * Math.max(x / front, 0) ** 6
      const rise = MathUtils.clamp(
        Math.min((x - back) / (rearPost - back), (windshield - x) / (windshield - frontPost)),
        0,
        1,
      )
      const bed = pickup && x < back && x > tail
      const arc = 0.039 * Math.sin(Math.PI * MathUtils.clamp((x - rearPost) / (frontPost - rearPost), 0, 1))
      const top = MathUtils.lerp(shoulder + 0.025, height - 0.113 + arc, rise ** 0.83)
      const edge = (w - 0.105 - rise * 0.139) * sign
      return [
        [x, base, sign * 0.56],
        [x, low, sign * 0.56],
        [x, low, sign * (w - 0.03)],
        [x, Math.max(low + 0.01, shoulder - 0.085), sign * w],
        [x, shoulder, sign * (w - 0.052)],
        [x, shoulder + 0.016, sign * (w - 0.105)],
        [x, top, edge],
        [x, bed ? 0.84 : top, edge],
        [x, bed ? 0.84 : top + 0.043, 0],
      ]
    }
    const slices = stations.map(section)
    for (let i = 1; i < stations.length; i++) {
      const x = (stations[i - 1] + stations[i]) / 2,
        a = slices[i - 1],
        b = slices[i]
      const sidePane = x > back && x < windshield
      const screen = (x > back && x < rearPost) || (x > frontPost && x < windshield)
      const bed = pickup && x < back
      const paints = [
        rubber,
        rubber,
        paint,
        paint,
        paint,
        !sidePane ? paint : Math.abs(x - pillar) < 0.055 ? rubber : glass,
        rubber,
        bed ? rubber : screen ? glass : paint,
      ]
      paints.forEach((tint, k) => {
        if (k === 5 && screen) {
          const u = windowEdge(a),
            v = windowEdge(b)
          quad(a[5], b[5], v, u, tint, flip)
          quad(u, v, b[6], a[6], paint, flip)
        } else if (k === 7 && sunroof && x > rearPost && x < frontPost) {
          const u = split(a, 7, 0.35),
            v = split(b, 7, 0.35)
          quad(a[7], b[7], v, u, paint, flip)
          quad(u, v, b[8], a[8], glass, flip)
        } else quad(a[k], b[k], b[k + 1], a[k + 1], tint, flip)
      })
    }
    for (const end of [-1, 1]) {
      const edge = end < 0 ? slices[0] : slices.at(-1)
      const x = edge[0][0]
      const center = [x, edge[3][1] * 0.65, 0]
      const boundary = [[x, base, 0], ...edge]
      for (let k = 1; k < boundary.length; k++) tri(center, boundary[k - 1], boundary[k], paint, sign === end)
      const face = (left, right, bottom, top, tint) => {
        const at = (u, y) => [x + 0.012 * end, y, sign * u]
        quad(at(left, bottom), at(right, bottom), at(right, top), at(left, top), tint, sign === end)
      }
      if (end > 0) face(0, width * 0.24, base + 0.18, belt - 0.24, rubber)
      face(
        width * 0.24,
        width * 0.39,
        belt - (pickup ? 0.55 : 0.31),
        belt - (pickup ? 0.21 : 0.19),
        end > 0 ? 0xfff9ee : 0xd81018,
      )

      // A dark annulus keeps the tyre readable even at a few pixels across.
      const ring = (r, z) =>
        Array.from({ length: 12 }, (_, i) => [
          end * axle + radius * r * Math.cos((i * Math.PI) / 6),
          radius + radius * r * Math.sin((i * Math.PI) / 6),
          sign * (track + radius * z),
        ])
      const inner = ring(1, -0.29),
        outer = ring(1, 0.334),
        hub = ring(0.65, 0.334)
      const inside = [end * axle, radius, sign * (track - radius * 0.29)]
      const cap = [end * axle, radius, sign * (track + radius * 0.334)]
      for (let i = 0; i < 12; i++) {
        const j = (i + 1) % 12
        tri(inner[j], inner[i], inside, rubber, flip)
        quad(inner[i], inner[j], outer[j], outer[i], rubber, flip)
        quad(outer[i], outer[j], hub[j], hub[i], rubber, flip)
        tri(hub[i], hub[j], cap, rim, flip)
      }
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new Float32BufferAttribute(colors, 3))
  g.setAttribute('paintMask', new Float32BufferAttribute(mask, 1))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
