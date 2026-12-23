import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { reducedSidewalk } from '../src/reduced-sidewalk.js'
import { reducedFixtures } from '../src/reduced-fixtures.js'

function block() {
  const scene = new T.Scene()
  const dusk = scene.userData.windowLight = { value: 0 }
  scene.userData.lamps = [[0, 11, 2, 0xffaa00], [5, 4.5, 8, 0xffc775]]
  const geometry = new T.BufferGeometry()
  geometry.setDrawRange(0, 2)
  const curb = reducedSidewalk({ scene, lights: { geometry } })
  const group = scene.getObjectByName('Reduced sidewalk')
  const [batch, effects] = group.children
  return { curb, group, batch, effects, geometry, dusk }
}

const item = (kind, x) => ({
  site: { kind, x, z: 3, yaw: Math.PI / 2 },
  distance: x ** 2,
  seed: 1234,
})

test('nightfall adds light under each lamp head without changing the curb geometry or venue lights', () => {
  const { curb, group, batch, effects, geometry, dusk } = block()
  const sites = ['lamp', 'tree', 'bench', 'hydrant', 'garden', 'signal'].map(item)
  curb.update(sites)
  curb.light()
  assert.equal(group.children.length, 2)
  assert.equal(geometry.drawRange.count, 1)
  assert.equal(effects.count, sites.length)
  const version = batch.geometry.index.version
  const shader = { ...T.ShaderLib.lambert, uniforms: {} }
  batch.material.onBeforeCompile(shader)
  assert.equal(shader.uniforms.dusk, dusk)
  dusk.value = 1
  curb.update(sites)
  curb.light()
  assert.equal(batch.geometry.index.version, version)
  assert.equal(effects.count, sites.length + 2)
  const transform = new T.Matrix4()
  effects.getMatrixAt(sites.length, transform)
  assert.equal(transform.elements[12], -3)
  assert.ok(Math.abs(transform.elements[13] - 0.109) < 0.001)
  assert.equal(transform.elements[14], 3)
  effects.getMatrixAt(sites.length + 1, transform)
  assert.equal(transform.elements[13], 8)
  curb.update(null)
  assert.deepEqual(geometry.drawRange, { start: 0, count: 2 })
  assert.equal(group.visible, false)
  curb.update(sites)
  assert.equal(group.visible, true)
  assert.equal(batch.geometry.index.version, version)
})

test('panning a dense block updates only when the nearest set changes', () => {
  const { curb, batch, effects } = block()
  const sites = Array.from({ length: 60 }, (_, i) => item('lamp', i))
  const visible = () => Array.from({ length: effects.count }, (_, i) => effects.instanceMatrix.array[16 * i + 12])
  curb.update(sites)
  curb.light()
  assert.ok(visible().includes(0) && !visible().includes(59))
  const version = batch.geometry.index.version
  for (const camera of [1, 59]) {
    for (const p of sites) p.distance = (p.site.x - camera) ** 2
    curb.update(sites)
    curb.light()
    if (camera === 1) assert.equal(batch.geometry.index.version, version)
  }
  assert.ok(visible().includes(59) && !visible().includes(0))
  assert.equal(batch.geometry.index.version, version + 1)
})

test('dense streets keep the nearest fixtures within one bounded draw', () => {
  const { curb, batch, effects } = block()
  const models = reducedFixtures()
  for (const [kind, model] of Object.entries(models)) {
    assert.ok(model.index.count / 3 <= (kind === 'garden' ? 290 : 180))
    const { position, normal, color, lit } = model.attributes
    for (const a of [position, normal, color, lit]) {
      assert.equal(a.count, position.count)
      assert.ok(a.array.every(Number.isFinite))
    }
    assert.ok(model.index.array.every(i => i < position.count))
  }
  for (const kind of ['lamp', 'tree', 'garden', 'bench']) {
    curb.update(Array.from({ length: 200 }, (_, i) => item(kind, 200 - i)))
    curb.light()
    assert.ok(batch.geometry.drawRange.count <= 5200 * 3)
    assert.ok(effects.count > 0 && effects.count <= 48)
    assert.equal(effects.instanceMatrix.array[12], 1)
    const used = batch.geometry.index.array.subarray(0, batch.geometry.drawRange.count)
    assert.ok(used.every(i => i < batch.geometry.attributes.position.count))
  }
})
