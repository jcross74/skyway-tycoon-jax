import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createTraffic } from '../src/traffic.js'
import { newGame, serviceClock } from '../src/game.js'
import { downtown } from '../src/commuters.js'

const road = (type, ...points) => [type, false, points]
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

test('weekday drivers cross into downtown in the morning and head out in the evening', () => {
  const { roads } = JSON.parse(readFileSync(new URL('../public/geo.json', import.meta.url), 'utf8'))
  for (const low of [false, true]) {
    const sim = createTraffic(roads, low)
    const baseline = sim.cars.length
    const counts = { morning: [0, 0], midday: [0, 0], evening: [0, 0] }
    const inside = (car) => distance(car, downtown) <= 1000
    for (let i = 0; i < 720; i++) {
      const { peak } = serviceClock({ day: 0, elapsed: i / 10 })
      const bucket = counts[peak ?? 'midday']
      // Only count actual movement across the boundary by a continuing driver.
      const before = sim.cars.map((car) => [car, inside(car)])
      sim.update(0.1, peak)
      for (const [car, wasInside] of before) {
        if (car.visible && wasInside !== inside(car)) bucket[wasInside ? 1 : 0]++
      }
      if (i === 300) assert.equal(sim.cars.length, baseline)
    }
    const { morning, midday, evening } = counts
    assert.ok(morning[0] > 1.3 * morning[1] && morning[1] > 0)
    assert.ok(evening[1] > 1.3 * evening[0] && evening[0] > 0)
    assert.ok(Math.max(...midday) < Math.min(...midday) * 1.3)
    assert.ok(sim.cars.length > baseline)
    sim.update(4, serviceClock({ day: 1, elapsed: 4 }).peak)
    assert.equal(sim.cars.length, baseline)
  }
})

test('street commuters keep driving through a close-up and stay put when paused', () => {
  const sim = createTraffic([road('primary', [-1700, -250], [-500, -250])])
  sim.update(0, 'evening')
  const extra = sim.cars.filter((car) => car.commuter)
  assert.ok(extra.length > 1 && extra.every((car) => Math.cos(car.yaw) < 0))
  const [tracked, passing] = extra
  tracked.tracked = true
  const paused = sim.cars.map((car) => ({ ...car }))
  sim.update(0)
  assert.deepEqual(sim.cars, paused)
  const { x } = passing
  sim.update(4, null, false, (car) => car === passing)
  assert.ok(passing.visible && passing.x !== x)
  sim.update(1)
  assert.ok(!passing.visible && tracked.visible)
  tracked.tracked = false
  sim.update(1)
  assert.ok(sim.cars.every((car) => !car.commuter))
})

test('street traffic uses right-hand lanes and travels at class speeds in meters per second', () => {
  for (const [type, mph] of Object.entries({
    minor: 20,
    tertiary: 25,
    secondary: 30,
    primary: 35,
    trunk: 45,
    motorway: 60,
  })) {
    const sim = createTraffic([road(type, [-500, 0], [500, 0])])
    const straight = sim.cars.filter((c) => Math.abs(c.x) < 220)
    assert.ok(straight.some((c) => c.z > 0) && straight.some((c) => c.z < 0))
    const before = straight.map((c) => ({ ...c }))
    sim.update(1)
    straight.forEach((car, i) => {
      assert.equal(car.road, type)
      assert.ok(Math.abs(distance(car, before[i]) - mph * 0.44704) < 0.01)
      assert.ok((car.x - before[i].x) * car.z > 0)
      assert.ok(Math.cos(car.yaw) * car.z > 0)
    })
  }
})

test('turns and the return trip are continuous, and the vehicles persist across a pause', () => {
  const sim = createTraffic([road('secondary', [-200, 0], [0, 0], [0, 200])])
  const car = sim.cars[0],
    before = { ...car }
  sim.update(0)
  assert.deepEqual(car, before)
  let slowCorner = false,
    southbound = false,
    westbound = false
  for (let i = 0; i < 1800; i++) {
    const { x, z, yaw, speed } = car
    sim.update(1 / 15)
    assert.equal(car, sim.cars[0])
    assert.ok(distance(car, { x, z }) <= 13.42 / 15)
    assert.ok(Math.abs(car.speed - speed) < 0.5)
    assert.ok(Math.cos(car.yaw - yaw) > 0.97)
    if (Math.hypot(car.x, car.z) < 8 && car.speed < 7) slowCorner = true
    if (car.z > 30 && Math.sin(car.yaw) < -0.99 && car.x < 0) southbound = true
    if (car.x < -30 && Math.cos(car.yaw) < -0.99 && car.z < 0) westbound = true
  }
  assert.ok(slowCorner && southbound && westbound)
})

test('crossing streets slow competing cars even when the map has no intersection vertex', () => {
  const sim = createTraffic([road('secondary', [-200, 0], [200, 0]), road('primary', [0, -200], [0, 200])])
  const horizontal = sim.cars.filter((c) => c.road === 'secondary')
  const vertical = sim.cars.filter((c) => c.road === 'primary')
  let crossed = false,
    braked = false
  for (let i = 0; i < 1800; i++) {
    sim.update(1 / 20)
    for (const car of horizontal) {
      if (Math.abs(car.x) < 5) {
        assert.ok(car.speed < 12)
        crossed = true
      }
      if (Math.abs(car.x) < 25 && car.braking) braked = true
      for (const other of vertical) assert.ok(distance(car, other) > 7)
    }
  }
  assert.ok(crossed && braked)
})

test('railways, bridge decks, and zero-length segments do not spawn street cars', () => {
  const sim = createTraffic([
    road('rail', [0, 0], [500, 0]),
    [
      'primary',
      true,
      [
        [0, 0],
        [900, 0],
      ],
    ],
    road('minor', [120, 84], [120, 84]),
  ])
  sim.update(5)
  assert.deepEqual(sim.cars, [])
})

test('the Jacksonville network serves both streets by LaVilla and reduces the fleet on low graphics', () => {
  const { roads } = JSON.parse(readFileSync(new URL('../public/geo.json', import.meta.url), 'utf8'))
  const station = newGame().stops.find((s) => s.id === 'lavilla')
  const full = createTraffic(roads),
    low = createTraffic(roads, true)
  assert.ok(low.cars.length >= 500 && low.cars.length < full.cars.length && full.cars.length <= 1500)
  for (const sim of [full, low]) {
    const nearby = sim.cars.filter((c) => distance(c, station) < 80)
    assert.ok(nearby.some((c) => c.road === 'secondary'))
    assert.ok(nearby.some((c) => c.road === 'primary'))
    const initial = sim.cars.map((c) => ({ x: c.x, z: c.z }))
    sim.update(0.25)
    sim.cars.forEach((c, i) => {
      assert.ok(Number.isFinite(c.yaw))
      assert.ok(distance(c, initial[i]) < 6.71)
    })
  }
})
