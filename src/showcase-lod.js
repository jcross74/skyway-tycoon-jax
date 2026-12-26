import { BufferGeometry, Color, Float32BufferAttribute, MathUtils, Uint8BufferAttribute } from 'three'

// One indexed shell and four fixed wheels for traffic beyond the close shots.
// Use the same dimensions, roof stations and axle offsets as the Blender mesh.
export function distantCar(dims, compact = false) {
  const { name, length, width, height, axle, radius, track, front, belt, cabin, base } = dims
  const pickup = ['PickupPaint', 'VoltPaint', 'TrailPaint'].includes(name)
  const utility = ['UtilityPaint', 'SummitPaint', 'CrossPaint'].includes(name),
    sport = name === 'SportPaint' || name === 'GTPaint'
  const tall = pickup || utility
  const darkRoof = name === 'UtilityPaint' || name === 'CrossPaint'
  const sunroof = utility || name === 'SedanPaint' || name === 'GTPaint'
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
  // Split the screen normals from the side panes at the A and C posts.
  const screenTint = compact ? 0x254154 : glass,
    chrome = 0xd5e0e7
  const led = 0xfff9ee,
    red = 0xfa1721
  const pane = []
  const vertices = new Map()
  function index(p, tint) {
    const key = [tint, ...p].join(',')
    if (vertices.has(key)) return vertices.get(key)
    const i = mask.length
    vertices.set(key, i)
    positions.push(...p)
    rgb.setHex(tint || 0xffffff).toArray(colors, 3 * i)
    mask.push(tint ? 0 : 1)
    if (compact) {
      const level = MathUtils.clamp((p[1] - belt) / (height - belt - 0.08), 0, 1)
      pane.push(tint === glass || tint === screenTint ? 1 + Math.round(254 * level) : 0)
    }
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
  // Four arch segments above each wheel free up the triangles used by
  // the grille, lamp housings and mirrors. Tyres retain all twelve sides.
  const arcSteps = compact ? 4 : 6
  // Longitudinal cuts meet the returns of both wheel wells. All surfaces
  // use the same cuts, so no seams open up at the belt or windscreen.
  const cuts = new Set([tail, tail + 0.145, back, rearPost, frontPost, windshield, front - 0.16, front])
  const pillar = MathUtils.lerp(rearPost, frontPost, 0.5)
  cuts.add(pillar - 0.058).add(pillar + 0.058)
  for (const end of [-1, 1]) {
    for (let i = 0; i <= arcSteps; i++) cuts.add(end * axle + arch * Math.cos((i * Math.PI) / arcSteps))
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
      // Wrap the lenses across the bevel so the lamps are also visible
      // from above, where the vertical front and rear faces foreshorten.
      const corner = compact && i === 1 ? red : compact && i === stations.length - 1 ? 0xffad46 : paint
      const paints = [
        rubber,
        rubber,
        paint,
        corner,
        compact && sidePane ? (pickup || sport ? rubber : rim) : paint,
        !sidePane ? paint : Math.abs(x - pillar) < 0.055 ? rubber : glass,
        rubber,
        bed ? rubber : screen ? screenTint : paint,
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
          quad(a[7], b[7], v, u, darkRoof ? rubber : paint, flip)
          quad(u, v, b[8], a[8], screenTint, flip)
        } else quad(a[k], b[k], b[k + 1], a[k + 1], tint, flip)
      })
    }
    if (compact) {
      // Outside mirrors sit just behind the base of each windscreen.
      const x = windshield - 0.244,
        y = belt + 0.09,
        w = width / 2
      const p = (dx, dy, dz) => [x + dx, y + dy, sign * (w + dz)]
      const a = p(-0.08, -0.1, -0.14),
        b = p(-0.08, -0.056, 0.186)
      const c = p(-0.08, 0.064, 0.163),
        d = p(-0.08, 0.048, -0.07)
      const e = p(0.092, -0.019, 0.122),
        f = p(0.077, -0.068, -0.124)
      quad(a, b, c, d, rim, flip)
      quad(d, c, e, f, paint, flip)
      tri(b, e, c, rubber, flip)
      quad(a, f, e, b, rubber, flip)
      for (const handle of sport ? [pillar + 0.2] : [back + (pickup ? 0.24 : 0.84), pillar + 0.2]) {
        const h = belt - 0.113,
          z = sign * (w + 0.007)
        quad(
          [handle, h, z],
          [handle + 0.19, h, z],
          [handle + 0.19, h + 0.04, z],
          [handle, h + 0.04, z],
          rim,
          flip,
        )
      }
      if (utility) {
        const a = [-1.52, height + 0.037, sign * 0.55],
          b = [0.3, height + 0.037, sign * 0.55]
        quad([-1.66, height - 0.08, a[2]], [0.42, height - 0.08, b[2]], b, a, rubber, flip)
        quad(a, b, [0.3, a[1], sign * 0.49], [-1.52, a[1], sign * 0.49], chrome, flip)
      }
    }
    for (const end of [-1, 1]) {
      const edge = end < 0 ? slices[0] : slices.at(-1)
      const x = edge[0][0]
      const center = [x, edge[3][1] * 0.65, 0]
      const boundary = [[x, base, 0], ...edge]
      for (let k = 1; k < boundary.length; k++) tri(center, boundary[k - 1], boundary[k], paint, sign === end)
      const face = (left, right, bottom, top, tint, depth = 0.012, slope = 0, taper = 0) => {
        const at = (u, y) => [x + depth * end, y, sign * u]
        quad(
          at(left, bottom),
          at(right, bottom + slope),
          at(right - taper, top + slope),
          at(left, top),
          tint,
          sign === end,
        )
      }
      // Keep the East Bay light signatures readable when the detailed
      // lenses, grill inserts and badges collapse to one opaque draw.
      const corner = width / 2 - (pickup ? 0.085 : 0.155)
      if (end > 0) {
        face(0, corner * 0.78, base + 0.04, base + 0.17, rubber, 0.012, 0, 0.1)
        if (name === 'VoltPaint') {
          face(0, corner, 0.98, 1.035, led)
          face(0.51, 0.66, 0.68, 1.11, led, 0.016)
          face(0.54, 0.63, 0.725, 1.065, rubber, 0.021)
        } else if (name === 'SummitPaint') {
          face(0, 0.56, 0.68, 1.06, chrome)
          for (let i = 0; i < 4; i++)
            face(Math.max(0, i * 0.155 - 0.055), i * 0.155 + 0.055, 0.705, 1.035, rubber, 0.017)
          face(0.58, corner, 0.81, 1.02, led)
        } else if (name === 'PickupPaint') {
          face(0, 0.66, 0.5, 1.1, chrome)
          face(0, 0.62, 0.54, 1.06, rubber, 0.017)
          face(0.66, corner, 0.56, 1.08, led)
          face(0.66, corner - 0.048, 0.63, 1.02, 0x517089, 0.017)
          face(0, corner, 0.793, 0.877, chrome, 0.022)
        } else if (name === 'TrailPaint') {
          face(0, 0.68, 0.49, 1.04, rubber, 0.012, 0, 0.17)
          face(0.57, corner, 0.9, 1.03, led, 0.017, 0.05)
          face(0.67, corner, 0.59, 0.84, rubber)
        } else {
          const y = utility ? 0.825 : 0.59
          const inner = sport ? 0.53 : utility ? 0.445 : 0.39
          if (name === 'GTPaint' || name === 'CrossPaint') {
            face(0, 0.61, base + 0.12, y - 0.12, rubber, 0.012, 0, 0.076)
          } else {
            face(0, inner + 0.065, base + 0.17, y + 0.107, rubber, 0.012, 0, -0.025)
          }
          face(inner, corner, y, y + 0.128, 0x31485c, 0.016, 0.045)
          face(inner, corner, y + 0.046, y + 0.107, led, 0.021, 0.045)
          if (utility) face(corner - 0.065, corner, y - 0.25, y + 0.1, led, 0.024)
          if (name === 'SedanPaint') face(0, inner, y + 0.065, y + 0.106, led)
        }
      } else {
        face(0, corner, base + 0.03, base + 0.13, pickup ? chrome : rubber)
        const plate = pickup ? 0.469 : utility ? 0.589 : 0.387
        face(0, 0.208, plate - 0.104, plate + 0.104, rubber, 0.017)
        face(0, 0.171, plate - 0.079, plate + 0.079, 0xb9c5c3, 0.023)
        if (name === 'SportPaint') {
          face(0, corner, 0.561, 0.867, rubber)
          for (const u of [0.426, 0.568, 0.71]) face(u, u + 0.085, 0.6, 0.825, red, 0.02)
        } else if (pickup && name !== 'VoltPaint') {
          face(corner - 0.18, corner, 0.6, belt - 0.046, red)
          face(corner - 0.15, corner - 0.061, 0.817, 0.965, chrome, 0.021)
        } else {
          const wrap = ['GTPaint', 'CrossPaint', 'VoltPaint', 'SummitPaint'].includes(name)
          face(wrap ? 0 : 0.37, corner, belt - 0.18, belt - 0.09, red, 0.014, 0.025)
          if (!wrap) face(0.43, corner - 0.09, belt - 0.156, belt - 0.121, rim, 0.021)
        }
      }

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
        if (!compact) tri(inner[j], inner[i], inside, rubber, flip)
        quad(inner[i], inner[j], outer[j], outer[i], rubber, flip)
        quad(outer[i], outer[j], hub[j], hub[i], rubber, flip)
        tri(hub[i], hub[j], cap, compact ? (i % 2 ? 0x455261 : chrome) : rim, flip)
      }
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new Float32BufferAttribute(colors, 3))
  g.setAttribute('paintMask', new Float32BufferAttribute(mask, 1))
  if (compact) g.setAttribute('pane', new Uint8BufferAttribute(pane, 1, true))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
