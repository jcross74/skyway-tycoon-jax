import { roadSurvey } from './road-cost.js'

// Streets have round ends and joins, including at bridge transitions. Work
// in metres against the finite segment, not a sample of the road-cost raster.
export function supportSite(roads, buildings, isWater) {
  const at = roadSurvey(roads)
  function clearTile(cx, cz, x, z, radius) {
    const tile = at(cx, cz)
    if (!tile) return true
    for (const { a, b, width } of tile.roads) {
      const dx = b[0] - a[0], dz = b[1] - a[1]
      const u = x - a[0], v = z - a[1]
      const t = Math.max(0, Math.min(1, (u * dx + v * dz) / (dx * dx + dz * dz || 1)))
      // Allow for the painted curb, including on a diagonal or at a corner.
      if ((u - dx * t) ** 2 + (v - dz * t) ** 2 <= (width / 2 + 1.25 + radius) ** 2) return false
    }
    return true
  }
  function roadClear(x, z, radius = 0) {
    // Every segment has 32 m padding in the shared index. Larger checks,
    // such as an entire station apron, may need neighboring cells.
    if (radius <= 18) return clearTile(x, z, x, z, radius)
    const r = radius + 14, size = at.tileSize
    for (let i = Math.floor((x - r) / size); i <= Math.floor((x + r) / size); i++)
      for (let j = Math.floor((z - r) / size); j <= Math.floor((z + r) / size); j++)
        if (!clearTile(i * size, j * size, x, z, radius)) return false
    return true
  }
  const clear = (x, z, radius = 0) =>
    roadClear(x, z, radius) && !buildings?.occupied(x, z, radius)
  clear.roadClear = roadClear
  clear.beamClear = (a, b) => !buildings?.blocked(a, b, 2.5, 2.5)
  clear.isWater = isWater
  return clear
}
