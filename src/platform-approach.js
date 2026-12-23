const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z)
const lead = 38 // metres of straight track through the end of the platform

// Circular arc starting at p with unit tangent (ux, uz) and ending at q.
// Sample at the same angular resolution as the rounded street alignments.
function arc(p, ux, uz, q) {
  const dx = q.x - p.x, dz = q.z - p.z
  const cross = ux * dz - uz * dx, dot = ux * dx + uz * dz
  const angle = 2 * Math.atan2(cross, dot)
  if (Math.abs(angle) > 2.7) return
  if (Math.abs(cross) < 1e-6) return { points: [p, q], radius: Infinity }
  const r = (dx * dx + dz * dz) / (2 * cross)
  const count = Math.ceil(Math.abs(angle) / 0.07)
  const points = [p]
  for (let i = 1; i < count; i++) {
    const t = angle * i / count
    const a = r * Math.sin(t), b = r * (1 - Math.cos(t))
    points.push({ x: p.x + ux * a - uz * b, z: p.z + uz * a + ux * b })
  }
  points.push(q)
  return { points, radius: Math.abs(r) }
}

// Join the straight platform lead to a point on the street with two
// tangent arcs. The ratio changes where they meet, to clear nearby lots.
function biarc(a, ux, uz, b, vx, vz, ratio) {
  const dx = b.x - a.x, dz = b.z - a.z
  const dot = dx * (ux + ratio * vx) + dz * (uz + ratio * vz)
  const k = dx * dx + dz * dz
  const h = k / (Math.sqrt(dot * dot + 2 * ratio * (1 - ux * vx - uz * vz) * k) + dot)
  if (!Number.isFinite(h)) return
  const q = {
    x: (ratio * (a.x + h * ux) + b.x - h * ratio * vx) / (1 + ratio),
    z: (ratio * (a.z + h * uz) + b.z - h * ratio * vz) / (1 + ratio),
  }
  const left = arc(a, ux, uz, q), right = arc(b, -vx, -vz, q)
  if (!left || !right) return
  return {
    points: [...left.points, ...right.points.reverse().slice(1)],
    radius: Math.min(left.radius, right.radius),
  }
}

function joinAt(path, d) {
  for (let i = 1; i < path.length; i++) {
    const p = path[i - 1], next = path[i]
    const length = distance(p, next)
    if (d < length - 1) {
      const vx = (next.x - p.x) / length, vz = (next.z - p.z) / length
      return { b: { x: p.x + vx * d, z: p.z + vz * d }, vx, vz, i }
    }
    d = Math.max(0, d - length)
  }
}

// Start each branch along the existing platform, even if the street runs
// perpendicular to it. Leave the far end untouched for the other station.
export function platformApproach(path, ref, clear) {
  const [stop, next] = path
  const len = distance(stop, ref)
  if (!len) return path
  const ux = (ref.x - stop.x) / len, uz = (ref.z - stop.z) / len
  const dx = next.x - stop.x, dz = next.z - stop.z
  if (Math.abs(ux * dz - uz * dx) < 0.00015 * Math.hypot(dx, dz)) return path
  const side = ux * dx + uz * dz < 0 ? -1 : 1
  const maxReach = path.slice(1).reduce((d, p, i) => d + distance(path[i], p), 0) - lead - 1
  let best
  for (const sign of [side, -side]) {
    const x = ux * sign, z = uz * sign
    const a = { x: stop.x + x * lead, z: stop.z + z * lead }
    for (const reach of [120, 150, 90, 180, 75, 210, 105, 135, 60, 80, 70, 230]) {
      if (reach > maxReach) continue
      const { b, vx, vz, i } = joinAt(path, reach)
      for (const ratio of [1, 0.5, 2, 0.25, 4]) {
        const bend = biarc(a, x, z, b, vx, vz, ratio)
        if (!bend || bend.radius <= (best?.radius ?? 0)) continue
        const approach = [stop, ...bend.points]
        if (clear && !clear(approach)) continue
        best = { radius: bend.radius, path: [...approach, ...path.slice(i)] }
        if (best.radius >= 32) return best.path
      }
    }
    if (best && best.radius >= 18) break
  }
  return best?.path
}
