// The original miniatures were designed at 3x street scale. Keep both
// running ways within the surveyed 11 m corridor, including their curbs.
export const railScale = 0.57
export const trackOffset = 5.5
export const laneCenter = trackOffset * railScale
export const railLevel = y => y <= 23 ? y : 23 + (y - 23) * railScale

// Offset the two running lines at their common miter, not independently
// at each end of each chord (which would leave gaps on the outside curve).
function normals(spans) {
  const directions = spans.map(({a, b, d}) => ({ nx: (a.z - b.z) / d, nz: (b.x - a.x) / d }))
  const points = []
  for (let i = 0; i <= spans.length; i++) {
    const left = directions[i - 1] || directions[0]
    const right = directions[i] || directions.at(-1)
    const div = Math.max(0.25, 1 + left.nx * right.nx + left.nz * right.nz)
    const p = spans[i]?.a || spans.at(-1).b
    points.push({ x: p.x, z: p.z, nx: (left.nx + right.nx) / div, nz: (left.nz + right.nz) / div })
  }
  return points
}

function sample(spans, d) {
  let lo = 0, hi = spans.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (spans[mid + 1].start <= d) lo = mid + 1
    else hi = mid
  }
  const {a, b, start, d: length} = spans[lo]
  const t = (d - start) / length
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }
}

// A terminus keeps the same berth while doors are open. Only the departing
// train changes tracks, on a fixed crossover beyond the end of the platform.
// Each bogie uses the actual length of its own running path on the curve.
export function runningPaths(hop, first, last) {
  const {spans, length} = hop
  const spine = normals(spans)
  const marks = spans.map(s => s.start).concat(length)
  const entry = Math.min(length * 0.21, 31)
  const exit = Math.min(length * 0.47, 91)
  function lane(side, switchAtEnd) {
    const reverse = side === -1
    const distances = marks.slice()
    if (switchAtEnd) {
      for (let i = 0; i <= 24; i++) {
        const at = entry + (exit - entry) * i / 24
        distances.push(reverse ? length - at : at)
      }
      distances.sort((a,b) => a - b)
    }
    let j = 0, previous, metres = 0
    const sections = [], turnout = []
    for (const d of distances) {
      while (j < spans.length - 1 && marks[j + 1] < d) j++
      const t = (d - marks[j]) / spans[j].d
      const a = spine[j], b = spine[j + 1]
      const p = {}
      for (const k of ['x','z','nx','nz']) p[k] = a[k] + t * (b[k] - a[k])
      const fromEnd = reverse ? length - d : d
      const f = switchAtEnd ? Math.max(0, Math.min(1, (fromEnd - entry) / (exit - entry))) : 1
      const lateral = side * laneCenter * (2 * f * f * (3 - 2 * f) - 1)
      const q = { x: p.x + p.nx * lateral, z: p.z + p.nz * lateral }
      if (previous) {
        const step = Math.hypot(q.x - previous.x, q.z - previous.z)
        if (step < 1e-6) continue
        sections.push({ a: previous, b: q, start: metres, d: step })
        metres += step
      }
      if (switchAtEnd && fromEnd >= entry - 1e-6 && fromEnd <= exit + 1e-6) turnout.push({p, q})
      previous = q
    }
    return {sections, metres, turnout, startSide: first ? -1 : side, endSide: last ? 1 : side}
  }
  return [lane(1, first), lane(-1, last)]
}

export function bogiePair(sections, middle) {
  // The bogies are a fixed distance apart on the rigid coach. On a
  // tight bend the distance along the beam must exceed that chord.
  const wheelbase = 2 * 9.4 * railScale
  let reach = wheelbase / 2
  let a = sample(sections, middle - reach)
  let b = sample(sections, middle + reach)
  for (let i = 0; i < 6; i++) {
    const gap = wheelbase - Math.hypot(b.x - a.x, b.z - a.z)
    if (gap <= 0.002) break
    reach += gap / 2
    a = sample(sections, middle - reach)
    b = sample(sections, middle + reach)
  }
  return [a, b]
}

export function trainCars(lane, fraction) {
  const d = fraction * lane.metres
  return [-1, 1].map(dir => {
    const middle = d + dir * 15 * railScale
    const [a, b] = bogiePair(lane.sections, middle)
    return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2,
      yaw: -Math.atan2(b.z - a.z, b.x - a.x) + (dir < 0 ? Math.PI : 0) }
  })
}

export function buildCrossovers(services, {extrude, runningGuide, switchTable}) {
  const paths = []
  for (const line of services) for (const hop of line.hops) {
    if (hop.tunnel) continue
    for (const {turnout} of hop.lanes) {
      if (!turnout.length) continue
      const spans = turnout.slice(1).map(({q: b}, i) => {
        const a = turnout[i].q
        return {a, b, d: Math.hypot(b.x - a.x, b.z - a.z)}
      })
      const path = normals(spans)
      const table = turnout.map(({p}) => p)
      for (let i = 1; i < path.length; i++) {
        switchTable(table[i-1], table[i])
        runningGuide(extrude, path[i-1], path[i], 0, 0.025)
      }
      paths.push({path, table})
    }
  }
  return paths
}
