import { roadWidths } from './road-widths.js'

// East Bay is divided between A. Philip Randolph and the south stadium lots.
// The extract retains the two through carriageways and overlapping turn lanes,
// but drops their one-way tags. Match the junctions rather than tile indices.
export function eastBay(roads) {
  const lines = new Set()
  const through = new Map()
  for (const [kind, bridge, points] of roads) {
    if (kind !== 'primary' || bridge || !points.length) continue
    const [x, z] = points[0]
    if (x < 1473 || x > 2308 || z < 235 || z > 461) continue
    const link = points[0] + '/' + points.at(-1)
    // Merge, exit and intersection connectors are part of the pavement.
    // Don't also simulate each as a separate two-way street.
    if (link === '1483,246/1729,320' || link === '2308,403/2176,430' ||
        link === '2281,442/2290,461' || points.some(([u, v]) => u === 1664 && v === 281)) {
      lines.add(points)
    } else through.set(link, points)
  }
  function join(nodes) {
    const path = [nodes[0]]
    for (let i = 1; i < nodes.length; i++) {
      const line = through.get(nodes[i - 1] + '/' + nodes[i])
      if (!line) return
      lines.add(line)
      path.push(...line.slice(1))
    }
    return path
  }
  const east = join([[1473, 251], [1729, 320], [2290, 461]])
  const west = join([[2281, 442], [2176, 430], [1751, 311], [1621, 289], [1486, 235]])
  if (east && west) return { east, west, lines }
}

// Lane offsets are measured to the right of travel. The two mapped baselines
// are only 10 m apart at their closest, so keep the inner lanes near them.
export const outerLane = roadWidths.primary * 0.23
export const innerLane = -1.6

// Build these paths once per map. The near street texture is repainted as
// the camera moves, and both end junctions need to stay free of markings.
export function bayMarkings({ east, west }) {
  const divider = new Path2D(), arrows = new Path2D(), median = new Path2D()
  function point(line, x, offset) {
    const i = line.findIndex(([end], i) => i && (end - x) * (line[i - 1][0] - x) <= 0)
    const [a, b] = line[i - 1], [c, d] = line[i]
    const length = Math.hypot(c - a, d - b)
    const u = (c - a) / length, v = (d - b) / length
    return { x: x - v * offset, z: b + (x - a) * v / u + u * offset, u, v }
  }
  for (const line of [east, west]) {
    for (let x = 1500; x <= 2260; x += 4) {
      const p = point(line, x, (innerLane + outerLane) / 2)
      if (x === 1500) divider.moveTo(p.x, p.z)
      else divider.lineTo(p.x, p.z)
    }
    for (const at of [1558, 1815, 1980, 2120]) {
      for (const lane of [innerLane, outerLane]) {
        const { x, z, u, v } = point(line, at, lane)
        arrows.moveTo(x - 5 * u, z - 5 * v)
        for (const [d, w] of [[-5, -0.43], [1, -0.43], [1, -1.6], [5, 0], [1, 1.6], [1, 0.43], [-5, 0.43]]) {
          arrows.lineTo(x + d * u - w * v, z + d * v + w * u)
        }
        arrows.closePath()
      }
    }
  }
  // Two raised islands with a break at the side-street junction.
  for (const [a, b] of [[1500, 1648], [1684, 2164]]) {
    for (let x = a; x <= b; x += 4) {
      const p = point(east, x, -4.35)
      if (x === a) median.moveTo(p.x, p.z)
      else median.lineTo(p.x, p.z)
    }
    for (let x = b; x >= a; x -= 4) {
      const p = point(west, x, -4.35)
      median.lineTo(p.x, p.z)
    }
    median.closePath()
  }
  return { divider, arrows, median }
}
