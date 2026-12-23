import { connections, pathFor } from './game.js'

// Mirror the renderer's oriented clearance box in map coordinates, so the
// planner works without a Three.js scene (including the compatible map).
function intersects(ring, cx, cz, ux, uz, half, width) {
  let px, pz, inside = false
  for (let i = 0; i <= ring.length; i++) {
    const p = ring[i === ring.length ? 0 : i]
    const dx = p[0] - cx, dz = p[1] - cz
    const x = dx * ux + dz * uz, z = dz * ux - dx * uz
    if (i) {
      // A wall crosses the box if it overlaps on both box axes and on
      // the wall's own normal. This also catches a wall entirely inside.
      if (
        Math.min(x, px) <= half &&
        Math.max(x, px) >= -half &&
        Math.min(z, pz) <= width &&
        Math.max(z, pz) >= -width &&
        Math.abs(x * pz - z * px) <= half * Math.abs(z - pz) + width * Math.abs(x - px)
      ) return true
      // The entire box may lie within a large building.
      if (z > 0 !== pz > 0 && x - (z * (px - x)) / (pz - z) > 0) inside = !inside
    }
    px = x
    pz = z
  }
  return inside
}

const size = 64
const cell = (n) => Math.floor(n / size)
// The entire metro area spans fewer than 1024 cells in either direction.
const key = (x, z) => z * 1024 + x

export function footprintIndex(buildings, exclusions = [], landmarks = [], city) {
  const grid = new Map()
  let query = 0

  function register(ring, landmark) {
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
    let x = 0, z = 0
    for (const [a, b] of ring) {
      left = Math.min(left, a)
      right = Math.max(right, a)
      top = Math.min(top, b)
      bottom = Math.max(bottom, b)
      x += a
      z += b
    }
    // The city replaces ordinary buildings whose mean vertex falls in
    // a landmark site. Index the actual landmark shapes separately.
    x /= ring.length
    z /= ring.length
    if (!landmark && exclusions.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < p.r * p.r)) return
    const record = { ring, landmark, left, right, top, bottom, seen: 0, cleared: false }
    for (let row = cell(top); row <= cell(bottom); row++) {
      for (let col = cell(left); col <= cell(right); col++) {
        const id = key(col, row)
        if (!grid.has(id)) grid.set(id, [])
        grid.get(id).push(record)
      }
    }
  }

  function check(a, b, width, extend, station, clear = false) {
    const dx = b.x - a.x, dz = b.z - a.z
    const length = Math.hypot(dx, dz)
    if (!length) return null
    const ux = dx / length, uz = dz / length
    const cx = station ? a.x : (a.x + b.x) / 2
    const cz = station ? a.z : (a.z + b.z) / 2
    const half = station ? extend : length / 2 + extend
    const rx = Math.abs(ux) * half + Math.abs(uz) * width
    const rz = Math.abs(uz) * half + Math.abs(ux) * width
    const left = cx - rx, right = cx + rx, top = cz - rz, bottom = cz + rz
    query++
    for (let row = cell(top); row <= cell(bottom); row++) {
      let first = cell(left), last = cell(right)
      // For a long diagonal search only the columns crossed in this row.
      if (rx > size && rz > size && uz) {
        const x = cx + ((row + 0.5) * size - cz) * ux / uz
        const reach = (size / 2 * Math.abs(ux) + width) / Math.abs(uz)
        first = Math.max(first, cell(x - reach))
        last = Math.min(last, cell(x + reach))
      }
      for (let col = first; col <= last; col++) {
        const records = grid.get(key(col, row))
        if (!records) continue
        for (const r of records) {
          if (r.seen === query || r.cleared) continue
          r.seen = query
          if (r.left > right || r.right < left || r.top > bottom || r.bottom < top) continue
          if (!intersects(r.ring, cx, cz, ux, uz, half, width)) continue
          if (!clear) return r
          r.cleared = true
        }
      }
    }
    return null
  }

  for (const [, ring] of buildings) register(ring, false)
  // Respect land already cleared in the starting network or a loaded save.
  // A tunnel only requires surface space at its platforms.
  if (city) {
    for (const stop of city.stops) {
      const first = connections(city, stop.id)[0]
      if (!first || first.alignment) continue
      const path = pathFor(city, first)
      check(stop, first.a === stop.id ? path[1] : path.at(-2), 23, 50, true, true)
    }
    for (const edge of city.edges) {
      if (edge.type === 'tunnel' || edge.alignment) continue
      const path = pathFor(city, edge)
      for (let i = 1; i < path.length; i++) check(path[i - 1], path[i], 5.5, 3, false, true)
    }
  }
  for (const ring of landmarks) register(ring, true)

  return {
    blocked: (a, b, width = 5.5, extend = 3) => check(a, b, width, extend, false),
    occupied: (x, z, radius) => check({ x, z }, { x: x + 1, z }, radius, radius, true),
    platform: (a, b) => check(a, b, 23, 50, true),
  }
}
