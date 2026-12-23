import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { grass, stone } from './hd-verge-mesh.js'

// KayKit Forest Nature Pack, Kay Lousberg (CC0). Match the broad leaves
// and partly buried stones to the local sand, mulch and foliage.
function accent(source, x, z, yaw, size, colour) {
  const geometry = new T.BufferGeometry()
  const position = new T.Float32BufferAttribute(source.positions, 3)
  geometry.setAttribute('position', position)
  geometry.setIndex(source.indices)
  geometry.computeVertexNormals()
  const colors = [],
    tint = new T.Color()
  for (let i = 0; i < position.count; i++) {
    const height = position.getY(i)
    const light = source === stone ? 0.74 + height * 0.65 : 0.43 + height * 1.45
    colors.push(...tint.setHex(colour).multiplyScalar(light).toArray())
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return geometry
    .scale(size, size * (source === stone ? 0.73 : 1.1), size)
    .rotateY(yaw)
    .translate(x, 0.064, z)
}

// Loose, overlapping sprays of flax lily and saw palmetto along the verge.
// Ringed blades bend above the mulch and darken as they meet at the roots.
export function verge() {
  const positions = [],
    normals = [],
    colors = [],
    indices = []
  const color = new T.Color()
  let seed = 7602
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  function vertex(x, y, z, nx, nz, tint, gain) {
    positions.push(x, y, z)
    normals.push(nx, Math.sqrt(1 - nx * nx - nz * nz), nz)
    color.setHex(tint).multiplyScalar(gain)
    colors.push(color.r, color.g, color.b)
    return positions.length / 3 - 1
  }
  const center = vertex(0, 0.135, 0, 0, 0, 0x3e2e1f, 0.72)
  for (let i = 0; i < 27; i++) {
    const a = (2 * Math.PI * i) / 27
    const rim = vertex(
      (3.18 + random() * 0.31) * Math.sin(a),
      0.028,
      (0.99 + random() * 0.49) * Math.cos(a),
      0,
      0,
      0x604838,
      0.64 + random() * 0.62,
    )
    indices.push(center, rim, rim === 27 ? 1 : rim + 1)
  }
  for (let i = 0; i < 13; i++) {
    const x = (i - 6) * 0.452,
      z = ((i % 2) * 2 - 1) * (0.32 + random() * 0.22)
    const size = (0.71 + random() * 0.74) * (i % 2 ? 0.68 : 1)
    for (let j = 0; j < 12; j++) {
      const a = j * 2.4 + random() * 0.62
      const dx = Math.sin(a),
        dz = Math.cos(a)
      const length = size * (0.46 + random() * 0.37)
      const h = size * (0.49 + random() * 0.44)
      const width = 0.026 + 0.049 * random()
      const tint = [0x6e9637, 0x37602f, 0x48753c, 0x8d9f43, 0x5e7d3d, 0x8b9c54][j % 6]
      const point = (u, v, w, gain) =>
        vertex(
          x + dx * u * length + dz * w * width,
          0.09 + h * v,
          z + dz * u * length - dx * w * width,
          dx * 0.42,
          dz * 0.42,
          tint,
          gain,
        )
      const root = point(0.03, 0, 0, 0.23)
      point(0.32, 0.82, -1, 0.76)
      point(0.32, 0.82, 1, 0.89)
      point(0.62, 1, -0.73, 1)
      point(0.62, 1, 0.73, 1.08)
      point(1, 0.52 + 0.42 * random(), 0, 1.24)
      indices.push(
        root,
        root + 1,
        root + 2,
        root + 1,
        root + 3,
        root + 2,
        root + 2,
        root + 3,
        root + 4,
        root + 3,
        root + 5,
        root + 4,
      )
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return mergeGeometries([
    geometry,
    accent(grass, -1.65, 0.85, 1.13, 1.18, 0x75924e),
    accent(grass, 0.73, 0.89, 2.84, 0.96, 0x658743),
    accent(grass, 2.51, -0.55, -0.85, 1.24, 0x71994f),
    accent(stone, -2.63, -0.56, 0.33, 0.84, 0x95866f),
    accent(stone, 1.42, 0.9, 2.28, 1.13, 0xb4a081),
  ])
}
