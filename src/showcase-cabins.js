import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export async function loadCars() {
  const loader = new GLTFLoader()
  const [{ scene }, drivers] = await Promise.all([
    loader.loadAsync('/acosta-cars.glb'),
    loader.loadAsync('/acosta-drivers.glb').catch(() => null),
  ])
  if (drivers) scene.add(drivers.scene)
  return scene
}

// The tops of the A pillars define the driving position. Fit the seats and
// dash to the greenhouse dimensions exported with each body in Blender.
export function cabinGeometry({ cabin, width, height, belt, name }, occupant) {
  const [back, , post, screen] = cabin
  const seat = post - (name === 'PickupPaint' ? 0.27 : 0.07)
  const driver = -width * 0.205
  const trim = 0x15191e,
    fabric = 0x303439
  const parts = []
  const color = new T.Color()
  const sphere = new T.SphereGeometry(1, 10, 7)
  const box = new T.BoxGeometry(2, 2, 2)
  function part(g, tint, x, y, z, a, b, c, tilt = 0) {
    const geom = g.clone().scale(a, b, c).rotateZ(tilt).translate(x, y, z)
    geom.deleteAttribute('uv')
    const colors = new Float32Array(3 * geom.attributes.position.count)
    color.setHex(tint)
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i)
    geom.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(geom)
  }
  // Rear parcel shelf, dashboard, head restraints and interior mirror
  part(box, trim, (back + screen) / 2, belt - 0.083, 0, (screen - back) / 2, 0.067, width * 0.408)
  part(box, 0x282d31, screen - 0.224, belt - 0.027, 0, 0.225, 0.061, width * 0.39, 0.057)
  for (const side of [-1, 1]) {
    const z = driver * side
    part(sphere, fabric, seat - 0.104, height - 0.558, z, 0.101, 0.356, 0.256, 0.17)
    part(sphere, trim, seat - 0.166, height - 0.281, z, 0.089, 0.139, 0.148, 0.12)
    part(sphere, trim, Math.max(seat - 1, back + 0.175), belt + 0.038, z, 0.095, 0.126, 0.16)
  }
  part(box, trim, post + 0.1, height - 0.147, 0, 0.016, 0.033, 0.112)
  part(box, trim, post + 0.105, height - 0.095, 0, 0.011, 0.035, 0.012)
  const steering = new T.TorusGeometry(0.171, 0.016, 5, 18).rotateY(Math.PI / 2)
  part(steering, trim, seat + 0.51, belt + 0.053, driver, 1, 1, 1, -0.36)
  // The baked driver shares this interior's draw, including its visibility
  // rules for parked and distant cars. Keep the source mesh reusable.
  if (occupant) {
    const body = occupant.geometry.clone()
    body.translate(seat, 0, driver)
    body.computeVertexNormals()
    const rgb = body.attributes.color
    const colors = new T.Float32BufferAttribute(new Float32Array(3 * rgb.count), 3)
    for (let i = 0; i < rgb.count; i++) colors.setXYZ(i, rgb.getX(i), rgb.getY(i), rgb.getZ(i))
    body.setAttribute('color', colors)
    parts.push(body)
  }
  return mergeGeometries(parts)
}
