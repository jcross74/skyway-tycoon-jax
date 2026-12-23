import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { cityCars } from '../src/city-traffic-models.js'
import { parkingOverview } from '../src/city-traffic-parking.js'
import { families, mapCar, trafficScale } from '../src/city-traffic-map.js'
import { enamelLights } from '../src/vehicleLights.js'
import { addTraffic } from '../src/cars.js'

const bytes = await readFile(new URL('../public/acosta-cars.glb', import.meta.url))
async function street(cars, parked = []) {
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  )
  const w = {
    scene: new T.Scene(),
    w: 1280,
    h: 800,
    scale: 15,
    screen: (car) => ({ x: 640 + car.x, y: 400 + car.z }),
  }
  w.scene.userData.windowLight = { value: 0 }
  w.scene.userData.cityReflection = new T.Texture()
  const frames = cityCars(w, [{ type: 'sedan', color: 0x183779, cars }], parked, scene)
  const patches = new T.InstancedMesh(new T.PlaneGeometry(), new T.MeshBasicMaterial(), cars.length)
  const draw = (dt = 0) => {
    patches.count = 0
    frames.draw(patches, dt)
  }
  return { w, draw, patches, mesh: (name) => frames.group.getObjectByName(name) }
}

const car = (x, z) => ({ visible: true, x, y: 1, z, yaw: 0.15, speed: 10 })

test('the small map profiles match the Blender footprints, paint and both lamp colors', async () => {
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  )
  assert.equal(families.van, 'Utility')
  assert.equal(families.convertible, 'Sport')
  const paint = 0xd5152a
  for (const [type, family] of Object.entries(families)) {
    const dims = scene.getObjectByName(family + 'Paint').userData
    const scale = trafficScale(family)
    for (const medium of [false, true]) {
      const g = mapCar(type, paint, medium)
      assert.ok(g.index.count / 3 <= (medium ? 190 : 75))
      assert.ok(g.attributes.normal.array.every(Number.isFinite))
      g.computeBoundingBox()
      const { min, max } = g.boundingBox
      assert.ok(Math.abs(max.x / scale - dims.front) < 1e-5)
      assert.ok(Math.abs((max.x - min.x) / scale - dims.length) < 1e-5)
      assert.ok(Math.abs((max.z - min.z) / scale - dims.width) < 0.02)
      assert.ok(Math.abs(max.y / scale - dims.height) < 1e-5)
      assert.equal(min.y, 0)
      enamelLights({ scene: new T.Scene() }, [g], 'road')
      const { position, color, lamps } = g.attributes
      const tint = new T.Color()
      let painted = 0,
        front = 0,
        rear = 0
      for (let i = 0; i < lamps.count; i++) {
        if (tint.fromBufferAttribute(color, i).getHex() === paint) painted++
        if (lamps.getX(i) === 0) continue
        if (position.getX(i) > 0) {
          assert.ok(lamps.getY(i) > 1)
          front++
        } else {
          assert.ok(lamps.getY(i) < 0.1)
          rear++
        }
      }
      assert.ok(painted > 0 && front > 0 && rear > 0)
    }
  }
})

test('map zoom swaps the geometry in place even while paused, preserving canvas traffic', () => {
  for (const fallback of [false, true]) {
    const w = {
      scene: new T.Scene(),
      fallback,
      scale: 0.36,
      w: 1280,
      h: 800,
      bridges: [],
      screen: () => ({ x: 640, y: 400 }),
      dirty: true,
      clock: 0,
    }
    w.scene.userData.windowLight = { value: 0 }
    addTraffic(w, [
      [
        'primary',
        false,
        [
          [-1700, -250],
          [-500, -250],
        ],
      ],
    ])
    w.moveTraffic(0)
    const first = w.cars.find((c) => c.visible)
    assert.ok(first)
    const tracked = first.model
    const meshes = w.scene.children.filter((m) => m.isInstancedMesh && m.name !== 'Street reflections')
    const count = () => meshes.reduce((sum, m) => sum + m.count, 0)
    const before = count()
    if (fallback) {
      assert.equal(meshes.length, 0)
      assert.ok(tracked.isGroup)
    } else {
      assert.ok(before > 0)
      assert.ok(meshes.every((m) => m.geometry.index.count / 3 <= 75))
    }
    w.scale = 0.85
    w.moveTraffic(0)
    assert.equal(count(), before)
    assert.ok(meshes.every((m) => m.geometry.index.count / 3 > 75))
    if (fallback) assert.equal(first.model, tracked)
  }
})

