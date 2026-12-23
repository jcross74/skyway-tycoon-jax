// Earn the three late-game grants without editing funds or unlocking any
// content by hand. Chrome starts each extension from the corresponding save.
import assert from 'node:assert/strict'
import {
  advanceDay,
  advanceTime,
  checkGoals,
  get,
  newGame,
  proposals,
  secondsPerDay,
  survey,
  trainCost,
} from '../src/game.js'
import { extensions, itineraries, levels } from '../src/metro.js'

export function regionalCampaign() {
  let s = newGame()
  const checkpoints = {}
  function check() {
    checkGoals(s)
    assert.notEqual(s.status, 'lost')
    if (s.status === 'won') s.status = 'playing' // Keep building
  }
  function extend(route, end) {
    let from
    for (const id of itineraries[route]) {
      if (!get(s, id)) {
        const stop = proposals.find((p) => p.id === id)
        // Stress construction costs by pricing the full span on these
        // crossings as water. The browser checks the actual shoreline.
        const wet = ['penman', 'university', 'riverview', 'capper'].includes(id)
        const plan = survey(s, from, stop, [], 'elevated', (p) => p !== stop && wet)
        assert.equal(plan.error, undefined, id)
        assert.ok(plan.price <= s.cash, 'Cannot afford ' + id)
        s = plan.next
        check()
      }
      from = id
      if (id === end) break
    }
  }
  function earn(level, trains, route) {
    while (s.trains < trains) {
      assert.ok(s.cash >= trainCost)
      s.trains++
      s.cash -= trainCost
      check()
    }
    const deadline = s.day + 15
    assert.equal(s.metroLevel, level - 1)
    while (s.metroLevel < level && s.day < deadline) {
      const before = s.grants
      advanceTime(s, secondsPerDay - 0.8)
      const evening = structuredClone(s)
      advanceTime(s, 0.8)
      if (s.metroLevel === level) {
        assert.equal(s.grants, before + levels[level].grant)
        if (route) checkpoints[route] = evening
      }
      check()
    }
    assert.equal(s.metroLevel, level)
  }
  extend('regency', 'mathews')
  earn(1, 5)
  extend('regency', 'arlingtonrd')
  earn(2, 8)
  extend('regency')
  extend('arlington')
  earn(3, 12)
  extend('southeast')
  for (const [route, trains] of [
    ['airport', 14],
    ['cecil', 18],
    ['beaches', 22],
  ]) {
    earn(extensions[route].tier, trains, route)
    extend(route)
    assert.ok(s.completedMetro.includes(route))
  }
  advanceDay(s)
  return { checkpoints, final: s }
}
