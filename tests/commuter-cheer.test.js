import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { Box3, Vector3 } from 'three'
import { readCommuter, commuterMesh } from '../src/commuter.js'

const folder = new URL('../public/commuters/', import.meta.url)
const models = readdirSync(folder)
  .filter((file) => file.endsWith('.bin'))
  .map((file) => {
    const b = readFileSync(new URL(file, folder))
    return readCommuter(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
  })
const idle = { stride: 0, phase: 0, slope: 0, time: 0.45, station: true }

test('both hands clear the head, stay inside the window and keep clear of nearby riders', () => {
  assert.equal(new Set(models.map((m) => m.name)).size, 11)
  for (const model of models) {
    const { geometry, name } = model
    const actor = commuterMesh(model)
    geometry.computeBoundingBox()
    // Probe the actual skin, including the knuckles and fingertips beyond each wrist.
    const indices = geometry.attributes.skinIndex
    const joints = Object.keys(model.joints)
    const hands = []
    for (let i = 0; i < indices.count; i++) {
      if (/^(hand|middle)/.test(joints[indices.getX(i)])) hands.push(i)
    }
    assert.ok(hands.length, name)
    const vertex = new Vector3()
    for (const cabin of [true, false]) {
      const bounds = new Box3()
      for (const seed of [2, 7, 19]) {
        const feet = actor.userData.pose(idle).map((side) => side.foot.matrix.clone())
        let last
        for (let i = 0; i <= 24; i++) {
          const sides = actor.userData.pose({ ...idle, cabin, seed, cheer: i / 24 })
          for (const k of hands) bounds.expandByPoint(actor.getVertexPosition(k, vertex))
          for (const [j, side] of sides.entries()) {
            const { foot, hand, finger, tip } = side
            assert.ok(foot.matrix.equals(feet[j]), name + ' foot slid')
            if (last) assert.ok(hand.position.distanceTo(last[j]) < 0.15, name + ' wrist jumped')
            if (i === 24) {
              assert.ok(finger.position.y > geometry.boundingBox.max.y + 0.1, name)
              if (cabin) {
                assert.ok(finger.position.y > 1.93 && finger.position.y < 2.07, name)
                assert.ok(Math.abs(finger.position.x - tip.position.x) < 0.033, name + ' inward hook')
              }
            }
          }
          last = sides.map((side) => side.hand.position.clone())
        }
      }
      assert.ok(bounds.min.x > -0.62 && bounds.max.x < 0.62, name)
      assert.ok(bounds.min.z > -0.22 && bounds.max.z < (cabin ? 0.41 : 0.65), name)
    }
  }
})

test('the chant drives both beats and leaves walking and reduced motion unchanged', () => {
  for (const model of models) {
    const actor = commuterMesh(model)
    const pose = (motion) => actor.userData.pose({ ...idle, ...motion })
    function snapshot(motion) {
      pose(motion)
      return actor.skeleton.bones.map((bone) => bone.matrixWorld.toArray())
    }
    for (const motion of [{}, { reduce: true }, { stride: 1, phase: 0.38 }]) {
      const cheer = motion.reduce || motion.stride ? 1 : 0
      assert.deepEqual(snapshot({ ...motion, cheer }), snapshot(motion))
    }
    const hands = (cheer, seed = 4) => pose({ cheer, seed }).map((side) => side.hand.position.clone())
    const peak = hands(1)
    const dip = hands(0.6)
    assert.ok(
      peak.every((p, i) => p.y > dip[i].y + 0.2),
      model.name,
    )
    assert.deepEqual(hands(1), peak)
    assert.notDeepEqual(hands(1, 5), peak)
  }
})
