import * as T from 'three'

// One four-metre sample, shared across the block. Bond lines are in the
// mipmaps so they disappear cleanly as the camera pulls above the street.
export function courses(brick) {
  const tile = document.createElement('canvas')
  const ctx = tile.getContext('2d')
  tile.width = tile.height = 512
  const rows = brick ? 48 : 8,
    cols = brick ? 16 : 4
  const w = 512 / cols,
    h = 512 / rows,
    gap = brick ? 1.32 : 1
  let seed = 946
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  ctx.fillStyle = brick ? '#cac5b8' : '#9b9b99'
  ctx.fillRect(0, 0, 512, 512)
  for (let row = 0; row < rows; row++)
    for (let j = -1; j < cols; j++) {
      const start = w * (j + (brick && row % 2 === 0 ? 0.5 : 0))
      const value = brick ? 166 + 85 * random() : 213 + 32 * random()
      ctx.fillStyle = 'rgb(' + value + ' ' + value + ' ' + value + ')'
      ctx.fillRect(start + gap / 2, row * h + gap / 2, w - gap, h - gap)
      ctx.fillStyle = '#0002'
      ctx.fillRect(start + gap / 2, row * h + gap / 2, w - gap, 0.7)
    }
  const pixels = ctx.getImageData(0, 0, 512, 512)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const noise = (random() - 0.5) * (brick ? 50 : 35)
    for (let c = 0; c < 3; c++) pixels.data[i + c] += noise
  }
  ctx.putImageData(pixels, 0, 0)
  const texture = new T.CanvasTexture(tile)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.anisotropy = 4
  return new T.MeshStandardMaterial({
    name: brick ? 'Running bond' : 'Stone veneer',
    map: texture,
    bumpMap: texture,
    bumpScale: brick ? 0.018 : 0.008,
    roughness: 0.85,
    vertexColors: true,
    userData: { pitch: 4 },
  })
}
