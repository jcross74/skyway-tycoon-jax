import { distance } from './game.js'

// A uniform cubic B-spline gives both running ways a continuous tangent
// and continuous curvature. Keep the survey's long tangents straight by
// placing a control point one normal station interval inside each end.
export function fairCrossing(path, from, to) {
  if (from !== 'central' || to !== 'sanmarco') return path
  const controls = [path[0]]
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      d = distance(a, b)
    if (d > 46) {
      for (const k of [22 / d, 1 - 22 / d]) {
        controls.push({ x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k })
      }
    }
    controls.push(b)
  }
  const start = controls[0],
    end = controls.at(-1)
  // Keep a straight 53 m boarding edge. The San Marco bend starts almost
  // immediately beyond the platform, so extend its tangent through the
  // first part of that bend before blending into the survey.
  const last = path.at(-2),
    straight = distance(last, end)
  const outbound = (metres) => ({
    x: end.x + ((last.x - end.x) * metres) / straight,
    z: end.z + ((last.z - end.z) * metres) / straight,
  })
  controls.splice(-2, 1, outbound(41), outbound(29.6))
  controls.unshift(start)
  controls.push(end)
  const curve = [start]
  function add(p) {
    if (distance(curve.at(-1), p) > 0.00001) curve.push(p)
  }

  for (let i = 1; i < controls.length - 2; i++) {
    const [a, b, c, d] = controls.slice(i - 1, i + 3)
    // Sample the switch outside Central as finely as the bends. Long
    // straight spans across the river need only their endpoints.
    const bend = (p, q, r) => Math.abs((q.x - p.x) * (r.z - q.z) - (r.x - q.x) * (q.z - p.z))
    const count = distance(start, b) < 91 || bend(a, b, c) + bend(b, c, d) > 0.01 ? 36 : 1
    for (let j = 0; j < count; j++) {
      const t = j / count,
        u = 1 - t
      const weights = [u * u * u, 4 - 6 * t * t + 3 * t * t * t, 4 - 6 * u * u + 3 * u * u * u, t * t * t]
      function at(k) {
        return (weights[0] * a[k] + weights[1] * b[k] + weights[2] * c[k] + weights[3] * d[k]) / 6
      }
      add({ x: at('x'), z: at('z') })
    }
  }
  add(end)
  return curve
}
