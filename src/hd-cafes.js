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

// East Bay, in window bay units along the same surveyed elevation as
// hd-frontage. Skip the entrance bays (1, 4, 10), the record shop (6–8)
// and the curb trees at 0.18, 3.69 and 10.70.
const windows = [
  0.66,
  2.26,
  2.74, // Orange Grove
  3.24,
  5.26,
  5.74, // St. Johns Coffee
  9.24,
  11.49, // Low Tide
]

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

export function cafes(w, geo, props) {
  const building = w.scene.userData.blocks?.find(({ ring }) =>
    ring.some(
      ([x, z], i) =>
        x === 798 &&
        z === 2 &&
        ring[(i + 1) % ring.length][0] === 861 &&
        ring[(i + 1) % ring.length][1] === 18,
    ),
  )
  if (!building || !props?.chair || !props.table) return () => {}
  const group = new Group()
  group.name = 'East Bay café terraces'
  group.position.set(798, 0.046, 2)
  group.rotation.y = -Math.atan2(16, 63)
  group.visible = false
  w.scene.add(group)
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
  const pitch = Math.hypot(63, 16) / 12
  windows.forEach((bay, i) => {
    const x = pitch * bay
    // Tuck the seats along the façade. The sidewalk walking line starts
    // 2.45 m out from this wall, and the tabletop ends at about 1.65 m.
    const z = 1.16 + ((i % 3) - 1) * 0.037
    tables.setMatrixAt(i, matrix.makeTranslation(x, 0, z))
    settings.setMatrixAt(i, matrix.makeRotationY((i % 2) * Math.PI + 0.11 * i).setPosition(x, height, z))
    for (const s of [-1, 1]) {
      // The chair model faces +Z. A little variation in angle and pullout
      // avoids a rigid grid while keeping the space between tables clear.
      const turn = Math.sin(i * 3.6 + s) * 0.155
      const pull = 0.755 + Math.cos(i * 2.1 + s) * 0.057
      matrix.makeRotationY((-s * Math.PI) / 2 + turn).setPosition(x + s * pull, 0, z + 0.04 * s)
      seats.setMatrixAt(2 * i + (s + 1) / 2, matrix)
    }
  })
  const { record } = building
  return function update(camera) {
    const eye = camera?.isOrthographicCamera ? w : camera?.position
    group.visible =
      !!eye &&
      (eye.x - 829.5) ** 2 + (eye.z - 10) ** 2 < 140 ** 2 &&
      record.geometry.attributes.position.getY(record.first) >= 0
  }
}
