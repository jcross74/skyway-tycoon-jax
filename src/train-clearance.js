import { laneCenter, railScale, runningPaths } from './guideways.js'

// Use the same bogie spacing and coach offsets as trainCars. The body
// envelope includes both the raked windshield and the moving door leaves.
const bogie = 9.4 * railScale, offset = 15 * railScale
const half = 15.5 * railScale, width = 3.875 * railScale, corner = Math.hypot(half, width)
export const trainReach = offset + half
export const berthWidth = laneCenter + width

// Straight sections already fit inside the surveyed track rectangle. Check
// the overhang at both ends and the actual inner and outer curves separately.
export function trainConflict(path, blocked) {
  const spans = []
  let length = 0
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i]
    const dx = b.x - a.x, dz = b.z - a.z
    const d = Math.hypot(dx, dz)
    if (d < 0.001) continue
    spans.push({ a, b, start: length, d })
    length += d
  }
  if (!spans.length) return null
  const first = spans[0], last = spans.at(-1)
  const beyond = (p, q, d) => ({ x: p.x + (p.x - q.x) * trainReach / d, z: p.z + (p.z - q.z) * trainReach / d })
  const start = beyond(first.a, first.b, first.d), end = beyond(last.b, last.a, last.d)
  const tail = blocked(start, first.a, berthWidth, 0) || blocked(last.b, end, berthWidth, 0)
  if (tail || spans.length === 1) return tail || null
  for (const lane of runningPaths({spans, length}, false, false)) {
    const hit = sweepLane(lane.sections, lane.metres, blocked)
    if (hit) return hit
  }
  return null
}

function sweepLane(spans, length, blocked) {
  for (const s of spans) {
    s.end = s.start + s.d
    s.ux = (s.b.x - s.a.x) / s.d
    s.uz = (s.b.z - s.a.z) / s.d
  }
  // Two cursors advance with the bogies. Only a near miss can backtrack.
  let rear = 0, front = 0
  function sample(d, i) {
    while (i < spans.length - 1 && d > spans[i].end) i++
    while (i > 0 && d < spans[i].start) i--
    return i
  }

  function sweep(d, delta) {
    rear = sample(d - bogie, rear)
    front = sample(d + bogie, front)
    const a = spans[rear], b = spans[front]
    const ax = a.a.x + a.ux * (d - bogie - a.start)
    const az = a.a.z + a.uz * (d - bogie - a.start)
    const bx = b.a.x + b.ux * (d + bogie - b.start)
    const bz = b.a.z + b.uz * (d + bogie - b.start)
    const x = (ax + bx) / 2, z = (az + bz) / 2
    const chord = Math.hypot(bx - ax, bz - az)
    let hit
    // Over +/- delta metres each bogie moves at most delta. The midpoint
    // does too. The chord can shrink by 2*delta and turn at most 2/chord
    // radians per metre. Bound the motion of the farthest corner.
    if (chord > 2 * delta) {
      const pad = delta + 2 * corner * delta / (chord - 2 * delta)
      const dx = half * (bx - ax) / chord, dz = half * (bz - az) / chord
      hit = blocked({ x: x - dx, z: z - dz }, { x: x + dx, z: z + dz }, width + pad, pad)
    } else {
      // A tight fold can reverse the heading. Enclose every orientation.
      const r = corner + delta
      hit = blocked({ x: x - r, z }, { x: x + r, z }, r, 0)
    }
    if (!hit || delta <= 1 / 32) return hit
    const step = delta / 2
    return sweep(d - step, step) || sweep(d + step, step)
  }

  let covered = -offset
  for (let i = 1; i < spans.length; i++) {
    const bend = spans[i].start
    let from = Math.max(covered, bend - half)
    covered = Math.min(length + offset, bend + half)
    while (from < covered) {
      const to = Math.min(covered, from + 2)
      const hit = sweep((from + to) / 2, (to - from) / 2)
      if (hit) return hit
      from = to
    }
  }
  return null
}
