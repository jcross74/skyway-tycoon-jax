import test from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { stationFlow, updatePassengers } from '../src/passengers.js'
import { railLevel, railScale } from '../src/guideways.js'
import { platformHeight, treadDepth, flightLength, concourseHeight } from '../src/platform.js'

function singlePlatform(base = 0) {
  const stop = new Group()
  stop.scale.set(railScale, 1, railScale)
  stop.userData.concourse = base
  stop.userData.flow = stationFlow(0)
  const w = {
    scale: 12,
    w: 900,
    h: 600,
    screen: () => ({ x: 300, y: 300 }),
    stations: new Map([['central', stop]]),
    ridership: { byStop: { central: 200 }, fansByStop: {} },
  }
  return (clock) => {
    w.clock = clock
    w.trains = clock < 5.74 ? [{ stop: 'central', platformSide: 1, doorTime: clock }] : []
    updatePassengers(w)
    return w.walkers.filter((p) => p.position.z > 0)
  }
}

test('both flights alternate contact feet at tread edges, including the shortened flight over roads', () => {
  for (const base of [0, concourseHeight]) {
    const step = singlePlatform(base)
    const seen = new Set()
    for (let i = 0; i < 560; i++)
      for (const walker of step(i / 10)) {
        const { motion: m } = walker.userData
        assert.ok(m.stride >= 0 && m.stride <= 1 && m.phase >= 0 && m.phase < 1)
        assert.equal(walker.position.y, railLevel(m.y))
        if (!m.slope) {
          if (m.stairBlend > 0 && m.stairBlend < 1) seen.add('blend')
          continue
        }
        const up = m.slope > 0,
          upper = m.y > platformHeight / 2
        seen.add([m.slope, upper].join('/'))
        assert.equal(m.stride, 1)
        assert.equal(m.stairBlend, 1)
        const x = walker.position.x / railScale
        const length = !upper && base ? 15 * treadDepth : flightLength
        const high = upper ? -31 : -3
        const d = up ? length - Math.abs(x - high) : Math.abs(x - high)
        assert.ok(Math.abs(m.entered - d) < 1e-6)
        assert.ok(Math.abs(m.remaining + d - length) < 1e-6)
        const expected = d / treadDepth + Number(!upper && up && !!base)
        const error = m.phase - expected / 2
        assert.ok(Math.abs(error - Math.round(error)) < 1e-6)
        assert.ok(m.floor <= m.ceiling)
      }
    assert.equal(seen.size, 5)
  }
})

test('boarders turn toward the door before moving and blend through a stationary pose', () => {
  const step = singlePlatform()
  step(0)
  const rider = (t) => {
    const w = step(t).find((w) => ['waiting', 'board'].includes(w.userData.role))
    return { pos: w.position.clone(), yaw: w.rotation.y, stride: w.userData.motion.stride }
  }
  const before = rider(1.75),
    start = rider(1.99),
    first = rider(2.01),
    walk = rider(2.35),
    stop = rider(4.5)
  assert.equal(before.stride, 0)
  assert.ok(Math.abs(Math.sin(start.yaw - before.yaw)) > 0.2)
  assert.ok(start.pos.distanceTo(first.pos) < 0.01)
  assert.ok(Math.abs(Math.sin(first.yaw - start.yaw)) < 0.06)
  assert.ok(first.stride > 0 && first.stride < 1)
  assert.equal(walk.stride, 1)
  assert.equal(stop.stride, 0)
  assert.deepEqual(rider(4.5), stop)
})

for (const headway of [15, 47])
  test(`a full platform keeps space on the stairs and exit aisle at ${headway}s headways`, () => {
    const flow = stationFlow(0)
    for (let i = 0; i < 1900; i++) {
      const time = i / 10
      const opening = time % headway < 5.74 ? time - (time % headway) : null
      flow.update(time, opening, 5000, 0, 0, null)
      if (time % headway === 0) assert.ok(flow.exchange.off > 0)
      const riders = []
      flow.draw(time, (p, style, role) => {
        if (p.z <= 0 || role === 'platform') return
        for (const q of riders) {
          const d2 = (p.x - q.x) ** 2 + (p.z - q.z) ** 2 + (p.y - q.y) ** 2
          assert.ok(d2 > 1.05 ** 2, 'Maintain a shoulder width at ' + time)
        }
        riders.push(p)
      })
    }
  })
