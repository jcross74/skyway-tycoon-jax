import { ShapeUtils, Vector2 } from 'three'

// A shallow hip over the house's long axis. Reject non-rectangular footprints
// so neither the ridge nor a triangle can bridge across a recessed corner.
export function hipRoof(ring, height) {
  if (ring.length !== 4 || height > 24) return
  let length = 0,
    start = 0,
    cross
  for (let i = 0; i < 4; i++) {
    const [x, z] = ring[i],
      [x1, z1] = ring[(i + 1) % 4],
      [x2, z2] = ring[(i + 2) % 4]
    const dx = x1 - x,
      dz = z1 - z,
      ux = x2 - x1,
      uz = z2 - z1
    const span = dx * dx + dz * dz
    if (span < 45 || span > 1150 || (dx * ux + dz * uz) ** 2 > 0.035 * span * (ux * ux + uz * uz)) return
    const turn = dx * uz - dz * ux
    if (cross !== undefined && turn * cross <= 0) return
    cross = turn
    if (span > length) {
      length = span
      start = i
    }
  }
  const corners = [0, 1, 2, 3].map((i) => (start + i) % 4)
  const [a, b, c, d] = corners.map((i) => ring[i])
  const half = Math.hypot(c[0] - b[0], c[1] - b[1]) * 0.5
  const rise = Math.min(height * 0.24, half * 0.41, 4.25)
  const inset = Math.min(0.38, (half * 0.76) / Math.sqrt(length))
  const ridge = (t) => [
    (a[0] + d[0]) * (1 - t) * 0.5 + (b[0] + c[0]) * t * 0.5,
    (a[1] + d[1]) * (1 - t) * 0.5 + (b[1] + c[1]) * t * 0.5,
  ]
  return { rise, ends: [ridge(inset), ridge(1 - inset)], corners, reverse: cross > 0 }
}

// One indexed roof per footprint, with the same vertex order as the survey.
// Roof V also stores the height above the eaves for reversible train cutaways.
export function appendRoof(ring, hip, eaves, first, indices, add) {
  for (const p of ring) add(p, eaves, hip ? 0 : -1, -1)
  if (hip) {
    for (const p of hip.ends) add(p, eaves + hip.rise, 0, -1 - hip.rise)
    const [a, b, c, d] = hip.corners
    const face = (i, j, k) =>
      indices.push(first + i, first + (hip.reverse ? k : j), first + (hip.reverse ? j : k))
    face(a, b, 5)
    face(a, 5, 4)
    face(b, c, 5)
    face(c, d, 4)
    face(c, 4, 5)
    face(d, a, 4)
  } else {
    // Earcut returns counterclockwise XY triangles, which face down in XZ.
    const triangles = ShapeUtils.triangulateShape(
      ring.map(([x, z]) => new Vector2(x, z)),
      [],
    )
    for (const [a, b, c] of triangles) indices.push(first + a, first + c, first + b)
  }
}

export function wallElevation(v, eaves) {
  return v === 0 ? 0 : v < -1 ? eaves - 1 - v : eaves
}
