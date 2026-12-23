import * as T from 'three'

// A game landing on the Northbank west of the Orleck. The approach is
// perpendicular to the [613,226]–[729,258] seawall in geo.json. No transfer
// or boat route is implied. Water is y=0 and local +Z points out to the river.
const quay = { x: 650, z: 226 + (37 * 32) / 116, yaw: -Math.atan2(32, 116) }
const steel = 0x778187,
  paint = 0xe0dac8,
  timber = 0x634936,
  rubber = 0x202526

function sizeOf(geometry) {
  if (!geometry.boundingBox) geometry.computeBoundingBox()
  return geometry.boundingBox.getSize(new T.Vector3())
}

export function marina(w, geo, props) {
  // Palm City SM_Bld_Dock_Platform_01 and SM_Bld_Dock_Railing_01
  const deck = props?.dock
  if (!deck?.isBufferGeometry || !w.scene) return () => {}
  const dim = sizeOf(deck)
  if (!(dim.x > 0 && dim.y > 0 && dim.z > 0)) return () => {}
  const root = new T.Group()
  root.name = 'Northbank floating landing'
  root.position.set(quay.x, 0, quay.z)
  root.rotation.y = quay.yaw
  root.visible = false
  // The deck surface is 710 mm above the float base. Its integral edge
  // fittings rise another 125 mm. Rotate each run to keep them off the path.
  const plank = dim.x,
    half = plank / 2,
    top = (dim.y * 0.71) / 0.8351,
    level = 0.78 * top
  const wood = new T.MeshStandardMaterial({ vertexColors: !!deck.attributes.color, roughness: 0.76 })
  const fittings = new T.MeshStandardMaterial({ roughness: 0.54, metalness: 0.17 })
  const bulbs = new T.MeshBasicMaterial()
  const matrix = new T.Object3D()
  const box = new T.BoxGeometry(),
    post = new T.CylinderGeometry(0.5, 0.5, 1, 10)
  const rail = props.rail?.isBufferGeometry ? props.rail : null
  const railSize = rail && sizeOf(rail)
  const batches = new Map()
  function put(
    geometry,
    x,
    y,
    z,
    dx = 1,
    dy = 1,
    dz = 1,
    color = 0xffffff,
    yaw = 0,
    tilt = 0,
    material = fittings,
  ) {
    if (!batches.has(material)) batches.set(material, new Map())
    const group = batches.get(material)
    if (!group.has(geometry)) group.set(geometry, [])
    matrix.position.set(x, y, z)
    matrix.scale.set(dx, dy, dz)
    matrix.rotation.set(0, yaw, tilt, 'YXZ')
    matrix.updateMatrix()
    group.get(geometry).push([matrix.matrix.clone(), color])
  }
  function tile(x, z, turn = 0) {
    put(deck, x, level - top, z, 1, 1, plank / dim.z, 0xffffff, turn, 0, wood)
  }
  function guard(x, y, z, angle, tilt = 0) {
    if (!rail || !railSize.x) return
    put(rail, x, y, z, plank / (railSize.x * Math.cos(tilt)), 1, 1, 0xffffff, angle, tilt, wood)
  }
  function pile(x, z, high = false) {
    const h = high ? 2.69 : 1.73
    put(post, x, (h - 0.51) / 2, z, 0.385, h + 0.51, 0.385, timber)
    put(post, x, 0.15, z, 0.421, 0.36, 0.421, 0x352f24)
    put(post, x, level + 0.07, z, 0.45, 0.22, 0.45, rubber)
    put(post, x, h - 0.15, z, 0.397, 0.18, 0.397, paint)
    put(post, x, h, z, 0.416, 0.13, 0.416, steel)
    if (high) {
      put(post, x, h + 0.18, z, 0.242, 0.24, 0.242, 0xffffff, 0, 0, bulbs)
      put(post, x, h + 0.34, z, 0.36, 0.091, 0.36, rubber)
    }
  }
  // A capped seawall and paved promenade tie the gangway into the bank.
  for (let i = -7; i <= 11; i++) {
    const x = 4 * i
    put(box, x, -0.08, -2.96, 3.99, 0.24, 6, i % 2 ? 0xbaafa0 : 0xb7ad9c)
    if (!i) continue
    put(box, x, -0.1, 0.06, 4, 0.58, 0.44, 0x796f5e)
    put(box, x, 0.2, 0.06, 3.98, 0.12, 0.52, 0xd5c4a6)
    if (i % 3) continue
    put(post, x, 0.69, -0.6, 0.23, 1.29, 0.23, rubber)
    put(post, x, 1.31, -0.6, 0.24, 0.18, 0.24, 0xffffff, 0, 0, bulbs)
    put(post, x, 1.45, -0.6, 0.26, 0.1, 0.26, rubber)
  }
  // The access ramp lands just inland. Two handrails follow its slope.
  const incline = Math.atan2(level - 0.045, 2 * plank)
  put(
    box,
    0,
    (level + 0.045) / 2 - 0.081,
    -plank,
    (2 * plank) / Math.cos(incline),
    0.16,
    plank,
    steel,
    -Math.PI / 2,
    incline,
  )
  for (const side of [-1, 1]) {
    const edge = side * (half - (railSize?.z ?? 0.22) * 0.58)
    for (let i = 0; i < 2; i++)
      guard(edge, 0.045 + ((i + 0.5) * (level - 0.045)) / 2, (i - 1.5) * plank, -Math.PI / 2, incline)
    for (let i = 0; i < 5; i++) guard(edge, level, (i + 0.5) * plank, -Math.PI / 2)
    for (const z of [1, 4.55]) pile(side * (half + 0.217), z * plank, z > 4)
  }
  for (let i = 0; i < 5; i++) tile(0, (i + 0.5) * plank)
  // The guard opens at the gangway. Berth faces stay clear for boarding.
  for (let i = -8; i <= 8; i++) {
    tile(i * plank, 5.5 * plank, Math.PI / 2)
    if (i) guard(i * plank, level, 5 * plank + 0.13, 0)
  }
  for (const offset of [-8, -3, 3, 8]) {
    const x = offset * plank
    const steps = Math.abs(offset) === 8 ? 6 : 4
    for (let i = 0; i < steps; i++) tile(x, (6.5 + i) * plank)
    const end = (steps + 6) * plank
    pile(x, 5 * plank - 0.23, true)
    pile(x, end + 0.23, steps === 6)
    for (const side of [-1, 1]) {
      put(
        box,
        x + side * (half + 0.047),
        (level + 0.09) * 0.5,
        end - steps * half,
        0.103,
        0.22,
        steps * plank - 0.18,
        rubber,
      )
      for (const z of [7.08 * plank, end - 0.87]) {
        const cx = x + side * (half - 0.26)
        put(box, cx, level + 0.043, z, 0.165, 0.086, 0.52, steel)
        put(box, cx, level + 0.145, z, 0.11, 0.18, 0.192, rubber)
        put(box, cx, level + 0.236, z, 0.125, 0.078, 0.55, steel)
      }
    }
  }
  for (const [material, group] of batches)
    for (const [geometry, instances] of group) {
      const mesh = new T.InstancedMesh(geometry, material, instances.length)
      mesh.name =
        geometry === deck ? 'Floating platforms' : geometry === rail ? 'Dock railing' : 'Dock fittings'
      mesh.castShadow = mesh.receiveShadow = material !== bulbs
      const tint = new T.Color()
      instances.forEach(([pose, color], i) => {
        mesh.setMatrixAt(i, pose)
        mesh.setColorAt(i, tint.setHex(color))
      })
      root.add(mesh)
    }
  w.scene.add(root)
  return (camera) => {
    root.visible = !!camera
    const night = w.scene.userData.windowLight?.value ?? 0
    bulbs.color.setRGB(0.65 + 3.4 * night, 0.57 + 2.5 * night, 0.48 + 1.46 * night)
  }
}
