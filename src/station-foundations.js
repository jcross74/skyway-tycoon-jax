import { apronEdge, pierLine, liftLine, stairsLine } from './platform.js'
import { railScale } from './guideways.js'

// All measurements are local to the station. The right-hand lane and any
// other roads crossing underneath are tested in the same world coordinates
// as the track supports. The upper deck remains at boarding height.
const sides = [-1, 1]
const shafts = [-37, -12, 12, 37]
const pierRadius = 2.5
const liftRadius = 3.65
const setbacks = [pierLine, 14, 18, 12, 20, 10, 8, 6]
for (let z = 22; z <= 46 / railScale; z += 2) setbacks.push(z)

export function stationFoundations(stop, yaw, site) {
  if (!site || !stop) return null
  const c = Math.cos(yaw) * railScale, s = Math.sin(yaw) * railScale
  const place = (x, z) => ({ x: stop.x + x * c + z * s, z: stop.z - x * s + z * c })
  const clear = (x, z, radius) => {
    const p = place(x, z)
    return site(p.x, p.z, radius * railScale)
  }

  // Cover the entire apron and stair wings. The outer decorative curb can
  // sit flush with the street's painted edge. Footings need the full buffer.
  function openApron() {
    const pavement = (x, z, radius) => {
      const p = place(x, z)
      return (site.roadClear || site)(p.x, p.z, radius * railScale)
    }
    for (let x = -45; x <= 45; x += 9) {
      for (let i = 0; i < 6; i++) if (!pavement(x, (i - 2.5) * apronEdge / 3, 6.1)) return false
    }
    for (const side of sides) {
      for (let x = -39; x <= 13; x += 4) if (!pavement(side * x, side * (apronEdge + 4), 4.5)) return false
      for (const x of shafts) if (!clear(x, side * pierLine, pierRadius)) return false
      if (!clear(-13 * side, stairsLine * side, 1.35)) return false
      if (!clear(-24 * side, liftLine * side, liftRadius) || !clear(-43 * side, liftLine * side, liftRadius)) return false
    }
    return true
  }
  if (openApron()) return null

  // Prefer continuing the existing lifts to grade. Where the road runs
  // beneath a lift, place a street entrance on the other side of the deck
  // or connect the nearest verge with a short footbridge.
  const lifts = []
  for (const side of sides) {
    const candidates = [[-24, liftLine], [-24, 4], [26, 4], [41, 3], [18, 3], [-40, 3]]
    for (let z = apronEdge + 4; z <= 49 / railScale; z += 2)
      for (const x of [26, 38, 44, -44]) if (Math.hypot(x, z) * railScale <= 61) candidates.push([x, z])
    candidates.push([43, -liftLine])
    for (const [u, v] of candidates) {
      const x = u * side, z = v * side
      if (!clear(x, z, liftRadius) || site.isWater?.(place(x, z))) continue
      if (v > apronEdge && site.beamClear && !site.beamClear(place(x, apronEdge * side), place(x, z))) continue
      if (lifts.some(lift => Math.hypot(lift.x - x, lift.z - z) < 8)) continue
      lifts.push({ x, z })
      break
    }
  }

  // Beneath the Riverside interchange, a crossing can run wider than
  // both wings. Try a footbridge out the end if neither side has a verge.
  if (!lifts.length) {
    end: for (let d = 53; d <= 95; d += 3) for (const side of sides) {
      const x = d * side
      for (const z of [0, 6, -6, 12, -12, 17, -17, 20, -20]) {
        if (!clear(x, z, liftRadius) || site.isWater?.(place(x, z))) continue
        if (site.beamClear && !site.beamClear(place(49 * side, z), place(x, z))) continue
        lifts.push({ x, z })
        break end
      }
    }
  }

  // Move each pair along the deck to avoid cross streets. The legs can
  // splay out to either verge independently. A one-sided bent has a longer
  // cap, and the longitudinal girders bridge completely blocked rows.
  const rows = []
  for (const center of shafts) {
    let best
    let score = Infinity
    const shifts = [0, -2, 2, -4, 4, -6, 6, -8, 8]
    // At a wide interchange the end bent can sit just beyond the slab.
    if (Math.abs(center) === 37) for (let d = 10; d < 58; d += 2) shifts.push(Math.sign(center) * d)
    for (const dx of shifts) {
      const x = center + dx
      if (Math.abs(dx) > 8 && best) break
      if (Math.abs(x) > 46 && site.beamClear && sides.some(side =>
        !site.beamClear(place(center, side * pierLine), place(x, side * pierLine)))) continue
      const legs = []
      let cost = Math.abs(dx) * 1.25
      for (const side of sides) {
        for (const d of setbacks) {
          const z = side * d
          if (Math.hypot(x, z) * railScale > 61) continue
          if (lifts.some(lift => Math.hypot(lift.x - x, lift.z - z) < 6.3)) continue
          if (!clear(x, z, pierRadius)) continue
          if (d > apronEdge && site.beamClear && !site.beamClear(place(x, pierLine * side), place(x, z))) continue
          legs.push(z)
          cost += Math.abs(d - pierLine)
          break
        }
      }
      if (!legs.length) continue
      if (legs.length === 1) cost += 26 + Math.abs(legs[0])
      if (cost < score) {
        score = cost
        best = { x, legs }
        if (!score) break
      }
    }
    if (best) rows.push(best)
  }
  return { rows, lifts }
}

