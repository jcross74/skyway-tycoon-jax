import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { daylightDirection, keyStrength, moonDirection } from '../src/hd-daylight.js'
import { movingShadows } from '../src/hd-shadows.js'
import { nightPools } from '../src/hd-night.js'

test('the key moves east to west, peaking at midday and fading before moonrise', () => {
  const point = (t) => daylightDirection(t, new T.Vector3())
  const dawn = point(420),
    noon = point(725),
    dusk = point(1015)
  for (const v of [dawn, noon, dusk, moonDirection]) assert.ok(Math.abs(v.length() - 1) < 1e-8)
  assert.ok(dawn.x > 0 && dusk.x < 0)
  assert.ok(noon.y > dawn.y && noon.y > dusk.y)
  assert.ok(noon.z > 0 && noon.y > 0.8)
  assert.ok(keyStrength(0.36, 1) > 4)
  assert.equal(keyStrength(0.738, 0), 0)
  assert.ok(keyStrength(1, 0) < 0.5)
})

test('a dark first frame binds the shadow sampler even before any moving silhouette exists', () => {
  const camera = new T.PerspectiveCamera(41, 1.6, 0.35, 1600)
  camera.position.set(0, 4, 14)
  camera.updateMatrixWorld()
  const pedestrian = new T.Mesh(new T.BoxGeometry(1, 2, 1))
  pedestrian.position.set(3, 1, 3)
  pedestrian.updateMatrixWorld()
  const scene = new T.Scene()
  scene.userData.hdSunDirection = daylightDirection(860, new T.Vector3())
  scene.userData.hdFootTraffic = [pedestrian]
  let allocations = 0,
    renders = 0
  const renderer = {
    initRenderTarget(t) {
      assert.equal(t.depthTexture.compareFunction, T.LessEqualCompare)
      allocations++
    },
    setRenderTarget(t) {
      assert.equal(t.width, 1024)
    },
    render(s, c) {
      renders++
      assert.equal(s.children.filter((v) => v.visible).length, 1)
      assert.ok(s.children[0].matrix.equals(pedestrian.matrixWorld))
      assert.ok(c.isOrthographicCamera)
    },
  }
  const w = { scene, renderer, sun: { intensity: 0.43 }, trains: [] }
  const shadows = movingShadows(w)
  shadows.update(camera)
  assert.equal(allocations, 1)
  assert.equal(renders, 0)
  w.sun.intensity = 4
  shadows.update(camera)
  assert.equal(renders, 1)
  assert.ok(shadows.uniforms.movingSun.value > 0)
  const projected = pedestrian.position
    .clone()
    .project(camera)
    .applyMatrix4(shadows.uniforms.movingClip.value)
  assert.ok(projected.length() < 1)
  pedestrian.visible = false
  shadows.update(camera)
  assert.equal(shadows.uniforms.movingSun.value, 0)
  assert.equal(renders, 1)
})

test('street lighting tracks the ten closest eligible sources and omits cutaways and map views', () => {
  const scene = new T.Scene(),
    shops = new T.Group()
  shops.name = 'Jacksonville streetside shops'
  scene.add(shops)
  const mesh = new T.Mesh(new T.PlaneGeometry())
  mesh.geometry.userData.windows = Array.from({ length: 10 }, (_, i) => ({
    x: 1,
    y: 2,
    z: -15 + i,
    offset: 0,
  }))
  shops.add(mesh)
  const lamps = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 8)
  lamps.name = 'Sidewalk lamp'
  for (let i = 0; i < 8; i++) lamps.setMatrixAt(i, new T.Matrix4().makeTranslation(2, 0, -5 * i))
  scene.add(lamps)
  const { update, uniforms } = nightPools(scene)
  const camera = new T.PerspectiveCamera()
  update(camera, 0)
  assert.equal(uniforms.localCount.value, 0)
  update(camera, 1)
  assert.equal(uniforms.localCount.value, 10)
  assert.equal(uniforms.localLamp.value[0].z, -3)
  assert.equal(uniforms.localLamp.value[4].z, -6)
  mesh.geometry.index.array.fill(0)
  update(camera, 1)
  assert.equal(uniforms.localCount.value, 4)
  update(new T.OrthographicCamera(), 1)
  assert.equal(uniforms.localCount.value, 0)
})
