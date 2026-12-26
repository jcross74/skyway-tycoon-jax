import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Texture, TextureLoader } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { preloadCommuters } from '../src/commuter.js'
import { scenicCommuter } from '../src/scenic-commuter.js'
import { cabinGeometry, loadCars } from '../src/showcase-cabins.js'

async function bytes(path) {
  const data = await readFile(new URL('../public' + path, import.meta.url))
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
}

test('the scenic cast loads only compact models and shares outfits without sharing poses', async (t) => {
  const requests = []
  globalThis.window = {}
  t.after(() => {
    delete globalThis.window
  })
  t.mock.method(globalThis, 'fetch', async (url) => {
    requests.push(url)
    return { ok: true, arrayBuffer: () => bytes(url) }
  })
  t.mock.method(TextureLoader.prototype, 'loadAsync', async () => new Texture())
  await preloadCommuters(true)
  const waiting = scenicCommuter(3, 1)
  const riding = scenicCommuter(3, 2, true)
  assert.equal(requests.length, 11)
  assert.ok(requests.every((url) => url.endsWith('.lod.bin')))
  assert.equal(waiting.geometry, riding.geometry)
  assert.equal(waiting.material.map, riding.material.map)
  assert.notEqual(waiting.material, riding.material)
  assert.notEqual(waiting.skeleton, riding.skeleton)
  assert.ok(waiting.geometry.index.count / 3 <= 3000)
  const head = waiting.skeleton.getBoneByName('head').matrixWorld
  const still = head.clone()
  riding.userData.stand(5)
  assert.deepEqual(head, still)
  waiting.userData.stand(5)
  assert.notDeepEqual(head, still)
  waiting.userData.stand(0)
  assert.deepEqual(head, still)
})

test('the nine bodies fit four seated drivers in the existing interior draw', async (t) => {
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async function (path) {
    return this.parseAsync(await bytes(path), '')
  })
  const assets = await loadCars()
  const people = new Set()
  const bodies = assets.children.filter(o => o.name.endsWith('Paint'))
  assert.equal(bodies.length, 9)
  for (const { userData: dims } of bodies) {
    const driver = assets.getObjectByName(dims.pose + 'Driver')
    people.add(driver.userData.commuter)
    const empty = cabinGeometry(dims)
    const occupied = cabinGeometry(dims, driver)
    assert.equal(occupied.index.count, empty.index.count + driver.geometry.index.count)
    assert.ok(driver.geometry.index.count / 3 <= 1350)
    assert.equal(occupied.groups.length, 0)
    assert.ok(occupied.attributes.normal.array.every(Number.isFinite))
    const { min, max } = driver.geometry.boundingBox
    const positions = occupied.attributes.position
    let crown = -Infinity
    for (let i = empty.attributes.position.count; i < positions.count; i++)
      crown = Math.max(crown, positions.getY(i))
    assert.ok(crown < dims.height - 0.08 && crown > dims.belt + 0.25)
    assert.ok(min.z > -0.3 && max.z < 0.3)
    assert.ok(max.x > 0.5 && max.x < 0.66)
  }
  assert.equal(people.size, 4)
})