export function buildFoundations({ box }, { rows, lifts }, level, upgraded) {
  const stone = 0xf0cd9d, steel = 0x225c66, navy = 0x103849, brass = 0xed9b39
  for (const { x, legs } of rows) {
    const left = Math.min(-pierLine - 3, ...legs) - 2, right = Math.max(pierLine + 3, ...legs) + 2
    if (Math.abs(x) > 46) for (const side of sides)
      box((x + Math.sign(x) * 47) / 2, level - 0.92, side * pierLine, Math.abs(x) - 43, 0.62, 1.8, steel)
    box(x, level - 1.6, (right + left) / 2, 4.4, 1.36, right - left, stone)
    box(x, level - 1.3, (right + left) / 2, 4.47, 0.2, right - left + 0.08, steel)
    for (const z of legs) {
      box(x, 0.45, z, 3.45, 0.9, 3.45, steel)
      box(x, (level - 1.4) / 2, z, 2.96, level - 2.8, 2.96, stone)
      box(x, level - 2.56, z, 3.16, 0.6, 3.72, stone)
    }
  }
  for (const { x, z } of lifts) {
    const end = Math.abs(x) > 49
    const side = Math.sign(end ? x : z)
    // Door trim and the connecting footbridge face the nearest deck edge.
    const part = (u, y, v, w, h, d, color) => end
      ? box(x + v, y, z + u, d, h, w, color)
      : box(x + u, y, z + v, w, h, d, color)
    const through = Math.abs(z) === liftLine && (Math.abs(x) === 24 || upgraded)
    const top = through ? level : level + 5.1
    part(0, top / 2, 0, 4.7, top, 4.5, steel)
    for (const dx of [-2.2, 2.2]) part(dx, top / 2, 0, 0.4, top, 4.65, stone)
    for (const h of through ? [0] : [0, level]) {
      const front = (h ? -side : side) * 2.28
      part(0, h + 2.2, front, 3.55, 4.4, 0.1, navy)
      for (const d of [-1, 1]) part(d * 0.8, h + 2.12, front, 1.5, 4, 0.2, 0x77b4a4)
      part(0, h + 4.6, front, 4.85, 0.35, 0.48, brass)
    }
    const span = end ? Math.abs(x) - 49 : Math.abs(z) - apronEdge
    if (span > 0) {
      const mid = -side * span / 2
      const a = end ? Math.max(-3, -apronEdge - z) : -3
      const b = end ? Math.min(3, apronEdge - z) : 3
      part((a + b) / 2, level - 0.3, mid, b - a, 1, span, stone)
      for (const dx of [a + 0.13, b - 0.13]) part(dx, level + 1, mid, 0.26, 1.8, span, steel)
    }
  }
  for (const side of sides) {
    const end = lifts.find(lift => lift.x * side > 49)
    for (const [a, b] of end ? [[-apronEdge, end.z - 3], [end.z + 3, apronEdge]] : [[-apronEdge, apronEdge]]) {
      if (b > a) box(49 * side, level + 1, (a + b) / 2, 0.26, 1.8, b - a, steel)
    }
    const opening = lifts.find(lift => lift.z * side > apronEdge)
    const x = opening ? opening.x * side : 0
    for (const [a, b] of [[-49, -39.2], [12.2, 49]]) {
      const railing = (u, v) => box((u + v) / 2 * side, level + 1, apronEdge * side, v - u, 1.8, 0.26, steel)
      if (x < a || x > b) railing(a, b)
      else {
        railing(a, x - 3)
        railing(x + 3, b)
      }
    }
  }
}