test('street detail follows quality and zoom while keeping the tracked vehicle and deck grade', async () => {
  const cars = Array.from({ length: 25 }, (_, i) => car(i * 12, 0))
  Object.assign(cars.at(-1), { tracked: true, grade: 0.1, braking: true })
  const { w, draw, patches, mesh } = await street(cars)
  draw()
  const high = mesh('Sedan shell'),
    medium = mesh('Sedan traffic')
  assert.equal(high.count, 16)
  assert.equal(medium.count, 9)
  assert.equal(patches.count, 25)
  assert.equal(high.geometry.attributes.state.getX(0), 1)
  const pose = new T.Matrix4()
  high.getMatrixAt(0, pose)
  assert.equal(pose.elements[12], 288)
  assert.ok(Math.abs(pose.elements[1] - 1.5 * Math.sin(0.1)) < 1e-6)
  const wheels = mesh('Rotating tyres')
  assert.equal(wheels.count, 64)
  const stationary = wheels.instanceMatrix.array.slice()
  draw()
  assert.deepEqual(wheels.instanceMatrix.array, stationary)
  draw(0.02)
  assert.notDeepEqual(wheels.instanceMatrix.array, stationary)
  w.low = true
  draw()
  assert.equal(high.count, 8)
  assert.equal(medium.count, 17)
  w.scale = 3
  draw()
  assert.equal(high.visible, false)
  assert.equal(medium.count, 25)
  assert.equal(wheels.visible, false)
  assert.equal(medium.material.envMap, w.scene.userData.cityReflection)
  medium.material.onBeforeRender()
  const daylight = medium.material.envMapIntensity
  w.scene.userData.windowLight.value = 1
  medium.material.onBeforeRender()
  assert.ok(medium.material.envMapIntensity < daylight * 0.1)
})

test('river traffic uses the perspective lens for distance, projected length and visibility', async () => {
  const { w, draw, mesh } = await street([car(0, -100), car(0, -250), car(0, 20), car(0, -520)])
  const lens = new T.PerspectiveCamera(46, 1, 1, 1000)
  w.riverCamera = () => lens
  w.follow = 'river'
  w.scale = 0.2
  draw()
  assert.equal(mesh('Sedan shell').count, 1)
  assert.equal(mesh('Sedan traffic').count, 1)
  assert.equal(mesh('Sedan shell').instanceMatrix.array[14], -100)
  w.h = 260
  draw()
  assert.equal(mesh('Sedan shell').count, 0)
  assert.equal(mesh('Sedan traffic').count, 1)
})

test('river detail stays bounded on busy roads, even when reflected', async () => {
  const { w, draw, mesh } = await street(Array.from({ length: 180 }, (_, i) => car(0, -60 - i)))
  const lens = new T.PerspectiveCamera(46, 1, 1, 1000)
  w.riverCamera = () => lens
  w.follow = 'river'
  draw()
  assert.equal(mesh('Sedan shell').count, 8)
  assert.equal(mesh('Sedan traffic').count, 92)
  w.low = true
  draw()
  assert.equal(mesh('Sedan shell').count, 4)
  assert.equal(mesh('Sedan traffic').count, 56)
})

test('parking lots stay static at all zooms, seated drivers and beams belong only to moving traffic', async () => {
  const parked = ['Sedan', 'Utility', 'Sport', 'Pickup'].map((family, i) => ({
    x: 10 * i,
    y: 0.21,
    z: 4,
    yaw: Math.PI / 2,
    color: 0x51214f,
    family,
    scale: 1,
  }))
  const { w, draw, patches, mesh } = await street([car(-10, 0)], parked)
  const lots = parkingOverview(w.scene, [...parked, { ...parked[0], x: 2000 }])
  assert.equal(lots.children.length, 2)
  assert.equal(lots.children[0].count, parked.length)
  assert.ok(lots.children[0].geometry.attributes.position.count / 3 <= 60)
  for (const batch of lots.children) {
    assert.ok(batch.instanceMatrix.array.every(Number.isFinite))
    assert.ok(batch.frustumCulled && batch.boundingSphere.radius < 50)
  }
  draw()
  assert.equal(patches.count, 1)
  assert.equal(mesh('Sedan cabin').count, 1)
  assert.equal(mesh('Rotating tyres').count, 20)
  const wheels = mesh('Rotating tyres')
  const before = wheels.instanceMatrix.array.slice(4 * 16, 20 * 16)
  draw(0.05)
  assert.deepEqual(wheels.instanceMatrix.array.slice(4 * 16, 20 * 16), before)
  for (const { family } of parked) {
    for (const part of ['shell', 'windows']) {
      const g = mesh(family + ' ' + part).geometry
      assert.equal(g.attributes.state.getX(family === 'Sedan' ? 1 : 0), -1)
    }
    if (family !== 'Sedan') assert.equal(mesh(family + ' cabin').count, 0)
  }
  w.scale = 3
  draw()
  assert.equal(mesh('Pickup traffic').geometry.attributes.state.getX(0), -1)
  assert.equal(mesh('Rotating tyres').count, 0)
})
