import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three'

const aggregates = new WeakMap()
export function aggregateFor(scene) {
  if (!aggregates.has(scene)) aggregates.set(scene, asphaltTile())
  return aggregates.get(scene)
}

// One tile sampled at three physical scales. Mips filter the aggregate,
// old tar seams and oil spots down to their average coverage on the horizon.
export function asphaltTile() {
  const size = 512,
    mask = size - 1
  const data = new Uint8Array(size * size * 4)
  let seed = 173
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < data.length; i += 4) {
    const stone = random()
    data[i] = stone < 0.038 ? 6 : stone > 0.965 ? 246 : 60 + 132 * random()
  }

  // Weathering on the coarse channel is periodic at every octave. Linear
  // interpolation between grid rows avoids a noise loop in the shader.
  for (const [grid, weight] of [
    [4, 90],
    [8, 60],
    [16, 40],
    [32, 28],
    [64, 20],
    [128, 14],
  ]) {
    const values = Float32Array.from({ length: grid * grid }, random)
    const line = new Float32Array(grid)
    for (let y = 0; y < size; y++) {
      const v = (y * grid) / size,
        row = Math.floor(v),
        t = v - row
      for (let i = 0; i < grid; i++)
        line[i] = weight * ((1 - t) * values[row * grid + i] + t * values[((row + 1) % grid) * grid + i])
      for (let x = 0; x < size; x++) {
        const u = (x * grid) / size,
          col = Math.floor(u),
          s = u - col
        data[(y * size + x) * 4 + 1] += (1 - s) * line[col] + s * line[(col + 1) % grid]
      }
    }
  }

  function dab(x, y, radius, channel, opacity) {
    for (let j = Math.floor(y - radius); j <= y + radius; j++)
      for (let i = Math.floor(x - radius); i <= x + radius; i++) {
        const value = 1 - ((i - x) ** 2 + (j - y) ** 2) / (radius * radius)
        if (value <= 0) continue
        const index = ((j & mask) * size + (i & mask)) * 4 + channel
        data[index] = Math.max(data[index], opacity * value)
      }
  }
  function joint(x, y, angle, length, branch) {
    let direction = angle
    for (let i = 0; i < length; i++) {
      direction += (random() - 0.5) * 0.84 + (angle - direction) * 0.11
      if (!branch && random() < 0.013)
        joint(x, y, direction + (random() < 0.5 ? 1 : -1), 8 + random() * 48, true)
      dab(x, y, branch ? 0.85 : 1.06, 2, 110 + 145 * random())
      x += Math.cos(direction) * 0.68
      y += Math.sin(direction) * 0.68
    }
  }
  for (let i = 0; i < 11; i++)
    joint(random() * size, random() * size, random() * 6.28, 68 + random() * 270, false)
  for (let i = 0; i < 80; i++) {
    const x = random() * size,
      y = random() * size,
      r = 1.7 + random() ** 3 * 12
    for (let k = 0; k < 12; k++)
      dab(x + (random() - 0.5) * r, y + (random() - 0.5) * r, 0.7 + random() * r, 3, 100 + 145 * random())
  }
  const tile = new DataTexture(data, size, size)
  tile.name = 'Jacksonville paving aggregate'
  tile.wrapS = tile.wrapT = RepeatWrapping
  tile.generateMipmaps = true
  tile.minFilter = LinearMipmapLinearFilter
  tile.magFilter = LinearFilter
  tile.anisotropy = 4
  tile.needsUpdate = true
  return tile
}
