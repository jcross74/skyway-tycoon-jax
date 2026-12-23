import * as T from 'three'
import { acostaNorth, acostaSouth } from './acosta.js'
import { deckHeight, deckOffset, rampSplit, rampTaper } from './showcase-bridge.js'
import { supportSite } from './support-site.js'
import { footprintIndex } from './footprints.js'

// Downtown exit. Frame the taper in the bridge's coordinates, then follow the
// surveyed northbound ramp into the tangent of the existing surface road.
export function ramp(scene, geo) {
  const [x0, z0] = acostaNorth
  const axis = new T.Vector3(acostaSouth[0] - x0, 0, acostaSouth[1] - z0).normalize()
  const right = new T.Vector3(axis.z, 0, -axis.x)
  const at = (s, x) =>
    new T.Vector3(x0, deckHeight(s), z0).addScaledVector(axis, s).addScaledVector(right, deckOffset(s, x))
  const positions = [],
    colors = []
  const tint = new T.Color()
  const panel = (a, b, c, d, color, endColor = color) => {
    for (const p of [a, b, c, a, c, d]) {
      tint.setHex(p === c || p === d ? endColor : color)
      positions.push(p.x, p.y, p.z)
      colors.push(tint.r, tint.g, tint.b)
    }
  }
  const cross =
    (p, n) =>
    (u, y = 0) =>
      p
        .clone()
        .addScaledVector(n, u)
        .setY(p.y + y)
  const band = (a, b, x, y, u, v, color) => panel(a(x, y), b(x, y), b(u, v), a(u, v), color)
  const white = 0xeeeae0,
    steel = 0x8b9699,
    slab = 0xb2aca0
  const outer = (a, b) => {
    band(a, b, 0, 0, 0, -0.8, slab)
    band(a, b, -2.92, 0, -2.92, 0.17, slab)
    band(a, b, -2.92, 0.17, 0, 0.17, 0xb9b7af)
    band(a, b, 0, 0.17, 0, 0, slab)
    band(a, b, -3.55, 0, -3.35, 0.93, 0x938e82)
    band(a, b, -3.35, 0.93, -3.07, 0.93, 0xd4d0c8)
    band(a, b, -3.07, 0.93, -2.9, 0.13, slab)
    for (const h of [0.44, 1.01, 1.47]) band(a, b, -0.2, h - 0.04, -0.2, h + 0.04, steel)
    band(a, b, -0.26, 0.17, -0.14, 1.47, steel)
    band(a, b, -4.98, 0.039, -4.84, 0.039, white)
  }

  // Continue the pavement beyond the existing concrete box. The outside
  // sidewalk and handrail follow the exit instead of crossing traffic.
  const flare = (i) => {
    const t = i / 26,
      s = T.MathUtils.lerp(rampTaper, rampSplit, t)
    const extra = 14 * t * t * (3 - 2 * t)
    const inner = cross(at(s, 23.06), right)
    const edge = cross(at(s, 23.06 + extra), right)
    return { inner, edge }
  }
  for (let i = 0; i < 26; i++) {
    const a = flare(i),
      b = flare(i + 1)
    panel(a.inner(0), a.edge(0), b.edge(0), b.inner(0), 0x706f69)
    panel(a.inner(0, -0.8), a.edge(0, -0.8), b.edge(0, -0.8), b.inner(0, -0.8), 0x857e72)
    outer(a.edge, b.edge)
    if (i > 3 && (i % 2 === 0 || i >= 19)) band(a.inner, b.inner, -4.98, 0.04, -4.84, 0.04, white)
    if (i >= 13) {
      band(a.inner, b.inner, 1.05, 0.04, 1.2, 0.04, white)
      if (i % 2)
        panel(
          a.inner(-4.8, 0.044),
          b.inner(1.05, 0.044),
          b.inner(1.05, 0.044).addScaledVector(axis, 0.42),
          a.inner(-4.8, 0.044).addScaledVector(axis, 0.42),
          white,
        )
    }
  }

  const curve = new T.CatmullRomCurve3(
    [
      at(rampSplit, 30.06),
      at(4, 30.5),
      at(-53, 31.2),
      at(-81, 32.1),
      new T.Vector3(-592, 0, -68),
      new T.Vector3(-592.5, 0, -90),
      new T.Vector3(-585, 0, -101),
    ].map((p) => p.setY(0)),
  )
  const length = curve.getLength(),
    count = Math.ceil(length / 3.1)
  const h = deckHeight(rampSplit)
  const rows = Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count,
      p = curve.getPointAt(t),
      d = curve.getTangentAt(t)
    const n = i === 0 ? right : new T.Vector3(d.z, 0, -d.x).negate()
    // Short vertical curves at both ends, constant grade in between.
    const r = 0.105
    const grade = t < r ? (t * t) / (2 * r) : t > 1 - r ? 1 - r - (1 - t) ** 2 / (2 * r) : t - r / 2
    p.y = T.MathUtils.lerp(h, 0.088, grade / (1 - r))
    const w = 7 + 4 * T.MathUtils.smoothstep(t, 0.52, 1)
    return {
      p,
      n,
      pavement: new T.Color(0x706f69)
        .lerp(new T.Color(0x1c191a), T.MathUtils.smoothstep(t, 0.74, 0.995))
        .getHex(),
      left: cross(p.clone().addScaledVector(n, -w), n),
      edge: cross(p.clone().addScaledVector(n, w), n),
    }
  })
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1],
      b = rows[i]
    panel(a.left(0), a.edge(0), b.edge(0), b.left(0), a.pavement, b.pavement)
    panel(a.left(0, -0.8), a.edge(0, -0.8), b.edge(0, -0.8), b.left(0, -0.8), 0x857e72)
    outer(a.edge, b.edge)
    band(a.left, b.left, 0, 0, 0, -0.8, slab)
    band(a.left, b.left, 0.04, 0, 0.18, 0.9, slab)
    band(a.left, b.left, 0.18, 0.9, 0.45, 0.9, 0xd4d0c8)
    band(a.left, b.left, 0.45, 0.9, 0.64, 0, 0x908b83)
    band(a.left, b.left, 1.05, 0.035, 1.2, 0.035, 0xe4b455)
    if (i % 4 === 0 && i > count * 0.52) band(cross(a.p, a.n), cross(b.p, b.n), -2, 0.04, -1.85, 0.04, white)
    for (const side of [-1, 1]) {
      const edge = side === 1 ? 'edge' : 'left'
      band(a[edge], b[edge], -side * 2, -0.8, -side * 3, -1.92, 0x9a958d)
    }
    panel(a.left(3, -1.92), a.edge(-3, -1.92), b.edge(-3, -1.92), b.left(3, -1.92), 0x817c72)
  }
  const near = ([x, z]) => Math.abs(x + 550) < 180 && Math.abs(z) < 220
  const clear = supportSite(
    geo.roads.filter(([kind, bridge, line]) => (!bridge || kind === 'primary') && line.some(near)),
    footprintIndex(geo.buildings.filter(([, line]) => line.some(near))),
  )
  for (let i = 5; i < count - 5; i += 13) {
    const row = rows
      .slice(i - 4, i + 5)
      .sort((a, b) => a.p.distanceTo(rows[i].p) - b.p.distanceTo(rows[i].p))
      .find(({ p }) => clear(p.x, p.z, 2.1))
    if (!row) continue
    const { p } = row
    for (let j = 0; j < 12; j++) {
      const point = (k, y) =>
        new T.Vector3(p.x + 1.66 * Math.cos((k * Math.PI) / 6), y, p.z + 1.66 * Math.sin((k * Math.PI) / 6))
      panel(point(j, -0.4), point(j + 1, -0.4), point(j + 1, p.y - 1.86), point(j, p.y - 1.86), slab)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  const mesh = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.87 }),
  )
  mesh.name = 'Acosta · downtown exit'
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
}
