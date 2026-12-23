import { railScale } from './guideways.js'
import { onAcosta } from './acosta.js'

// Footing size matches the fluted column in viaduct.js. Using its half
// diagonal keeps every corner off the pavement as the track turns.
export const pierRadius = Math.hypot(5.8, 6.1) / 2 + 0.05
const interval = 43
const stationRadius = Math.hypot(50, 32) * railScale + pierRadius
const steps = [0, -3, 3, -6, 6, -9, 9, -12, 12, -15, 15, -18, 18]

// Walk the sampled guideway so a shift near a curve remains attached to
// the deck. Do not walk past the end of a line or into a shared branch.
function along(spans, index, d) {
  let span = spans[index]
  while (d < 0) {
    const prev = spans[--index]
    if (!prev || prev.b !== span.a || span.offset === 0) return
    span = prev
    d += span.length
  }
  while (d > span.length) {
    const next = spans[++index]
    if (!next || next.a !== span.b || next.offset === 0) return
    d -= span.length
    span = next
  }
  const { a, b, length } = span
  const dx = (b.x - a.x) / length, dz = (b.z - a.z) / length
  return { x: a.x + dx * d, z: a.z + dz * d, nx: -dz, nz: dx }
}

export function crossPoint(p, offset) {
  return { x: p.x + offset * p.nx, z: p.z + offset * p.nz }
}

export function planSupports(spans, stops, site) {
  const supports = []
  const occupied = new Map()
  const cell = (v) => Math.floor(v / 32)
  const key = (x, z) => z * 4096 + x
  const atStation = p => stops.some(s => (s.x - p.x) ** 2 + (s.z - p.z) ** 2 < stationRadius ** 2)
  function fits(p, radius) {
    if (site && !site(p.x, p.z, radius)) return false
    if (atStation(p)) return false
    const x = cell(p.x), z = cell(p.z)
    for (let i = x - 1; i <= x + 1; i++) for (let j = z - 1; j <= z + 1; j++) {
      const nearby = occupied.get(key(i, j))
      if (nearby?.some(q => (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < 14 ** 2)) return false
    }
    return true
  }
  // Aim for the far edge of the sidewalk. Where a facade leaves a narrow
  // verge the hard limit is the curb, even on a divided road or turn lane.
  function verge(p, side, limit, radius) {
    let first
    for (let d = 2; d <= limit; d++) {
      const q = crossPoint(p, side * d)
      if (!fits(q, radius)) continue
      if (site?.beamClear && !site.beamClear(p, q)) break
      first ??= d
      if (!site?.roadClear || site.roadClear(q.x, q.z, radius + 3.5)) return side * d
      if (d >= first + 4) break
    }
    return first && side * first
  }
  function choose(i, d, legScale) {
    const radius = pierRadius * legScale
    let best, cost = Infinity
    for (const shift of steps) {
      const penalty = Math.abs(shift) * 0.8
      if (cost <= penalty) break
      const p = along(spans, i, d + shift)
      if (!p || atStation(p)) continue
      if (fits(p, radius)) {
        const score = penalty + (site?.roadClear && !site.roadClear(p.x, p.z, radius + 3.5) ? 4 : 0)
        if (score < cost) {
          best = { ...p, offsets: [0], legScale }
          cost = score
        }
        continue
      }
      // Prefer sliding a few metres along the track at crossings. Along
      // a street, use a short cantilever or span the lanes with a portal.
      if (cost <= penalty + 6) continue
      const left = verge(p, -1, 72, radius), right = verge(p, 1, 72, radius)
      if (!left && !right) continue
      let near = !right || -left < right ? left : right
      const reach = Math.abs(near)
      // Some arterials also have frontage roads. Use the short verge
      // rather than crossing those extra lanes for a second footing.
      const pair = left && right && reach > 9 && (reach > 18 || Math.max(-left, right) <= 43)
      if (!pair && reach > 28) {
        // The preferred outside edge of the sidewalk may lie beyond
        // the cantilever limit even when the curb itself clears.
        near = reach <= 32 && verge(p, Math.sign(near), 28, radius)
        if (!near) continue
      }
      const score = penalty + (pair ? 11 + (right - left) * 0.22 : 5 + Math.abs(near) * 0.82)
      if (score < cost) {
        cost = score
        best = { ...p, offsets: pair ? [left, right] : [near], legScale }
      }
    }
    return best
  }
  for (const [i, span] of spans.entries()) {
    // The Acosta's under-deck girders carry the two guideways in its
    // median. An ordinary street portal here would cut across the cars.
    if (span.terminal || onAcosta(span.a, span.b)) continue
    const start = (interval * 1.5 - span.offset % interval) % interval
    for (let d = start; d < span.length; d += interval) {
      if (atStation(along(spans, i, d))) continue
      // Downtown, a slender column can fit between a storefront and
      // the curb even where the standard flared footing cannot.
      const support = choose(i, d, 1) ?? choose(i, d, 0.65)
      // Leave an intersection open if all the adjacent lots are occupied.
      if (!support) continue
      supports.push(support)
      for (const offset of support.offsets) {
        const q = crossPoint(support, offset)
        const id = key(cell(q.x), cell(q.z))
        if (!occupied.has(id)) occupied.set(id, [])
        occupied.get(id).push(q)
      }
    }
  }
  return supports
}

