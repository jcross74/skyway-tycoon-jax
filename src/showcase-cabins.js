import * as T from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function fleetLoader() {
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
}

export async function loadCars() {
  const loader = fleetLoader()
  const [{ scene }, drivers] = await Promise.all([
    loader.loadAsync('/acosta-cars.glb'),
    loader.loadAsync('/acosta-drivers.glb').catch(() => null),
  ])
  if (drivers) scene.add(drivers.scene)
  return scene
}

// Seat shells, dashboards and steering wheels already belong to the source
// vehicles. Only the driver and mirror disappear on unoccupied parked cars.
export function cabinGeometry({ cabin, height, seat }, occupant) {
  const mirror = new T.BoxGeometry(0.034, 0.066, 0.216).translate(cabin[2] + 0.08, height - 0.148, 0)
  mirror.deleteAttribute('uv')
  const tint = new Float32Array(mirror.attributes.position.count * 3).fill(0.026)
  mirror.setAttribute('color', new T.BufferAttribute(tint, 3))
  if (!occupant) return mirror
  const body = occupant.geometry.clone()
  const [headrest, left, crown] = seat
  body.computeBoundingBox()
  body.translate(headrest + 0.15, crown - body.boundingBox.max.y, -left)
  body.computeVertexNormals()
  const rgb = body.attributes.color
  const colors = new T.Float32BufferAttribute(new Float32Array(3 * rgb.count), 3)
  for (let i = 0; i < rgb.count; i++) colors.setXYZ(i, rgb.getX(i), rgb.getY(i), rgb.getZ(i))
  body.setAttribute('color', colors)
  return mergeGeometries([mirror, body])
}
