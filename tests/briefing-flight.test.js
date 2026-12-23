import test from 'node:test'
import assert from 'node:assert/strict'
import { flight } from '../src/briefing-camera.js'

const station = { x: -400, z: -50, rotation: -0.65, pitch: 0.56, scale: 12 }
const pier = { ...station, x: 26176, z: 3486, pitch: 0.7, scale: 1 }

test('crossing the county pulls back, travels toward the destination and settles without overshooting', () => {
  const path = flight(station, pier, 1200)
  assert.deepEqual(path.at(0), station)
  assert.deepEqual(path.at(1), pier)
  assert.ok(path.duration > flight(station, { ...station, x: -1155 }, 1200).duration)
  assert.ok(path.at(0.5).scale < pier.scale)
  let last = station
  for (let i = 1; i <= 100; i++) {
    const current = path.at(i / 100)
    assert.ok(current.scale > 0 && current.x >= last.x && current.z >= last.z)
    last = current
  }
})

test('a briefing can open directly over the target or at a different zoom', () => {
  const still = flight(station, station, 390)
  const zoom = flight(station, { ...station, scale: 0.5 }, 390)
  for (const t of [0.25, 0.5, 0.75]) {
    assert.deepEqual(still.at(t), station)
    assert.ok(zoom.at(t).scale < station.scale)
    assert.equal(zoom.at(t).x, station.x)
  }
})
