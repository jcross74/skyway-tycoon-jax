import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Vector3,
} from 'three'
import { profiles } from './city-traffic-map.js'

// Keep each lot in a local batch so that viewing downtown does not submit
// hundreds of parked cars at the beaches, airport and suburban landmarks.
export function parkingOverview(scene, cars) {
  if (!cars.length) return
  const vertices = [],
    colors = []
  const ring = (half, y, width, corner) => [
    [-half + corner, y, -width],
    [half - corner, y, -width],
    [half, y, -width + corner],
    [half, y, width - corner],
    [half - corner, y, width],
    [-half + corner, y, width],
    [-half, y, width - corner],
    [-half, y, -width + corner],
  ]
  function triangle(a, b, c, shade) {
    vertices.push(...a, ...b, ...c)
    for (let i = 0; i < 9; i++) colors.push(shade)
  }
  function band(a, b, shade) {
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      triangle(a[i], b[i], b[j], shade)
      triangle(a[i], b[j], a[j], shade)
    }
  }
  const foot = ring(0.5, 0.045, 0.5, 0.06),
    edge = ring(0.5, 0.59, 0.5, 0.06)
  const belt = ring(0.365, 0.61, 0.42, 0.05),
    roof = ring(0.215, 1, 0.37, 0.055)
  band(foot, edge, 0.84)
  band(edge, belt, 1)
  band(belt, roof, 0.13)
  for (let j = 2; j < 8; j++) triangle(roof[0], roof[j], roof[j - 1], 1)
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  g.setAttribute('color', new Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  const size = new Vector3(),
    pose = new Matrix4(),
    tint = new Color()
  const lots = new Group()
  lots.name = 'Parking lots'
  const material = new MeshLambertMaterial({ vertexColors: true })
  const cells = new Map()
  for (const car of cars) {
    const cell = Math.round(car.x / 800) + ',' + Math.round(car.z / 800)
    if (!cells.has(cell)) cells.set(cell, [])
    cells.get(cell).push(car)
  }
  for (const carsInCell of cells.values()) {
    const mesh = new InstancedMesh(g, material, carsInCell.length)
    mesh.receiveShadow = true
    carsInCell.forEach(({ x, y, z, yaw, color, family, scale = 1 }, i) => {
      const [length, width, height] = profiles[family]
      size.set(length, height, width).multiplyScalar(scale)
      mesh.setMatrixAt(i, pose.makeRotationY(yaw).scale(size).setPosition(x, y, z))
      mesh.setColorAt(i, tint.setHex(color))
    })
    mesh.computeBoundingSphere()
    lots.add(mesh)
  }
  scene.add(lots)
  return lots
}
