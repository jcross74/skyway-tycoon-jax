import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, metrics, proposals, survey } from '../src/game.js'
import { makeService, linesFor, servicePose } from '../src/world.js'
import { stationFlow, openHalf } from '../src/passengers.js'
import { fanOutfits } from '../src/riders.js'
import { platformHeight, flightLength } from '../src/platform.js'

// A 1,600-rider stop uses one passenger per doorway in each direction.
function people(flow, clock, opening = null, daily = 1600, fans = 0) {
  flow.update(clock, opening, daily, fans)
  const riders = []
  flow.draw(clock, (pose, outfit, role) => riders.push({ ...pose, outfit, role }))
  return riders
}

const state = newGame()
const service = makeService(state, linesFor(state)[0])

test('door time runs forward through both termini and both directions at intermediate stations', () => {
  for (const [id, time] of service.stops) {
    for (const center of [2 * service.time + time, 2 * service.time - time]) {
      for (let i = -33; i <= 33; i++) {
        const train = servicePose(service, center + i / 10)
        assert.equal(train.stop, id)
        assert.ok(Math.abs(train.doorTime - (i / 10 + openHalf)) < 1e-6)
      }
    }
  }
})

test('all eight doorways clear before boarding, and nobody crosses a moving door', () => {
  const flow = stationFlow(0)
  const exit = new Set(),
    entry = new Set()
  for (let i = -33; i <= 180; i++) {
    const t = i / 30
    const train = servicePose(service, 2 * service.time - openHalf + t)
    const riders = people(flow, t, train.stop ? t - train.doorTime : null)
    for (const { x, y, z, role } of riders) {
      if (y < platformHeight || Math.abs(z) > 4.65) continue
      assert.equal(train.stop, 'lavilla')
      assert.ok(role === 'leave' || role === 'board')
      if (Math.abs(z) < 2.7) continue
      assert.equal(train.doors, 1)
      const center = [-23.4, -6.6, 6.6, 23.4].find((c) => Math.abs(c - x) < 0.5)
      assert.notEqual(center, undefined)
      const key = [Math.sign(z), center].join('/')
      if (role === 'leave') {
        assert.equal(entry.size, 0)
        exit.add(key)
      } else {
        assert.equal(exit.size, 8)
        entry.add(key)
      }
    }
  }
  assert.equal(entry.size, 8)
  assert.deepEqual(exit, entry)
})

test('riders use separate lanes on both flights at both entrances and queue for the next train', () => {
  const flow = stationFlow(0)
  const seen = new Set()
  for (let i = 0; i <= 600; i++) {
    const clock = i / 10
    const riders = people(flow, clock, clock < 5.74 ? 0 : null)
    for (const { slope, x, y, z, phase } of riders) {
      if (!slope) continue
      const side = Math.sign(z)
      const upper = y > platformHeight / 2
      seen.add([side, slope, upper].join('/'))
      // Both flights meet at the return landing. The lower flight
      // runs back under the entrance side of the station.
      const f = (x * side + 31) / flightLength
      assert.ok(f >= -1e-6 && f <= 1 + 1e-6)
      assert.ok(Math.abs(y - ((upper ? 2 - f : f) * platformHeight) / 2) < 1e-6)
      assert.equal(Math.abs(z), upper ? (slope > 0 ? 17.25 : 18.95) : slope > 0 ? 22.75 : 21.05)
      assert.ok(phase >= 0 && phase < 1)
    }
  }
  assert.equal(seen.size, 8)
  const queue = people(flow, 60)
  // The return flight is longer. The first row must still be ready for
  // a one-minute headway, with the second row walking up behind them.
  assert.equal(queue.filter((p) => p.role === 'waiting').length, 8)
  assert.equal(queue.filter((p) => p.role === 'approach').length, 8)
  const boarding = people(flow, 63.4, 60)
  assert.deepEqual(people(flow, 63.4, 60), boarding)
  assert.equal(boarding.filter((p) => p.role === 'board').length, 8)
  const longerWait = stationFlow(0)
  people(longerWait, 0, 0)
  assert.equal(people(longerWait, 85).filter((p) => p.role === 'waiting').length, 16)
})

