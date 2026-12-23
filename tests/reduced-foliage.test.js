import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { reducedFoliage } from '../src/reduced-foliage.js'
import { addLandmarks } from '../src/landmarks.js'
import { splitDistricts } from '../src/city-facades.js'

function fixture(t) {
  const before = globalThis.document
  const ctx = new Proxy({}, { get: () => () => {} })
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  t.after(() => {
    if (before) globalThis.document = before
    else delete globalThis.document
  })
  const world = { scene: new T.Scene(), stations: new Map(), scale: 8 }
  const camera = new T.OrthographicCamera(-44, 44, 36, -36, 1, 500)
  camera.position.set(0, 106, 116)
  camera.lookAt(0, 8, 0)
  const trees = () => world.scene.getObjectByName('Reduced street trees').children
  const total = () => trees().reduce((sum, mesh) => sum + mesh.count, 0)
  return { world, camera, trees, total }
}

test('two compact tree batches share one atlas, follow cutaways and restore the survey on exit', t => {
  const { world, camera, trees, total } = fixture(t)
  const sources = ['oak', 'palm', 'trunk'].map((treeKind, i) => {
    const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 2)
    mesh.userData.treeKind = treeKind
    mesh.setMatrixAt(0, new T.Matrix4().makeScale(8, 8, 8).setPosition(i * 8, 10, 0))
    mesh.setMatrixAt(1, new T.Matrix4().makeScale(8, 8, 8).setPosition(500, 10, 0))
    return mesh
  })
  world.scene.userData.treeBatches = sources
  const update = reducedFoliage(world, { roads: [] })
  update(camera)
  assert.ok(sources.every(mesh => !mesh.visible))
  assert.equal(total(), 2)
  const [oak, palm] = trees()
  assert.equal(oak.material.map, palm.material.map)
  assert.equal(oak.material.map.image.width, 768)
  assert.equal(oak.geometry.index.count / 3, 170)
  assert.equal(palm.geometry.index.count / 3, 128)
  const version = oak.instanceMatrix.version
  camera.position.x++
  update(camera)
  assert.equal(oak.instanceMatrix.version, version)
  sources[0].instanceMatrix.array[13] = -35
  sources[0].instanceMatrix.needsUpdate = true
  update(camera)
  assert.equal(total(), 1)
  camera.position.x = 500
  update(camera)
  assert.equal(total(), 2)
  update(null)
  assert.ok(sources.every(mesh => mesh.visible))
  assert.ok(!oak.parent.visible)
  assert.equal(sources[0].instanceMatrix.array[13], -35)
})

test('curb sites work without city batches and clear new stations and supports', t => {
  const { world, camera, trees, total } = fixture(t)
  const roads = [['secondary', false, [[-160, 0], [160, 0]]]]
  const update = reducedFoliage(world, { roads, buildings: [] })
  update(camera)
  const count = total()
  assert.ok(count > 0)
  const data = trees().find(mesh => mesh.count).instanceMatrix.array
  const leg = { x: data[12], z: 0, nx: 0, nz: 1, offsets: [data[14]], legScale: 1 }
  world.deck = { userData: { supports: [leg] } }
  update(camera)
  assert.equal(total(), count - 1)
  world.stations = new Map([['central', { position: new T.Vector3() }]])
  update(camera)
  assert.ok(total() < count - 1)
  update(null)
  assert.ok(!trees()[0].parent.visible)
  reducedFoliage({ scene: new T.Scene() })(camera)
})

test('a drive keeps whole crowns and nearby lamps under load, then restores the survey', t => {
  const { world, camera, trees, total } = fixture(t)
  world.sightline = new T.Plane(new T.Vector3(0, 0, 1), -45)
  world.scale = 3
  const roads = [['secondary', false, [[-160, 0], [160, 0]]]]
  const update = reducedFoliage(world, { roads, buildings: [] })
  update(camera)
  assert.equal(world.scene.getObjectByName('Reduced sidewalk'), undefined)
  world.scale = 8
  update(camera)
  const block = world.scene.getObjectByName('Reduced sidewalk')
  assert.ok(block.visible && total() > 0)
  assert.ok(trees().every(tree => tree.material.clippingPlanes === null))
  const batch = block.children[0].geometry
  const all = batch.drawRange.count
  const crowns = total()
  update(camera, true)
  assert.equal(total(), crowns)
  assert.ok(block.visible && batch.drawRange.count > 0 && batch.drawRange.count < all)
  update(camera)
  assert.equal(batch.drawRange.count, all)
  world.scale = 3
  update(camera)
  assert.ok(!block.visible)
  world.scale = 8
  update(camera)
  assert.ok(block.visible)
  update(null)
  assert.ok(!block.visible)
})

test('hotel palms follow their planter and EverBank palms follow the stadium switch', t => {
  const scene = new T.Scene()
  addLandmarks(scene, splitDistricts)
  const { world, camera, trees } = fixture(t)
  world.scene = scene
  const update = reducedFoliage(world)
  const hotel = scene.getObjectByName('The Shipyards')
  const terrace = scene.getObjectByName('EverBank concourse')
  const pool = hotel.userData.palmBeds.beds.find(p => p.y === 2.6)
  const gate = terrace.userData.palmBeds.beds[0]
  function aim(p) {
    camera.position.set(p.x, 106, p.z + 116)
    camera.lookAt(p.x, 8, p.z)
    update(camera)
  }
  function hasPalm(p, lift = 0) {
    const mesh = trees()[1], m = mesh.instanceMatrix.array
    for (let i = 0; i < mesh.count * 16; i += 16)
      if (Math.hypot(m[i + 12] - p.x, m[i + 13] - p.y - lift, m[i + 14] - p.z) < 0.001) return true
    return false
  }
  const range = { ...hotel.geometry.drawRange }
  aim(pool)
  assert.equal(hotel.geometry.drawRange.count, hotel.userData.palmBeds.start)
  assert.ok(hasPalm(pool))
  hotel.position.y = 3
  update(camera)
  assert.ok(hasPalm(pool, 3))
  aim(gate)
  assert.ok(!hasPalm(pool, 3))
  assert.ok(hasPalm(gate))
  scene.userData.stadiumDesign(false, false)
  update(camera)
  assert.ok(!hasPalm(gate))
  update(null)
  assert.equal(terrace.visible, false)
  assert.equal(hotel.position.y, 3)
  assert.deepEqual(hotel.geometry.drawRange, range)
})
