// Projected metres relative to the city origin. The margin beyond the build
// area keeps the edge of the terrain out of view while placing track.
export const terrainBounds = { minX: -28200, maxX: 28800, minZ: -24600, maxZ: 15600 }
export const metroBounds = { minX: -10000, maxX: 15800, minZ: -13800, maxZ: 12500 }
export const buildBounds = { minX: -26100, maxX: 27100, minZ: -22900, maxZ: metroBounds.maxZ }

// The compatible and WebGL views must agree on water-crossing prices. Draw
// six-metre cells in bands to avoid two full-size RGBA buffers, retaining
// one bit per cell for fast terrain queries during track construction.
export function waterAt(polygons) {
  const { minX, maxX, minZ, maxZ } = terrainBounds
  const cell = 6,
    band = 256
  const width = (maxX - minX) / cell,
    height = (maxZ - minZ) / cell
  const water = new Uint8Array(Math.ceil((width * height) / 8))
  const shapes = polygons.map((polygon) => {
    const path = new Path2D()
    let north = Infinity,
      south = -Infinity
    for (const ring of polygon) {
      path.moveTo(...ring[0])
      for (const [x, z] of ring) {
        north = Math.min(north, z)
        south = Math.max(south, z)
        path.lineTo(x, z)
      }
      path.closePath()
    }
    return { path, north, south }
  })
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = band
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  for (let row = 0; row < height; row += band) {
    const top = minZ + row * cell
    ctx.resetTransform()
    ctx.clearRect(0, 0, width, band)
    ctx.scale(1 / cell, 1 / cell)
    ctx.translate(-minX, -top)
    for (const { path, north, south } of shapes) {
      if (south >= top && north < top + band * cell) ctx.fill(path, 'evenodd')
    }
    const pixels = ctx.getImageData(0, 0, width, Math.min(band, height - row)).data
    for (let i = 3, j = row * width; i < pixels.length; i += 4, j++) {
      if (pixels[i] > 128) water[j >> 3] |= 1 << (j & 7)
    }
  }
  return (x, z) => {
    if (x < minX || z < minZ || x >= maxX || z >= maxZ) return false
    const i = Math.floor((z - minZ) / cell) * width + Math.floor((x - minX) / cell)
    return !!(water[i >> 3] & (1 << (i & 7)))
  }
}
