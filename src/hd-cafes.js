import {
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  SphereGeometry,
  TorusGeometry,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

import { churchwell, edgeMatches } from './bay-parcels.js'

// 301 E Bay, west half of the Churchwell façade. Three pairs of seats
// clear the tree at 2 m, the recessed entrance and the lofts next door.
const windows = [4.9, 10.98, 13.8]

// One small shared mesh. Cup handles point out toward the diners. Place
// the terracotta pots in the center to keep the sightline across the table.
function centerpiece() {
  const parts = []
  function add(shape, tint, x, y, z) {
    const color = new Color(tint)
    const colors = new Float32BufferAttribute(new Float32Array(shape.attributes.position.count * 3), 3)
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, color.r, color.g, color.b)
    shape.deleteAttribute('uv')
    shape.setAttribute('color', colors)
    parts.push(shape.translate(x, y, z))
  }
  add(new CylinderGeometry(0.096, 0.065, 0.135, 10), 0xc1623f, 0, 0.068, -0.13)
  add(new CylinderGeometry(0.105, 0.105, 0.023, 10), 0xe7925b, 0, 0.126, -0.13)
  add(new CylinderGeometry(0.089, 0.089, 0.006, 10), 0x473225, 0, 0.138, -0.13)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4
    const leaf = new SphereGeometry(1, 5, 3).scale(0.034, 0.098, 0.018)
    leaf.rotateX(0.18 + i * 0.136).rotateY(a)
    add(leaf, [0x52824f, 0x849b43, 0x43653f][i % 3], 0.06 * Math.sin(a), 0.21, -0.13 + 0.06 * Math.cos(a))
  }
  for (const s of [-1, 1]) {
    const x = 0.252 * s,
      z = 0.1 + 0.071 * s
    add(new CylinderGeometry(0.09, 0.062, 0.017, 12), 0xe8d8bd, x, 0.009, z)
    add(new CylinderGeometry(0.053, 0.036, 0.077, 12), 0xfff4df, x, 0.056, z)
    add(new TorusGeometry(0.025, 0.008, 4, 9), 0xfff4df, x + 0.056 * s, 0.059, z)
    add(new CylinderGeometry(0.045, 0.045, 0.002, 12), 0x55301f, x, 0.095, z)
  }
  return mergeGeometries(parts)
}

// The two graphics modes share one survey, including the tucked-in chairs
// and the position and rotation of each place setting.
export function cafeTerrace(w) {
  const { start, end } = churchwell
  const building = w.scene.userData.blocks?.find(({ ring }) =>
    ring.some((a, i) => {
      const b = ring[(i + 1) % ring.length]
      return edgeMatches(churchwell, a, b) || edgeMatches(churchwell, b, a)
    }),
  )
  if (!building) return
  const layout = windows.map((x, i) => {
    // The walking line starts 2.45 m out from the wall. The tabletop
    // ends at about 1.65 m. Pull chairs out along the façade, facing +Z.
    const z = 1.16 + ((i % 3) - 1) * 0.037
    const chairs = [-1, 1].map(s => {
      const turn = Math.sin(i * 3.6 + s) * 0.155
      const pull = 0.755 + Math.cos(i * 2.1 + s) * 0.057
      return { x: x + s * pull, z: z + 0.04 * s, yaw: (-s * Math.PI) / 2 + turn }
    })
    return { x, z, yaw: (i % 2) * Math.PI + 0.11 * i, chairs }
  })
  function place(object) {
    object.position.set(start[0], 0.046, start[1])
    object.rotation.y = -Math.atan2(end[1] - start[1], end[0] - start[0])
    object.visible = false
    w.scene.add(object)
  }
  function visible(camera) {
    const eye = camera?.isOrthographicCamera ? w : camera?.position
    const { record } = building
    return !!eye &&
      (eye.x - start[0] - 8) ** 2 + (eye.z - start[1] - 2) ** 2 < 140 ** 2 &&
      record.geometry.attributes.position.getY(record.first) >= 0
  }
  return { layout, place, visible }
}

export function cafes(w, geo, props) {
  const terrace = cafeTerrace(w)
  if (!terrace || !props?.chair || !props.table) return () => {}
  const group = new Group()
  group.name = 'East Bay café terraces'
  terrace.place(group)
  const material = new MeshLambertMaterial({ vertexColors: true })
  function batch(name, geometry, count) {
    const mesh = new InstancedMesh(geometry, material, count)
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  const tables = batch('Tables', props.table, windows.length)
  const seats = batch('Seats', props.chair, 2 * windows.length)
  const settings = batch('Espresso and succulents', centerpiece(), windows.length)
  if (!props.table.boundingBox) props.table.computeBoundingBox()
  const height = props.table.boundingBox.max.y
  const matrix = new Matrix4()
  terrace.layout.forEach(({ x, z, yaw, chairs }, i) => {
    tables.setMatrixAt(i, matrix.makeTranslation(x, 0, z))
    settings.setMatrixAt(i, matrix.makeRotationY(yaw).setPosition(x, height, z))
    chairs.forEach((chair, j) => {
      matrix.makeRotationY(chair.yaw).setPosition(chair.x, 0, chair.z)
      seats.setMatrixAt(2 * i + j, matrix)
    })
  })
  return function update(camera) {
    group.visible = terrace.visible(camera)
  }
}
