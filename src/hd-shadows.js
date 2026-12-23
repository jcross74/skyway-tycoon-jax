import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// The large city shadow stays cached. A second, small depth-only pass follows
// the moving coaches and passengers. It uses the current walking pose and
// an inset shell per coach, without re-rendering the city or the train interior.
export function movingShadows(w) {
  const resolution = 1024
  const depth = new T.DepthTexture(resolution, resolution)
  depth.compareFunction = T.LessEqualCompare
  depth.minFilter = depth.magFilter = T.LinearFilter
  const target = new T.WebGLRenderTarget(resolution, resolution, { depthTexture: depth, format: T.RedFormat })
  const scene = new T.Scene(),
    light = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 400)
  const mask = new T.MeshBasicMaterial({ colorWrite: false, side: T.BackSide })
  const shell = new RoundedBoxGeometry(27.9, 6.97, 7.13, 2, 0.94).translate(0, 4.35, 0)
  const objects = [],
    skins = []
  const centre = new T.Vector3(),
    sun = new T.Vector3(),
    point = new T.Vector3()
  const uniforms = {
    movingDepth: { value: depth },
    movingClip: { value: new T.Matrix4() },
    movingSun: { value: 0 },
  }
  function update(camera) {
    // A direct link may enter at night, with no daylight casters yet.
    // WebGL validates shadow samplers even when a uniform skips the branch.
    w.renderer.initRenderTarget(target)
    uniforms.movingSun.value = 0
    if (w.sun.intensity < 0.55 || (!camera.isPerspectiveCamera && w.scale < 6)) return
    const span =
      w.follow === 'river'
        ? 114
        : camera.isPerspectiveCamera
          ? 56
          : Math.min(132, Math.max(47, (w.w / w.scale) * 0.57))
    if (camera.isPerspectiveCamera) {
      camera.getWorldDirection(centre)
      const ahead =
        w.follow === 'river'
          ? Math.min(190, Math.hypot(camera.position.x - w.x, camera.position.z - w.z))
          : w.follow === 'train'
            ? 44
            : 21
      centre.multiplyScalar(ahead).add(camera.position)
    } else centre.set(w.x, 14, w.z)
    let count = 0,
      moving = 0
    function cast(geometry, object, margin) {
      point.setFromMatrixPosition(object.matrixWorld)
      if (point.distanceToSquared(centre) > (span + margin) ** 2) return
      const pool = object.isSkinnedMesh ? skins : objects
      const index = object.isSkinnedMesh ? moving++ : count++
      let item = pool[index]
      if (!item) {
        item = object.isSkinnedMesh ? new T.SkinnedMesh(geometry, mask) : new T.Mesh(geometry, mask)
        item.frustumCulled = false
        item.matrixAutoUpdate = false
        pool.push(item)
        scene.add(item)
      }
      if (object.isSkinnedMesh) {
        item.bindMode = T.DetachedBindMode
        item.skeleton = object.skeleton
      }
      item.geometry = geometry
      item.matrix.copy(object.matrixWorld)
      item.matrixWorldNeedsUpdate = true
      item.visible = true
    }
    for (const train of w.trains)
      if (train.model.visible) {
        for (const car of train.cars)
          if (car.visible && car.children[0]?.visible === false) cast(shell, car, 19)
      }
    for (const actor of w.scene.userData.hdFootTraffic ?? []) {
      // Ground contact is instanced for the entire crowd. Limit the
      // second pass to the people nearest the camera.
      if (count + moving >= 44) break
      if (actor.visible) cast(actor.geometry, actor, 2)
    }
    if (!count && !moving) return
    for (let i = count; i < objects.length; i++) objects[i].visible = false
    for (let i = moving; i < skins.length; i++) skins[i].visible = false
    sun.copy(w.scene.userData.hdSunDirection)
    light.position.copy(centre).addScaledVector(sun, 200)
    light.lookAt(centre)
    light.left = light.bottom = -span
    light.right = light.top = span
    light.updateProjectionMatrix()
    light.updateMatrixWorld()
    // Snap projected world space to texel centres for a steady edge while following.
    point
      .set(0, 0, 0)
      .project(light)
      .multiplyScalar(resolution / 2)
    light.projectionMatrix.elements[12] += ((Math.round(point.x) - point.x) * 2) / resolution
    light.projectionMatrix.elements[13] += ((Math.round(point.y) - point.y) * 2) / resolution
    light.projectionMatrixInverse.copy(light.projectionMatrix).invert()
    uniforms.movingClip.value
      .multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse)
      .multiply(camera.matrixWorld)
      .multiply(camera.projectionMatrixInverse)
    uniforms.movingSun.value = Math.min(0.65, w.sun.intensity * 0.16)
    w.renderer.setRenderTarget(target)
    w.renderer.render(scene, light)
  }
  return { uniforms, update }
}
