import { terrainBounds } from './mapExtent.js'

// Projected metres at the fixed camera angle. Keep these dimensions independent
// of texture resolution so rotations and zoom never change tile boundaries.
export const rotation = -0.65,
  pitch = 0.56
export const tileWidth = 4000,
  tileHeight = 2720
const co = Math.cos(rotation),
  si = Math.sin(rotation),
  st = Math.sin(pitch)
const { minX, minZ, maxX, maxZ } = terrainBounds

// Find the projected rectangle, then reject tiles fully outside the terrain on
// either ground axis. This skips empty corners of the rotated city.
function mapGrid() {
  const corners = [minX, maxX].flatMap((x) =>
    [minZ, maxZ].map((z) => ({
      col: Math.floor((co * x - si * z) / tileWidth + 0.5),
      row: Math.floor((st * (si * x + co * z)) / tileHeight + 0.5),
    })),
  )
  const firstCol = Math.min(...corners.map((p) => p.col)),
    lastCol = Math.max(...corners.map((p) => p.col))
  const firstRow = Math.min(...corners.map((p) => p.row)),
    lastRow = Math.max(...corners.map((p) => p.row))
  const halfX = (Math.abs(co) * tileWidth + (Math.abs(si) * tileHeight) / st) / 2
  const halfZ = (Math.abs(si) * tileWidth + (Math.abs(co) * tileHeight) / st) / 2
  const tiles = []
  let next = 25
  for (let row = firstRow; row <= lastRow; row++) {
    for (let col = firstCol; col <= lastCol; col++) {
      const u = col * tileWidth,
        v = (row * tileHeight) / st
      const x = u * co + v * si,
        z = -u * si + v * co
      const ring = Math.max(Math.abs(row), Math.abs(col))
      if (ring > 2 && (x + halfX < minX || x - halfX > maxX || z + halfZ < minZ || z - halfZ > maxZ)) continue
      // The original five-by-five grid keeps its asset names, including city-12.
      const id = ring <= 2 ? (row + 2) * 5 + col + 2 : next++
      const pixels = [4000, 2700, 1600][ring] ?? 1050
      const cover = [4800, 1600, 1050][ring] ?? 700
      tiles.push({ id, col, row, x, z, pixels, cover, ring })
    }
  }
  tiles.sort((a, b) => a.ring - b.ring || a.id - b.id)
  const overview = {
    firstCol,
    firstRow,
    cols: lastCol - firstCol + 1,
    rows: lastRow - firstRow + 1,
    pixels: 400,
  }
  return { tiles, overview }
}
export const { tiles, overview } = mapGrid()

// Six overlapping close-ups follow the east-west corridor from Arlington
// through Regency. In this view downtown's street grid runs diagonally.
export const eastTiles = Array.from({ length: 6 }, (_, i) => {
  const u = 3980 + 1100 * i
  const v = (st * (si * u - 200)) / co
  return {
    id: 'detail-' + (i < 3 ? 'arlington-' : 'regency-') + (i % 3),
    x: u - 670,
    y: v - 920,
    width: 1340,
    height: 1840,
    scale: 1.2,
    minScale: 0.82,
  }
})
