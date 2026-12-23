import assert from 'node:assert/strict'
import test from 'node:test'
import { newGame, proposals, survey } from '../src/game.js'
import { makeService, servicePose } from '../src/world.js'

test('time to the platform counts down through acceleration, cruise and braking in both directions', () => {
  const line = makeService(newGame(), ['central', 'sanmarco', 'riverplace'])
  for (const { start, end, dwell, travel, ramp } of line.hops) {
    for (const [next, arrival] of [
      [end, line.stops.get(end) - dwell],
      [start, 2 * line.time - line.stops.get(start) - dwell],
    ]) {
      for (const seconds of [travel - ramp / 2, travel / 2, ramp / 2, 0.05]) {
        const pose = servicePose(line, arrival - seconds)
        assert.equal(pose.next, next)
        assert.equal(pose.stop, null)
        assert.ok(Math.abs(pose.secondsToStop - seconds) < 1e-8)
      }
      for (const elapsed of [0.05, dwell, 2 * dwell - 0.05]) {
        const pose = servicePose(line, arrival + elapsed)
        assert.equal(pose.stop, next)
        assert.equal(pose.secondsToStop, 0)
      }
    }
  }
})

test('a hidden tunnel train still reports its approach until it reaches the platform', () => {
  const stop = proposals.find(p => p.id === 'brooklyn')
  const { next } = survey(newGame(), 'lavilla', stop, [], 'tunnel', () => false)
  const line = makeService(next, ['lavilla', 'brooklyn'])
  for (const turn of [line.time, 2 * line.time]) {
    const arrival = turn - line.hops[0].dwell
    const approach = servicePose(line, arrival - 4)
    assert.equal(approach.hidden, true)
    assert.ok(Math.abs(approach.secondsToStop - 4) < 1e-8)
    const arrived = servicePose(line, arrival + 0.1)
    assert.equal(arrived.hidden, false)
    assert.equal(arrived.stop, approach.next)
    assert.equal(arrived.secondsToStop, 0)
  }
})
