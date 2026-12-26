import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import test from 'node:test'
import { fleetLoader } from '../src/showcase-cabins.js'
import { distantCar } from '../src/showcase-lod.js'
import { profiles } from '../src/fleet-data.js'

test('Acosta traffic keeps the same footprint, wheel contact and paint across detail levels', async () => {
  const bytes = await readFile(new URL('../public/acosta-cars.glb', import.meta.url))
  assert.ok(bytes.length <= 1031144, 'stay within the original four-body download budget')
  const { scene } = await fleetLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  )
  for (const type of Object.keys(profiles)) {
    const source = scene.getObjectByName(type + 'Paint')
    const triangles = (name) => scene.getObjectByName(name).geometry.index.count / 3
    const exterior = triangles(type + 'Paint') + triangles(type + 'Trim') + triangles(type + 'Glass')
    assert.ok(exterior + 4 * triangles('Wheel') <= 11500, type)
    const g = distantCar(source.userData)
    const { position, normal, paintMask, color } = g.attributes
    assert.ok(g.index.count / 3 <= 1300, type)
    assert.equal(new Set(g.index.array).size, position.count)
    assert.equal(paintMask.count, position.count)
    assert.equal(color.count, position.count)
    assert.deepEqual(new Set(paintMask.array), new Set([0, 1]))
    for (let i = 0; i < normal.count; i++) {
      const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i))
      assert.ok(Math.abs(length - 1) < 0.001, type)
    }
    g.computeBoundingBox()
    const { min, max } = g.boundingBox
    const close = source.geometry.boundingBox
    assert.ok(Math.abs(min.x - close.min.x) < 0.04 && Math.abs(max.x - close.max.x) < 0.04, type)
    const roof = Math.max(
      ...['Paint', 'Trim', 'Glass'].map(
        (part) => scene.getObjectByName(type + part).geometry.boundingBox.max.y,
      ),
    )
    assert.ok(Math.abs(max.y - roof) < 0.05, type)
    assert.ok(Math.abs(max.z - min.z - source.userData.width) < 0.04, type)
    assert.equal(min.y, 0)
    const contacts = []
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) === 0)
        contacts.push(Math.sign(position.getX(i)) + ',' + Math.sign(position.getZ(i)))
    }
    assert.equal(new Set(contacts).size, 4, type)
  }
})
