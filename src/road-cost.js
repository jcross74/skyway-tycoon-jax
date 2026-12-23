// Price distance from a street in the route search, separately from the
// construction quote. Broad rights of way make better alignments than alleys.
import { roadWidths } from './road-widths.js'
const pitch = 4, side = 48, tile = pitch * side
const key = (x, z) => z * 1024 + x

// Cache four-metre samples only in the neighborhoods a player plans in.
// Each cell stores the cheapest street or verge that can serve it.
function paint(col, row, roads) {
  const costs = new Uint8Array(side * side).fill(100)
  const x0 = col * tile + pitch / 2, z0 = row * tile + pitch / 2
  for (const { a, b, width, rail } of roads) {
    if (rail) continue
    const dx = b[0] - a[0], dz = b[1] - a[1]
    const length2 = dx * dx + dz * dz
    if (!length2) continue
    const left = Math.max(0, Math.ceil((Math.min(a[0], b[0]) - x0 - 32) / pitch))
    const top = Math.max(0, Math.ceil((Math.min(a[1], b[1]) - z0 - 32) / pitch))
    const right = Math.min(side - 1, Math.floor((Math.max(a[0], b[0]) - x0 + 32) / pitch))
    const bottom = Math.min(side - 1, Math.floor((Math.max(a[1], b[1]) - z0 + 32) / pitch))
    const base = width >= 16 ? 25 : width === 14 ? 28 : 32
    for (let j = top; j <= bottom; j++) {
      const v = z0 + j * pitch - a[1]
      for (let i = left; i <= right; i++) {
        const u = x0 + i * pitch - a[0]
        const t = Math.min(1, Math.max(0, (u * dx + v * dz) / length2))
        const d = Math.sqrt((u - t * dx) ** 2 + (v - t * dz) ** 2)
        const price = base + d * 0.55 + Math.max(0, d - width / 2) * 3.6
        const index = j * side + i
        if (price < costs[index]) costs[index] = price
      }
    }
  }
  return costs
}

// The price raster and the exact pier clearance check share one segment index.
// Road data is immutable across restarts and replays.
const surveys = new WeakMap()
export function roadSurvey(roads) {
  if (surveys.has(roads)) return surveys.get(roads)
  const tiles = new Map()
  for (const [kind, , line] of roads) {
    const width = roadWidths[kind]
    if (!width) continue
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i]
      const segment = { a, b, width, rail: kind === 'rail' }
      const left = Math.floor((Math.min(a[0], b[0]) - 32) / tile)
      const top = Math.floor((Math.min(a[1], b[1]) - 32) / tile)
      const right = Math.floor((Math.max(a[0], b[0]) + 32) / tile)
      const bottom = Math.floor((Math.max(a[1], b[1]) + 32) / tile)
      for (let z = top; z <= bottom; z++) for (let x = left; x <= right; x++) {
        const id = key(x, z)
        if (!tiles.has(id)) tiles.set(id, { roads: [] })
        tiles.get(id).roads.push(segment)
      }
    }
  }
  const at = (x, z) => tiles.get(key(Math.floor(x / tile), Math.floor(z / tile)))
  at.tileSize = tile
  surveys.set(roads, at)
  return at
}

export function roadCost(roads, isWater) {
  const at = roadSurvey(roads)
  return (p) => {
    const entry = at(p.x, p.z)
    let cost = 4
    if (entry) {
      const x = Math.floor(p.x / tile), z = Math.floor(p.z / tile)
      entry.costs ??= paint(x, z, entry.roads)
      const i = Math.floor(p.x / pitch) - x * side
      const j = Math.floor(p.z / pitch) - z * side
      cost = entry.costs[j * side + i] / 25
    }
    // Allow new river crossings. A bridge already on the map is cheaper
    // to follow, but the planner need not detour around open water.
    return cost > 1.6 && isWater?.(p) ? 1.6 : cost
  }
}
