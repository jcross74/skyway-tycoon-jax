import test from 'node:test'
import assert from 'node:assert/strict'
import { MeshLambertMaterial, Vector3, Mesh, DirectionalLight } from 'three'
import { passengerLens, wantsDetail } from '../src/hd-view.js'
import { estuaryFinish } from '../src/hd-water.js'

test('HD switching respects zoom hysteresis, camera overrides and reduced graphics', () => {
  const w = { scale: 1.7, trackState: {} }
  assert.equal(wantsDetail(w), false)
  w.hdActive = true
  assert.equal(wantsDetail(w), true)
  w.scale = 0.42
  assert.equal(wantsDetail(w), false)
  w.follow = 'river'
  assert.equal(wantsDetail(w), true)
  const arrival = { ...w, follow: 'train', scale: 10, fanShot: { amount: 1 } }
  assert.equal(wantsDetail(arrival), true)
  for (const key of ['low', 'fallback']) assert.equal(wantsDetail({ ...arrival, [key]: true }), false)
})

test('chase and ferry cameras rotate with the vehicle while the survey remains unchanged', () => {
  const car = { x: 862, y: 1, z: 0, yaw: 0 }
  const boat = new Mesh()
  const w = {
    w: 1024,
    h: 768,
    x: 834,
    z: 21,
    scale: 29,
    hdActive: true,
    perspective: { traffic: true, boat: true },
    follow: 'traffic',
    tracking: 0,
    cars: [car],
    boats: [{ boat, length: 21, kind: 'sail' }],
  }
  const camera = passengerLens(w)
  assert.ok(camera.position.x < car.x)
  assert.ok(camera.position.y > car.y)
  for (const yaw of [0, 1.45, Math.PI, -1.05]) {
    car.yaw = yaw
    assert.equal(passengerLens(w), camera)
    const p = new Vector3(car.x, car.y + 1.5, car.z).project(camera)
    assert.ok(Math.abs(p.x) < 0.5 && Math.abs(p.y) < 0.5 && p.z < 1)
  }
  w.follow = 'boat'
  const mast = new Vector3(0, 25.4, 0).project(passengerLens(w))
  assert.ok(mast.y < 0.85 && mast.y > 0)
  assert.deepEqual([w.x, w.z, w.scale], [834, 21, 29])
  for (const change of [
    { goal: {} },
    { hdActive: false },
    { fanShot: {} },
    { follow: false },
    { perspective: { boat: false } },
  ])
    assert.equal(passengerLens({ ...w, ...change }), null)
})

test('close water and map water share the survey and restore their own shaders', () => {
  const material = new MeshLambertMaterial()
  const w = { surface: { material }, sun: new DirectionalLight(), scene: { userData: {} } }
  const change = estuaryFinish(w)
  const old = material.onBeforeCompile
  change({})
  const high = w.surface.material
  assert.notEqual(high, material)
  const shader = {
    vertexShader: '#include <worldpos_vertex>',
    fragmentShader: '#include <opaque_fragment>',
    uniforms: {},
  }
  high.onBeforeCompile(shader)
  assert.match(shader.fragmentShader, /riverSun/)
  assert.equal(shader.uniforms.waveMap.value.image.width, 512)
  change(null)
  assert.equal(w.surface.material, material)
  assert.equal(material.onBeforeCompile, old)
  change({})
  assert.equal(w.surface.material, high)
})
