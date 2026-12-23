import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { fleet, vehicle } from '../src/motorcars.js'
import { newGame, distance, get } from '../src/game.js'
import { linesFor, makeService, servicePose } from '../src/world.js'
import { laneCenter, railScale } from '../src/guideways.js'
import { addBridges } from '../src/bridges.js'
import { bridgeTraffic } from '../src/cars.js'

test('paired cars dwell at the same platform alignment throughout the stop', () => {
  const state = newGame()
  for (const line of linesFor(state)) {
    const service = makeService(state, line)
    for (const [id, t] of service.stops) {
      const before = servicePose(service, 2 * service.time + t - 1)
      const after = servicePose(service, t + 1)
      assert.equal(after.stop, id)
      assert.equal(before.doors, 1)
      assert.equal(after.doors, 1)
      const [a, b] = before.cars
      assert.ok(Math.abs(distance(a, b) - 30 * railScale) < 0.001)
      const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }
      const station = get(state, id)
      assert.ok(Math.abs(distance(middle, station) - laneCenter) < 0.001)
      assert.ok(Math.abs((middle.x-station.x)*(b.x-a.x) + (middle.z-station.z)*(b.z-a.z)) < 0.001)
      assert.equal(after.doorSide, before.doorSide)
      for (let i = 0; i < 2; i++) assert.ok(distance(before.cars[i], after.cars[i]) < 0.001)
    }
  }
})

test('doors shut before acceleration and stay shut between stops', () => {
  const state = newGame()
  const service = makeService(state, linesFor(state)[0])
  assert.ok(servicePose(service, 2.7).doors > 0 && servicePose(service, 2.7).doors < 1)
  assert.equal(servicePose(service, 3.35).doors, 0)
  for (let time = 0; time < 2 * service.time; time += 0.1) {
    const p = servicePose(service, time)
    if (!p.stop) assert.equal(p.doors, 0)
  }
})

test('the game GLBs have the expected editable assemblies and vertex colors', async () => {
  for (const [asset, parts] of [
    ['skyway', ['Shell', 'Roof', 'DoorL', 'DoorR', 'Windows', 'Windshield', 'RunningGear']],
    ['boats', ['taxi', 'ferry', 'sail']],
  ]) {
    const data = await readFile(new URL('../public/' + asset + '.glb', import.meta.url))
    const { scene } = await new GLTFLoader().parseAsync(
      data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
      '',
    )
    assert.deepEqual(scene.children.map((o) => o.name).sort(), parts.sort())
    for (const obj of scene.children) {
      const g = obj.geometry
      g.computeBoundingBox()
      assert.ok(g.attributes.color && g.attributes.normal)
      assert.ok(g.boundingBox.max.y > 0)
      assert.ok(g.boundingBox.max.x > g.boundingBox.min.x)
      if (obj.name === 'Windshield') assert.ok(g.boundingBox.min.x > 0)
      else assert.ok(g.boundingBox.min.x < 0 && g.boundingBox.max.x > 0)
    }
  }
})

test('bridge traffic stays on all six modeled roadways and follows deck elevation', async () => {
  const geo = JSON.parse(await readFile(new URL('../public/geo.json', import.meta.url), 'utf8'))
  const sim = bridgeTraffic(addBridges(null, geo))
  assert.equal(new Set(sim.cars.map((c) => c.route)).size, 6)
  for (let k = 0; k < 35; k++) {
    sim.update(1)
    for (const car of sim.cars) {
      assert.ok(car.y > 0.25 && car.y < 43)
      assert.ok(Number.isFinite(car.yaw) && Number.isFinite(car.z))
    }
  }
})

test('near and distant road vehicles fit the same lanes and meet the pavement', () => {
  assert.deepEqual(
    new Set(fleet.map(([type]) => type)),
    new Set(['sedan', 'suv', 'van', 'convertible', 'pickup']),
  )
  for (const spec of fleet) {
    const [near, far] = [true, false].map((detail) => {
      const model = vehicle(spec, detail)
      assert.equal(model.children.length, 1)
      const g = model.children[0].geometry
      assert.ok(g.boundingSphere.radius < 6, 'must fit the small vehicle sprite cache')
      g.computeBoundingBox()
      assert.ok(Math.abs(g.boundingBox.min.y) < 0.001)
      assert.ok(g.boundingBox.max.z < 2.1 && g.boundingBox.min.z > -2.1)
      assert.ok(g.attributes.position.array.every(Number.isFinite))
      assert.equal(g.attributes.position.count, g.attributes.color.count)
      return g
    })
    assert.ok(near.attributes.position.count > far.attributes.position.count)
    assert.ok(Math.abs(near.boundingBox.max.x - far.boundingBox.max.x) < 0.2)
  }
})
