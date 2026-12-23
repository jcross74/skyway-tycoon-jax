import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { Vector3 } from 'three'
import { commuterMesh, readCommuter } from '../src/commuter.js'
import { stationSize } from '../src/commuter-motion.js'
import { railLevel, railScale } from '../src/guideways.js'
import { riserHeight, treadDepth } from '../src/platform.js'

const folder = new URL('../public/commuters/', import.meta.url)
const models = readdirSync(folder)
  .filter((f) => f.endsWith('.bin'))
  .map((file) => {
    const bytes = readFileSync(new URL(file, folder))
    return readCommuter(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
  })

test('each packed commuter has a matching atlas, valid triangles and four normalized skin weights', () => {
  assert.equal(new Set(models.map((m) => m.name)).size, 11)
  for (const { name, geometry, joints } of models) {
    const tex = readFileSync(new URL(name.toLowerCase() + '.webp', folder))
    assert.equal(tex.toString('ascii', 8, 12), 'WEBP')
    const { position, skinWeight, skinIndex } = geometry.attributes
    const jointCount = Object.keys(joints).length
    assert.ok(geometry.index.count > 0 && geometry.index.count % 3 === 0)
    assert.ok(geometry.index.array.every((i) => i < position.count))
    for (let i = 0; i < position.count; i++) {
      let weight = 0
      for (let j = 0; j < 4; j++) {
        assert.ok(skinIndex.getComponent(i, j) < jointCount)
        weight += skinWeight.getComponent(i, j)
      }
      assert.ok(Math.abs(weight - 1) < 1e-6)
    }
  }
})

test('each crowd mesh shares its original rig and can swap geometry mid-step', () => {
  const full = models.filter((m) => m.geometry.index.count > 9000)
  assert.equal(full.length, 11)
  for (const model of full) {
    const pair = models.filter((m) => m.name === model.name)
    assert.equal(pair.length, 2)
    const reduced = pair.find((m) => m !== model)
    assert.ok(reduced.geometry.index.count <= 9000)
    assert.deepEqual(reduced.joints, model.joints)
    assert.deepEqual(reduced.sole, model.sole)
    const actor = commuterMesh({ ...model, compact: reduced.geometry })
    actor.userData.pose({ stride: 1, slope: 0, phase: 0.24, time: 1 })
    const pose = actor.skeleton.bones.map((bone) => bone.matrixWorld.clone())
    actor.userData.detail(false)
    assert.equal(actor.geometry, reduced.geometry)
    actor.userData.detail(true)
    assert.equal(actor.geometry, model.geometry)
    assert.deepEqual(actor.skeleton.bones.map((bone) => bone.matrixWorld), pose)
  }
})

function posed(model, actor, name, y, z) {
  const joint = model.joints[name]
  return new Vector3(joint[0], y ?? joint[1], z ?? joint[2]).applyMatrix4(
    actor.skeleton.getBoneByName(name).matrixWorld,
  )
}

test('both feet clear the risers and the planted foot holds its tread throughout weight transfer', () => {
  const scale = stationSize * railScale
  for (const model of models) {
    const actor = commuterMesh(model)
    for (const slope of [1, -1]) {
      // Cover a regular pair of treads and the transition to the
      // compressed last few steps directly below platform height.
      for (const start of [20, slope > 0 ? 78 : 80]) {
        let planted
        for (let i = 0; i < 200; i++) {
          const progress = i / 100
          const y = riserHeight * (start + slope * progress)
          actor.userData.pose({
            station: true,
            scale: railScale,
            y,
            phase: progress / 2,
            stride: 1,
            slope,
            time: 0,
          })
          const context = model.name + ' slope ' + slope + ' frame ' + i
          for (const side of ['_l', '_r']) {
            const hip = posed(model, actor, 'thigh' + side)
            const knee = posed(model, actor, 'calf' + side)
            const ankle = posed(model, actor, 'foot' + side)
            assert.ok(knee.y - ankle.y > 0.1, 'Folded shin ' + context)
            assert.ok(
              hip.clone().sub(knee).angleTo(knee.clone().sub(ankle)) < (110 * Math.PI) / 180,
              'Knee flexion ' + context,
            )
            const stance = i < 100 === (side === '_l')
            for (const end of model.sole) {
              const foot = posed(model, actor, 'foot' + side, 0, end)
              const forward = foot.z * scale + progress * treadDepth * railScale
              const tread = Math.floor(forward / (treadDepth * railScale))
              const floor = railLevel((start + slope * tread + Number(slope > 0)) * riserHeight)
              assert.ok(railLevel(y) + foot.y * scale >= floor - 1e-6, 'Shoe crossed a step ' + context)
            }
            if (stance) {
              const center = posed(model, actor, 'foot' + side, 0, (model.sole[0] + model.sole[1]) / 2)
              const z = center.z * scale + progress * treadDepth * railScale
              const floor = railLevel(
                (start + slope * Math.floor(progress) + Number(slope > 0)) * riserHeight,
              )
              if (i % 100 === 0) planted = z
              assert.ok(Math.abs(z - planted) < 1e-6, 'Shoe slid ' + context)
              assert.ok(Math.abs(railLevel(y) + center.y * scale - floor) < 1e-6, 'Shoe floated ' + context)
            }
          }
        }
      }
    }
  }
})

test('the sidewalk stride rolls from heel to toe with the foot planted through mid-stance', () => {
  for (const model of models) {
    const actor = commuterMesh(model)
    let contact
    for (let i = 0; i < 100; i++) {
      actor.userData.pose({ stride: 1, station: false, slope: 0, phase: i / 100, time: 0 })
      const side = i < 50 ? '_l' : '_r'
      const soles = model.sole.map((z) => posed(model, actor, 'foot' + side, 0, z))
      assert.ok(Math.abs(Math.min(...soles.map((p) => p.y))) < 1e-5, model.name)
      if (i % 50 < 11 || i % 50 > 33) continue
      const z = soles[0].z + i * 0.0124
      if (i % 50 === 11) contact = z
      assert.ok(Math.abs(z - contact) < 1e-5, model.name)
    }
  }
})
