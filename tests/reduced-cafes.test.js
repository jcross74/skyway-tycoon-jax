import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { cityBlocks } from '../src/city.js'
import { cafes } from '../src/hd-cafes.js'
import { furniture } from '../src/hd-furniture.js'
import { reducedCafes } from '../src/reduced-cafes.js'

const { buildings } = JSON.parse(readFileSync(new URL('../public/geo.json', import.meta.url)))
const eastBay = buildings.filter(([, ring]) => ring.some(([x, z]) => x === 557 && z === -57))
function street() {
  const scene = new T.Scene()
  cityBlocks(scene, { buildings: eastBay }, () => false, [], new T.MeshLambertMaterial())
  return { scene, x: 565, z: -55 }
}

test('one reduced draw covers all HD East Bay café positions without a shadow pass', () => {
  const world = street()
  const { scene } = world
  const camera = new T.OrthographicCamera()
  const full = cafes(world, {}, furniture())
  full(camera)
  const tables = scene.getObjectByName('Tables')
  const chairs = scene.getObjectByName('Seats')
  const before = scene.children.length
  reducedCafes(world)(camera)
  assert.equal(scene.children.length, before + 1)
  const terrace = scene.children.at(-1)
  assert.ok(terrace.isMesh && terrace.visible)
  assert.equal(terrace.children.length, 0)
  assert.equal(terrace.castShadow, false)
  assert.equal(terrace.material.map, null)
  assert.equal(terrace.material.transparent, true)
  assert.equal(terrace.geometry.groups.length, 0)
  assert.ok(terrace.geometry.index.count / 3 <= 2400)
  scene.updateMatrixWorld()
  assert.ok(terrace.matrixWorld.equals(tables.parent.matrixWorld))
  const { color, normal, position } = terrace.geometry.attributes
  assert.equal(color.itemSize, 4)
  const centers = []
  const v = new T.Vector3()
  for (let i = 0; i < position.count; i++) {
    assert.ok(Math.abs(v.fromBufferAttribute(normal, i).length() - 1) < 1e-5)
    assert.ok(position.getZ(i) > 0.5 && position.getZ(i) < 1.7, 'clear walking lane and window piers')
    // Each setting has a single translucent shade center under its base.
    if (color.getW(i) > 0 && color.getW(i) < 1) centers.push([position.getX(i), position.getZ(i)])
  }
  assert.equal(centers.length, 9)
  const matrix = new T.Matrix4()
  for (const batch of [tables, chairs]) {
    for (let i = 0; i < batch.count; i++) {
      batch.getMatrixAt(i, matrix)
      const { x, z } = v.setFromMatrixPosition(matrix)
      assert.ok(centers.some(([u, v]) => Math.hypot(x - u, z - v) < 0.0001))
    }
  }
})

test('the terrace is built once on approach, follows live cutaways and hides when reduced mode exits', () => {
  const world = street()
  const { scene } = world
  const camera = new T.PerspectiveCamera()
  const before = scene.children.length
  const update = reducedCafes(world)
  update(null)
  update(camera)
  assert.equal(scene.children.length, before)
  camera.position.set(566, 4, -47)
  update(camera)
  const terrace = scene.children.at(-1)
  const { geometry } = terrace
  assert.ok(terrace.visible)
  const { record } = scene.userData.blocks[0]
  record.geometry.attributes.position.setY(record.first, -1)
  update(camera)
  assert.ok(!terrace.visible)
  record.geometry.attributes.position.setY(record.first, 0)
  update(camera)
  assert.ok(terrace.visible)
  camera.position.x = 1200
  update(camera)
  assert.ok(!terrace.visible)
  update(new T.OrthographicCamera())
  assert.ok(terrace.visible)
  update(null)
  assert.ok(!terrace.visible)
  assert.equal(terrace.geometry, geometry)
  assert.equal(scene.children.length, before + 1)
  const empty = new T.Scene()
  reducedCafes({ ...world, scene: empty })(new T.OrthographicCamera())
  assert.equal(empty.children.length, 0)
})
