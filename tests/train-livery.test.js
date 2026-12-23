import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Color, Group } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { loadFleet, makeTrain, openDoors } from '../src/models.js'

before(async t => {
  const bytes = await readFile(new URL('../public/skyway.glb', import.meta.url))
  const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  t.mock.method(GLTFLoader.prototype, 'loadAsync', () => new GLTFLoader().parseAsync(data, ''))
  await loadFleet()
})

test('the swept cab and its wrap fit the existing vehicle clearance in every door pose', () => {
  const train = makeTrain(new Group())
  for (let step = 0; step <= 12; step++) {
    openDoors(train, step / 12)
    for (const car of train.cars) {
      const g = car.children[0].geometry
      g.computeBoundingBox()
      const { min, max } = g.boundingBox
      assert.ok(min.x >= -15.5 && max.x <= 15.5)
      assert.ok(min.z >= -3.875 && max.z <= 3.875)
      assert.ok(min.y >= 0 && max.y < 9)
    }
  }
})

test('run 102 has lit digits above the raked glass and a lamp bank on each side', () => {
  const world = { scene: new Group() }
  const train = makeTrain(new Group(), world)
  assert.equal(train.number, 102)
  const g = train.cars[0].children[0].geometry
  const { position, color, lamps } = g.attributes
  const illuminated = new Set()
  for (const i of g.index.array) {
    if (color.getX(i) < 2 || lamps.getX(i) < 1) continue
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    if (y > 6.5 && x > 13 && x < 14 && Math.abs(z) < 1) illuminated.add('number')
    if (y < 2.5 && x > 15 && Math.abs(z) > 1.2) illuminated.add(Math.sign(z))
  }
  assert.deepEqual(illuminated, new Set(['number', -1, 1]))
})

test('every unit shows a distinct number on both ends without copying the car or adding a mesh', () => {
  const common = makeTrain(new Group()).cars[0].children[0].geometry.attributes
  const signs = new Set()
  for (let number = 101; number <= 142; number++) {
    const train = makeTrain(new Group(), null, number)
    const g = train.cars[0].children[0].geometry
    assert.equal(g.attributes, common)
    // Only LED vertices at the top of the windshield make up the sign.
    const sign = g.index.array.filter(i => common.color.getX(i) > 2 && common.position.getY(i) > 6)
    signs.add(sign.join())
    for (const fraction of [0, 0.5, 1]) {
      openDoors(train, fraction)
      for (const car of train.cars) {
        assert.equal(car.children.length, 1)
        assert.equal(car.children[0].geometry.index, g.index)
      }
    }
  }
  assert.equal(signs.size, 42)
})

test('the skyline slides with the active doors and stays intact on the passing side', () => {
  const train = makeTrain(new Group())
  const car = train.cars[1].children[0]
  const { position, color } = car.geometry.attributes
  const paint = new Color()
  const panels = new Set()
  for (const side of [-1, 1]) {
    train.doorSide = side
    openDoors(train, 1)
    const open = car.geometry.attributes.position
    for (let i = 0; i < position.count; i++) {
      if (paint.fromBufferAttribute(color, i).getHex() !== 0xf3fbff) continue
      const x = position.getX(i), z = position.getZ(i)
      const panel = Math.abs(z) > 3.8 && Math.sign(z) === side
      const dx = panel ? Math.sign(x - Math.sign(x) * 8.4) * 1.83 : 0
      assert.ok(Math.abs(open.getX(i) - x - dx) < 1e-5)
      if (panel) panels.add([side, Math.sign(x), Math.sign(dx)].join())
    }
  }
  assert.equal(panels.size, 8)
})
