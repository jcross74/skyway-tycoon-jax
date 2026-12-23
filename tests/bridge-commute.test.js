import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { addBridges } from '../src/bridges.js'
import { bridgeTraffic } from '../src/bridgeTraffic.js'

const geo = JSON.parse(readFileSync(new URL('../public/geo.json', import.meta.url), 'utf8'))
const spans = addBridges(null, geo)

// Measure movement through midspan, excluding wraparound on the approaches.
function crossings(peak, gameTraffic = 0) {
  const sim = bridgeTraffic(spans)
  sim.update(0, peak, false, null, gameTraffic)
  const counts = new Map()
  for (let i = 0; i < 90; i++) {
    const before = sim.cars.map((car) => car.offset)
    sim.update(0.2, peak, false, null, gameTraffic)
    sim.cars.forEach((car, j) => {
      const { offset, total, route } = car
      if (!car.visible || Math.abs(offset - before[j]) > total / 2) return
      if (offset < total / 2 === before[j] < total / 2) return
      const start = route[0].a[0]
      const bridge = route[0].singleDirection ? 'Acosta' : start
      // Fuller Warren's eastern approach is closer to the core.
      const inbound = start === -1640 ? offset > before[j] : offset < before[j]
      if (!counts.has(bridge)) counts.set(bridge, { inbound: 0, outbound: 0 })
      counts.get(bridge)[inbound ? 'inbound' : 'outbound']++
    })
  }
  assert.equal(counts.size, 5)
  return counts
}

test('cars cross midspan toward downtown in the morning and away in the evening', () => {
  for (const [peak, direction] of [
    ['morning', 'inbound'],
    ['evening', 'outbound'],
  ]) {
    for (const [bridge, count] of crossings(peak)) {
      const counter = peak === 'morning' ? count.outbound : count.inbound
      assert.ok(counter > 0 && count[direction] > 1.4 * counter, String(bridge))
    }
  }
})

test('Jaguars fans cross Hart and Mathews toward EverBank, then leave on top of evening traffic', () => {
  const midday = crossings(null)
  const arriving = crossings(null, 1)
  const rush = crossings('evening')
  const departing = crossings('evening', -1)
  for (const [bridge, usual] of midday) {
    const pm = rush.get(bridge)
    const before = arriving.get(bridge)
    const after = departing.get(bridge)
    if (bridge === 2568 || bridge === 2481) {
      assert.ok(before.inbound > usual.inbound * 2)
      assert.equal(before.outbound, usual.outbound)
      assert.ok(after.outbound > pm.outbound * 1.3)
      assert.equal(after.inbound, pm.inbound)
    } else {
      assert.deepEqual(before, usual)
      assert.deepEqual(after, pm)
    }
  }
})

test('bridge fan traffic builds progressively and holds a followed car through the end of a wave', () => {
  const sim = bridgeTraffic(spans)
  const active = () => sim.cars.filter((car) => car.visible)
  sim.update(0)
  const usual = active().length
  sim.update(1, null, false, null, 0.5)
  const partial = active().length
  sim.update(1, null, false, null, 1)
  assert.ok(usual < partial && partial < active().length)
  const tracked = active().find((car) => car.fanOnly)
  tracked.tracked = true
  const paused = active()
  sim.update(0)
  assert.deepEqual(active(), paused)
  sim.update(1)
  assert.equal(active().length, usual + 1)
  assert.ok(tracked.visible)
  tracked.tracked = false
  sim.update(1)
  assert.equal(active().length, usual)
})

test('commuter slots retain spacing, grade and direction across a pause and a change of peak', () => {
  const sim = bridgeTraffic(spans)
  const extras = () => sim.cars.filter((car) => car.commuter && car.visible)
  sim.update(0, null)
  assert.equal(extras().length, 0)
  sim.update(1, 'morning')
  const partial = extras().length
  sim.update(5, 'morning')
  assert.ok(partial > 0 && partial < extras().length)
  const tracked = extras()[0]
  tracked.tracked = true
  const paused = sim.cars.map((car) => ({ ...car }))
  sim.update(0, 'evening')
  assert.deepEqual(sim.cars, paused)
  sim.update(6, 'evening')
  assert.ok(tracked.visible)
  sim.cars.forEach((car, i) => {
    const { dir, speed, offset, total } = paused[i]
    const travelled = ((car.offset - offset) * dir + total) % total
    assert.ok(Math.abs(travelled - speed * 6) < 1e-6)
    assert.equal(car.dir, dir)
    assert.ok(car.y > 0 && car.y < 43 && Number.isFinite(car.grade))
  })
  const routes = new Set(sim.cars.map((car) => car.route))
  assert.equal(routes.size, 6)
  for (const route of routes) {
    const cars = sim.cars.filter((car) => car.route === route)
    if (route[0].singleDirection) assert.ok(cars.every((car) => car.dir === cars[0].dir))
    for (let i = 0; i < route[0].lanes; i++) {
      const lane = cars.filter((car) => car.lane === i).sort((a, b) => a.offset - b.offset)
      lane.forEach((car, j) => {
        const next = lane[(j + 1) % lane.length]
        assert.ok((next.offset - car.offset + car.total) % car.total > 20)
      })
    }
  }
  tracked.tracked = false
  sim.update(6, null)
  assert.equal(extras().length, 0)
})
