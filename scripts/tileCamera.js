import { rotation, pitch, tileWidth, tileHeight } from '../src/mapTiles.js'

// Baked color and occlusion passes must frame exactly the same rectangle.
// Use the camera directly because border tiles extend past the playable area.
export function frameTile(world, { x, z, ring }, width) {
  const { camera, renderer, sun } = world
  const height = (width * tileHeight) / tileWidth
  const canvas = renderer.domElement
  if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
  const radius = 11000 * Math.cos(pitch)
  camera.position.set(
    x + Math.sin(rotation) * radius,
    11000 * Math.sin(pitch),
    z + Math.cos(rotation) * radius,
  )
  camera.lookAt(x, 0, z)
  Object.assign(camera, {
    left: -tileWidth / 2,
    right: tileWidth / 2,
    top: tileHeight / 2,
    bottom: -tileHeight / 2,
  })
  camera.updateProjectionMatrix()
  if (renderer.shadowMap.enabled) {
    const resolution = ring < 2 ? 4096 : ring === 2 ? 2048 : 1024
    if (sun.shadow.mapSize.x !== resolution) {
      sun.shadow.map?.dispose()
      sun.shadow.map = null
      sun.shadow.mapSize.set(resolution, resolution)
    }
    sun.position.set(x - 4080, 5280, z + 3360)
    sun.target.position.set(x, 0, z)
    Object.assign(sun.shadow.camera, { left: -3250, right: 3250, top: 3250, bottom: -3250 })
    sun.shadow.camera.updateProjectionMatrix()
    renderer.shadowMap.needsUpdate = true
  }
  renderer.render(world.scene, camera)
  if (renderer.getContext().isContextLost()) throw Error('WebGL context lost during tile render')
  return canvas
}
