import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { nearbySupports, reducedLight, shadowBudget } from '../src/reduced-light.js'
import { addRoadMesh } from '../src/road-mesh.js'
import { roadWidths } from '../src/road-widths.js'
import { platformPaint } from '../src/vehicleLights.js'

function fixture() {
  const scene = new T.Scene()
  scene.userData.windowLight = { value: 0 }
  const sun = new T.DirectionalLight()
  sun.shadow.mapSize.setScalar(4096)
  const surface = new T.Mesh(new T.PlaneGeometry(), new T.MeshLambertMaterial())
  const roads = addRoadMesh(
    scene,
    [
      [
        'secondary',
        0,
        [
          [0, 0],
          [100, 0],
        ],
      ],
    ],
    roadWidths,
  )
  const w = {
    low: true,
    scene,
    sun,
    sky: new T.HemisphereLight(),
    surface,
    clock: 0,
    scale: 15,
    kismetMinutes: 720,
    deck: new T.Group(),
    stations: new Map(),
    renderer: { shadowMap: { autoUpdate: false } },
    apply() {
      this.shadowAt = { x: 0, z: 0, r: 165 }
    },
  }
  w.apply()
  const platform = new T.Mesh(new T.BoxGeometry(), platformPaint(w))
  w.stations.set('central', new T.Group().add(platform))
  const view = reducedLight(w)
  view.prepare()
  return { w, view, platform, road: roads.children[0], camera: new T.OrthographicCamera() }
}

test('reduced streets and platforms share one tile and restore their base materials before HD', () => {
  const { w, view, platform, road, camera } = fixture()
  const base = [road.material, platform.material, w.surface.material]
  view.update(camera)
  function shader(mesh) {
    const output = { ...T.ShaderLib.lambert, uniforms: {} }
    mesh.material.onBeforeCompile(output)
    return output
  }
  const street = shader(road),
    deck = shader(platform),
    land = shader(w.surface)
  assert.equal(street.uniforms.cityGrain.value, deck.uniforms.tStone.value)
  assert.equal(land.uniforms.cityGrain.value, deck.uniforms.tStone.value)
  assert.match(street.fragmentShader, /paintStreet\(\)/)
  assert.match(deck.fragmentShader, /totalEmissiveRadiance/)
  assert.equal(w.sun.shadow.mapSize.width, 1024)
  const reset = () => [road, platform, w.surface].forEach((m, i) => assert.equal(m.material, base[i]))
  w.scale = 0.5
  view.update(camera)
  reset()
  assert.equal(w.renderer.shadowMap.enabled, false)
  w.scale = 10
  view.update(camera)
  w.low = false
  view.prepare()
  reset()
  assert.equal(w.renderer.shadowMap.enabled, true)
  assert.equal(w.sun.shadow.mapSize.width, 4096)
  assert.equal(w.sun.shadow.intensity, 1)
})

test('reduced glass tracks the sun and restores the map after either close-up lens', () => {
  const { w, view, camera } = fixture()
  const sun = w.scene.userData.facadeSun.value
  let loads = 0
  w.scene.userData.loadOfficeInteriors = () => loads++
  w.scale = 1
  view.update(camera)
  assert.equal(loads, 0)
  assert.equal(sun.w, -1)
  w.follow = 'river'
  w.gold = 0.84
  view.update(new T.PerspectiveCamera())
  assert.equal(sun.w, 0.84)
  assert.equal(loads, 1)
  w.scale = 8
  w.gold = 0.12
  view.update(camera)
  assert.equal(sun.w, 0.12)
  assert.ok(Math.abs(new T.Vector3().copy(sun).length() - 1) < 1e-6)
  w.scale = 0.5
  view.update(camera)
  assert.equal(sun.w, -1)
  view.update(new T.PerspectiveCamera())
  w.low = false
  view.prepare()
  assert.equal(sun.w, -1)
  assert.equal(loads, 1)
})