test('a reassigned train never leaves a queue boarding empty track', () => {
  for (const disruption of [-0.2, 1.25, 2.75, 3.5, 4.8]) {
    const flow = stationFlow(0)
    people(flow, -0.8, 0)
    for (let clock = disruption; clock <= 6; clock += 0.1) {
      const riders = people(flow, clock)
      assert.ok(riders.every((p) => p.role !== 'board' && (p.y < platformHeight || Math.abs(p.z) >= 3.85)))
    }
  }
})

const stadium = proposals.find((p) => p.id === 'stadium')
const city = survey(newGame(), 'rosa', stadium, [], 'elevated', () => false).next

function snapshot(id, day, trains = 6) {
  const { byStop, fansByStop } = metrics({ ...city, day, trains })
  const flow = stationFlow(0)
  const at = (time) => people(flow, time, 0, byStop[id], fansByStop[id])
  const opening = at(0)
  const loading = at(3.5)
  return {
    riders: byStop[id],
    platform: opening.filter((p) => p.role === 'platform').length,
    stairs: opening.filter((p) => p.slope).length,
    leaving: opening.filter((p) => p.role === 'leave' && p.y >= platformHeight).length,
    boarding: loading.filter((p) => p.role === 'board').length,
    fans: loading.filter((p) => fanOutfits.includes(p.outfit)).length,
  }
}

test('station crowds follow served boardings, including game-day demand and fleet limits', () => {
  const regular = snapshot('stadium', 0)
  const game = snapshot('stadium', 6)
  const limited = snapshot('stadium', 6, 1)
  const quiet = snapshot('jefferson', 0)
  const busy = snapshot('central', 0)
  for (const key of ['riders', 'platform', 'stairs', 'leaving', 'boarding']) {
    assert.ok(game[key] > 2 * regular[key], key)
    assert.ok(limited[key] < regular[key], key)
    assert.ok(quiet[key] < busy[key], key)
  }
  assert.equal(regular.fans, 0)
  assert.ok(game.fans > 0)
  assert.equal(snapshot('central', 6).fans, 0)
  assert.deepEqual(snapshot('stadium', 7), regular)
})

test('a full game-day exchange stays in step with the doors through a date change', () => {
  const flow = stationFlow(0)
  const { byStop, fansByStop } = metrics({ ...city, day: 6, trains: 6 })
  let mostOff = 0,
    mostOn = 0
  for (let i = 0; i < 180; i++) {
    const t = i / 30
    const train = servicePose(service, 2 * service.time - openHalf + t)
    const crowd = people(
      flow,
      t,
      train.stop ? 0 : null,
      t < 2.8 ? byStop.stadium : 2099,
      t < 2.8 ? fansByStop.stadium : 0,
    )
    const off = crowd.filter((p) => p.role === 'leave' && p.y >= platformHeight)
    const on = crowd.filter((p) => p.role === 'board')
    mostOff = Math.max(mostOff, off.length)
    mostOn = Math.max(mostOn, on.length)
    if (on.some((p) => Math.abs(p.z) < 4.65)) assert.ok(off.every((p) => Math.abs(p.z) > 4.65))
    for (const p of [...off, ...on]) {
      if (Math.abs(p.z) > 2.75 && Math.abs(p.z) < 4.65) assert.equal(train.doors, 1)
    }
    if (t === 4.5) {
      assert.equal(on.length, 24)
      assert.ok(on.every((p) => Math.abs(p.z) < 3.3))
      assert.ok(on.some((p) => fanOutfits.includes(p.outfit)))
    }
    if (t > 5.51) assert.equal(on.length, 0)
  }
  assert.equal(mostOff, 24)
  assert.equal(mostOn, 24)
  const normal = people(flow, 90, 90, 2099)
  assert.ok(normal.every((p) => !fanOutfits.includes(p.outfit)))
  assert.equal(people(flow, 93.5, 90, 2099).filter((p) => p.role === 'board').length, 10)
})

test('upgrades, fare changes and paused edits update the same platform without a train visit', () => {
  const s = newGame()
  const flow = stationFlow(0)
  function count(time) {
    let n = 0
    flow.update(time, null, metrics(s).byStop.central)
    flow.draw(time, () => n++, true)
    return n
  }
  const initial = count(0)
  s.stops.find((p) => p.id === 'central').upgraded = true
  count(1)
  const upgraded = count(3)
  assert.ok(upgraded > initial)
  s.fare = 5
  count(4)
  assert.ok(count(7) < initial)
  flow.update(10, null, 0)
  assert.equal(people(flow, 100, null, 0).length, 0)
})
