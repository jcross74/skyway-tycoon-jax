import * as T from 'three'

// A shallow mulch bed with small clumps of arching leaves. Each cluster
// shares a mesh across the banks. Only the closest ones need to be drawn.
function clump(random, low) {
  const points = [],
    colors = [],
    normals = [],
    triangles = []
  const shade = new T.Color()
  function vertex(x, y, z, color, gain = 1, nx = 0, nz = 0) {
    points.push(x, y, z)
    normals.push(nx, Math.sqrt(1 - nx * nx - nz * nz), nz)
    shade.setHex(color).multiplyScalar(gain)
    colors.push(shade.r, shade.g, shade.b)
    return points.length / 3 - 1
  }
  const center = vertex(0, 0.051, 0, 0x311e14)
  const edge = 26
  for (let i = 0; i < edge; i++) {
    const a = (i * Math.PI * 2) / edge
    const r = 1.5 + random() * 0.12
    vertex(Math.sin(a) * r, 0.018, Math.cos(a) * r, 0x805437, 0.6 + 0.72 * random())
    triangles.push(center, i + 1, ((i + 1) % edge) + 1)
  }

  for (let j = 0; j < 8; j++) {
    const a = j * 0.785 + random() * 0.24
    const x = Math.sin(a),
      z = Math.cos(a),
      size = 0.65 + random() * 0.37
    for (let i = 0; i < (low ? 14 : 32); i++) {
      const b = a + i * 2.4,
        c = Math.cos(b),
        s = Math.sin(b)
      const distance = 0.27 + random() * 0.64
      const h = size * (0.74 + random() * 0.54 - 0.32 * distance)
      const reach = distance * size
      const w = 0.018 + random() * 0.034
      const green = [0x62994a, 0xbab855, 0x789541, 0x9cb063, 0x667d32][i % 5]
      const hue = 0.69 + 0.48 * random()
      const blade = (t, y, side, k) =>
        vertex(
          x + s * reach * t + c * side * w,
          y,
          z + c * reach * t - s * side * w,
          green,
          hue * k,
          s * 0.31,
          c * 0.31,
        )
      const root = blade(0.02, 0, 0, 0.17)
      blade(0.38, h * 0.84, -1, 0.81)
      blade(0.38, h * 0.84, 1, 0.82)
      blade(0.65, h, -0.7, 1)
      blade(0.65, h, 0.7, 1)
      blade(1, h * (1 - 0.71 * distance), 0, 1.14)
      triangles.push(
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
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(triangles)
  return geometry
}

export function plantingBeds(scene, sites, low) {
  // Use a private generator to avoid changing the traffic and tree seeds.
  let state = 1117
  const rand = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
  const group = sites
    .filter(({ palm, r }) => palm || (r > 2 && rand() < 0.3))
    .map(({ x, z }) => {
      const size = 0.77 + rand() * 0.25
      const matrix = new T.Matrix4().makeRotationY(rand() * Math.PI * 2)
      matrix.scale(new T.Vector3(size, 0.65 + rand() * 0.61, size)).setPosition(x, 0, z)
      return { x, z, matrix }
    })
  const mesh = new T.InstancedMesh(
    clump(rand, low),
    new T.MeshStandardMaterial({ roughness: 0.85, vertexColors: true, side: T.DoubleSide }),
    group.length,
  )
  mesh.name = 'Riverbank planting beds'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  scene.add(mesh)
  return (x, z) => {
    mesh.count = 0
    for (const item of group) {
      if ((item.x - x) ** 2 + (item.z - z) ** 2 < (low ? 130 : 224) ** 2)
        mesh.setMatrixAt(mesh.count++, item.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
}