test('river and city views share the panorama without allocating a second camera pass', () => {
  const { w, view, camera } = fixture()
  const base = w.surface.material
  const panorama = (w.scene.userData.cityReflection = new T.Texture())
  w.waterUniforms = { tide: { value: 0 } }
  w.follow = 'river'
  w.scale = 1
  view.update(new T.PerspectiveCamera())
  const river = w.surface.material
  const shader = { ...T.ShaderLib.lambert, uniforms: {} }
  river.onBeforeCompile(shader)
  assert.equal(shader.uniforms.city.value, panorama)
  assert.equal(shader.uniforms.tide, w.waterUniforms.tide)
  assert.equal(shader.uniforms.waveMap.value.image.width, 256)
  assert.match(shader.fragmentShader, /#define COMPACT_RIVER/)
  assert.equal(w.renderer.shadowMap.enabled, false)
  w.scale = 5
  view.update(camera)
  assert.equal(w.surface.material, river)
  w.scale = 1
  view.update(camera)
  assert.equal(w.surface.material, base)
  view.update(new T.PerspectiveCamera())
  w.low = false
  view.prepare()
  assert.equal(w.surface.material, base)
})

test('static shadows only refresh for changed light or map coverage and turn off at night', () => {
  const { w, view, camera } = fixture()
  view.update(camera)
  w.renderer.shadowMap.needsUpdate = false
  w.clock++
  view.update(camera)
  assert.equal(w.renderer.shadowMap.needsUpdate, false)
  w.kismetMinutes += 60
  view.update(camera)
  assert.equal(w.renderer.shadowMap.needsUpdate, true)
  w.renderer.shadowMap.needsUpdate = false
  w.apply()
  view.update(camera)
  assert.equal(w.renderer.shadowMap.needsUpdate, true)
  w.night = 1
  view.update(camera)
  assert.equal(w.sun.castShadow, false)
  w.night = 0
  view.update(camera)
  assert.equal(w.sun.castShadow, true)
})

test('the street lens reuses the small shadow texture and covers the full viewport after panning', () => {
  const { w, view, camera } = fixture()
  Object.assign(w, { camera, x: 0, z: 0, st: 0.6 })
  Object.assign(camera, { left: -24, right: 24, bottom: -13, top: 13 })
  view.update(camera)
  const { shadow, target } = w.sun
  assert.equal(shadow.mapSize.width, 1024)
  assert.ok(shadow.camera.right < w.shadowAt.r)
  assert.ok(shadow.camera.right > Math.hypot(camera.right, camera.top / w.st) + 24)
  w.renderer.shadowMap.needsUpdate = false
  w.x = 22
  view.update(camera)
  assert.equal(w.renderer.shadowMap.needsUpdate, false)
  w.x = 26
  view.update(camera)
  assert.equal(w.renderer.shadowMap.needsUpdate, true)
  assert.equal(target.position.x, w.x)
  assert.equal(w.shadowAt.x, 0, 'the survey anchor should stay independent of the tighter view')
  camera.zoom = .3
  view.update(camera)
  assert.equal(shadow.camera.right, w.shadowAt.r)
  assert.equal(target.position.x, w.shadowAt.x)
})

test('slow frames shed the shadow pass without dropping the street texture or reacting to pauses', () => {
  const check = shadowBudget()
  for (let i = 0; i < 200; i++) assert.ok(check(i * 50, 0))
  for (let i = 0; i < 200; i++) assert.ok(check(10000 + i * 16.67 + (i % 50 === 0 ? 9 : 0), i))
  const { w, view, camera, road } = fixture()
  view.update(camera)
  const textured = road.material
  for (let i = 0; i < 80; i++) {
    w.clock += 0.033
    view.frame(i * 33)
    view.update(camera)
  }
  assert.equal(w.renderer.shadowMap.enabled, false)
  assert.equal(road.material, textured)
  w.scale = 1
  view.update(camera)
  w.scale = 10
  view.update(camera)
  assert.equal(w.renderer.shadowMap.enabled, true)
})

test('a slow night drive can shed street detail even while sunlight is off', () => {
  const { w, view, camera } = fixture()
  w.night = 1
  view.update(camera)
  assert.equal(w.sun.castShadow, false)
  for (let i = 0; i < 80; i++) {
    w.clock += 0.033
    view.frame(i * 33)
    view.update(camera)
  }
  // The same performance guard controls street furniture and daylight
  // shadows. Sunrise must not re-enable either in a struggling close-up.
  w.night = 0
  view.update(camera)
  assert.equal(w.sun.castShadow, false)
  w.scale = 1
  view.update(camera)
  w.scale = 10
  view.update(camera)
  assert.equal(w.sun.castShadow, true)
})

test('a moving local view retains nearby piers and restores the entire network on rebuild and zoom out', () => {
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), 100)
  for (let i = 0; i < 100; i++) mesh.setMatrixAt(i, new T.Matrix4().makeTranslation(i * 100, 0, 0))
  const original = mesh.instanceMatrix.array.slice()
  const filter = nearbySupports()
  const anchor = { x: 0, z: 0, r: 165 }
  filter(mesh, anchor)
  assert.equal(mesh.count, 5)
  const version = mesh.instanceMatrix.version
  filter(mesh, anchor)
  assert.equal(mesh.instanceMatrix.version, version)
  filter(mesh, { ...anchor, x: 9900 })
  assert.equal(mesh.count, 5)
  assert.equal(mesh.instanceMatrix.array[12], 9500)
  const replacement = new T.InstancedMesh(mesh.geometry, mesh.material, 100)
  replacement.instanceMatrix.array.set(original)
  filter(replacement, anchor)
  assert.equal(mesh.count, 100)
  assert.deepEqual(mesh.instanceMatrix.array, original)
  assert.equal(replacement.count, 5)
  filter(null)
  assert.deepEqual(replacement.instanceMatrix.array, original)
})
