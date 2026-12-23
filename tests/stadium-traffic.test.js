import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createTraffic, onBayStreet } from '../src/traffic.js'
import { stadiumCenter } from '../src/commuters.js'
import { distance, eventIn, gameTraffic, newGame, recover, serviceClock } from '../src/game.js'

const { roads } = JSON.parse(readFileSync(new URL('../public/geo.json', import.meta.url), 'utf8'))

test('the two surges follow the home calendar and restore from the saved minute without a stadium station', () => {
  const city = newGame()
  city.day = eventIn(city)
  const load = (h, m = 0) => gameTraffic({ ...city, elapsed: 6 * (h - 7) + m / 10 })
  assert.equal(load(10), 0)
  assert.ok(load(10, 30) > 0 && load(10, 30) < load(12))
  assert.equal(load(12), 1)
  assert.ok(load(12, 45) < 1 && load(12, 45) > 0)
  assert.equal(load(13), 0)
  assert.equal(load(16, 15), 0)
  assert.equal(load(16, 30), -1)
  assert.ok(load(18) > -1 && load(18) < 0)
  assert.equal(load(18, 45), 0)
  for (const delta of [-1, 0, 1, 7, 14]) {
    for (const [elapsed, expected] of [
      [30, 1],
      [60, -1],
    ]) {
      const state = recover(JSON.stringify({ ...city, day: city.day + delta, elapsed }))
      assert.equal(gameTraffic(state), delta % 14 ? 0 : expected)
    }
  }
})

// Count only cars moving through the 600 m boundary that were on the road
// both before and after the step. No credit for spawning or disappearing.
function drive(day, low) {
  const sim = createTraffic(roads, low)
  const baseline = sim.cars.length
  const counts = { pre: [0, 0], post: [0, 0] }
  const inside = (car) => distance(car, stadiumCenter) < 600
  const bay = {}
  for (let i = 0; i < 720; i++) {
    const city = { day, elapsed: i / 10 }
    const { minutes, peak } = serviceClock(city)
    const fans = gameTraffic(city, minutes)
    const window =
      minutes >= 600 && minutes < 780 ? counts.pre : minutes >= 975 && minutes < 1125 ? counts.post : null
    const before = window && sim.cars.map((car) => [car, inside(car)])
    sim.update(0.1, peak, false, undefined, fans)
    if (window)
      for (const [car, wasInside] of before) {
        if (car.visible && wasInside !== inside(car)) window[wasInside ? 1 : 0]++
      }
    if (i === 300 || i === 600) {
      const lane = sim.cars.filter(onBayStreet)
      const arriving = lane.filter((c) => Math.cos(c.yaw) > 0).length
      bay[i === 300 ? 'pre' : 'post'] = [arriving, lane.length - arriving]
    }
    if (i === 420) assert.equal(sim.cars.length, baseline)
  }
  assert.ok(sim.cars.every((car) => !car.fan))
  return { counts, bay }
}

for (const low of [false, true]) {
  test(
    'EverBank arrivals and departures outweigh the ordinary commute on the Jacksonville map, low graphics ' +
      low,
    () => {
      const game = drive(6, low),
        ordinary = drive(5, low)
      for (const [period, direction] of [
        ['pre', 0],
        ['post', 1],
      ]) {
        const crossing = game.counts[period]
        assert.ok(crossing[direction] > 2 * ordinary.counts[period][direction])
        assert.ok(crossing[direction] > 2 * crossing[1 - direction])
        const lane = game.bay[period]
        assert.ok(lane[direction] > 2 * lane[1 - direction] && lane[1 - direction] > 0)
      }
    },
  )
}

test('fans stay on the road while the camera follows them and remain still on pause', () => {
  const sim = createTraffic(roads)
  sim.update(0, null, false, null, 1)
  const [driver, passing] = sim.cars.filter((c) => c.fan && onBayStreet(c))
  driver.tracked = true
  const paused = sim.cars.map((car) => ({ ...car }))
  sim.update(0)
  assert.deepEqual(sim.cars, paused)
  const x = driver.x
  sim.update(1, null, false, (car) => car === passing)
  assert.ok(driver.visible && passing.visible && driver.x > x)
  sim.update(1)
  assert.ok(!passing.visible && driver.visible)
  driver.tracked = false
  sim.update(1)
  assert.ok(sim.cars.every((c) => !c.fan))
})
