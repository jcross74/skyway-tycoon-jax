import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { addBoats, loadBoats } from '../src/boats.js'
import { passengerLens } from '../src/hd-view.js'

test('river close-ups share each hull, retain the course, and restore the map when paused', async (t) => {
  const previous = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, fillText() {} }) }) }
  t.after(() => {
    if (previous) globalThis.document = previous
    else delete globalThis.document
  })
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async (path) => {
    const bytes = await readFile(new URL('../public' + path, import.meta.url))
    return new GLTFLoader().parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      '',
    )
  })
  await loadBoats()
  const world = {
    scene: new T.Scene(),
    renderer: {},
    clock: 0,
    hdActive: true,
    w: 1440,
    h: 900,
    follow: 'boat',
    perspective: { boat: true },
  }
  world.scene.userData.windowLight = { value: 0 }
  world.scene.userData.cityReflection = new T.Texture()
  addBoats(world)
  await world.loadHDBoats()
  const shapes = new Map()
  const trails = world.scene.children.filter((child) => child.name.startsWith('St. Johns wake'))
  assert.equal(trails.length, world.boats.length)
  for (const [i, vessel] of world.boats.entries()) {
    const { boat, kind } = vessel
    const [old, detail] = boat.children
    const hull = detail.getObjectByName(kind + '_Hull').geometry
    if (shapes.has(kind)) assert.equal(hull, shapes.get(kind))
    shapes.set(kind, hull)
    const glass = detail.getObjectByName(kind + '_Glass')
    assert.equal(glass.material.envMap, world.scene.userData.cityReflection)
    assert.ok(detail.getObjectByName(kind + '_Lights'))
    const wake = trails[i]
    world.tracking = i
    for (const t of [0, 7, 33]) {
      world.clock = t
      world.moveBoats(t)
      const center = boat.position.clone()
      const camera = passengerLens(world)
      world.updateHDBoats(camera)
      assert.deepEqual(boat.position, center)
      assert.ok(!old.visible && detail.visible && wake.visible)
      assert.equal(detail.rotation.x, old.rotation.x)
      assert.ok(wake.geometry.attributes.position.array.every(Number.isFinite))
      const version = wake.geometry.attributes.position.version
      world.updateHDBoats(camera)
      assert.equal(wake.geometry.attributes.position.version, version)
    }
  }
  assert.deepEqual([...shapes.keys()].sort(), ['ferry', 'sail', 'taxi'])
  world.hdActive = false
  world.updateHDBoats(null)
  assert.ok(trails.every((trail) => !trail.visible))
  for (const { boat } of world.boats) assert.ok(boat.children[0].visible && !boat.children[1].visible)
})
