import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advanceDay,
  advanceTime,
  bounds,
  checkGoals,
  commuteWeight,
  customStop,
  get,
  metrics,
  newGame,
  proposals,
  recover,
  secondsPerDay,
  survey,
  trainCost,
} from '../src/game.js'
import { campuses, itineraries, levels, requiredLevel, routeAward } from '../src/metro.js'

const site = (id) => proposals.find((p) => p.id === id)
const dry = () => false
function build(s, from, id) {
  // Price the entire Mathews crossing as water to stress the budget.
  const plan = survey(s, from, site(id), [], 'elevated', (p) => id === 'university' && p !== site(id))
  assert.equal(plan.error, undefined, id + ' ' + plan.error)
  assert.ok(s.cash >= plan.price, id)
  Object.assign(s, plan.next)
  return checkGoals(s)
}
function fleet(s, n) {
  const cost = (n - s.trains) * trainCost
  assert.ok(cost <= s.cash)
  s.cash -= cost
  s.trains = n
  checkGoals(s)
}
test('from the initial budget to Regency, JU and UNF through operating revenue and grants', () => {
  const s = newGame()
  const connect = (route, start, end) => {
    const ids = itineraries[route]
    for (let i = ids.indexOf(start) + 1; i <= ids.indexOf(end); i++) build(s, ids[i - 1], ids[i])
  }
  connect('regency', 'central', 'mathews')
  advanceTime(s, secondsPerDay * 3 - 0.5)
  assert.equal(s.metroLevel, 0)
  assert.equal(s.bestDay, 8000)
  assert.equal(s.fareCents, 3200000)
  const before = s.grants
  advanceTime(s, 0.5)
  assert.equal(s.grants, before + levels[1].grant)
  assert.equal(s.metroLevel, 1)
  fleet(s, 8)
  connect('regency', 'mathews', 'arlingtonrd')
  advanceTime(s, secondsPerDay * 5)
  assert.equal(s.metroLevel, 2)
  connect('regency', 'arlingtonrd', 'regency')
  connect('arlington', 'university', 'ju')
  assert.deepEqual(s.completedMetro, ['regency', 'arlington'])
  fleet(s, 12)
  advanceTime(s, secondsPerDay * 6)
  assert.equal(s.metroLevel, 3)
  connect('southeast', 'regency', 'towncenter')
  assert.ok(get(s, 'unf'))
  assert.ok(s.cash > 0)
  assert.deepEqual(s.completedMetro, ['regency', 'arlington', 'southeast'])
  const again = recover(JSON.stringify(s))
  assert.deepEqual(again, s)
  advanceDay(again)
  assert.deepEqual(checkGoals(again), [])
  assert.equal(again.grants, s.grants)
})
test('both milestones are required and progress survives expenses and reduced ridership', () => {
  const s = newGame()
  advanceTime(s, secondsPerDay * 10)
  assert.ok(s.fareCents > levels[1].fares * 100)
  assert.equal(s.metroLevel, 0)
  build(s, 'central', 'arena')
  build(s, 'arena', 'stadium')
  advanceDay(s)
  assert.equal(s.metroLevel, 1)
  const best = s.bestDay,
    fares = s.fareCents
  s.fare = 0
  s.trains = 1
  advanceDay(s)
  assert.equal(s.bestDay, best)
  assert.equal(s.fareCents, fares)
  assert.equal(s.metroLevel, 1)
})
test('locked stations, custom stops and control points obey the same boundary', () => {
  const s = newGame()
  build(s, 'central', 'mathews')
  const p = site('university')
  for (const [end, via] of [
    [p, []],
    [customStop(s, p), []],
    [site('stadium'), [p]],
  ]) {
    const plan = survey(s, 'mathews', end, via, 'tunnel', dry)
    assert.equal(plan.requiredLevel, 1)
    assert.match(plan.error, /7,500.*45,000/)
    assert.ok(!plan.next)
  }
  assert.equal(requiredLevel(site('regency')), 2)
  assert.equal(requiredLevel(site('unf')), 3)
  assert.ok(proposals.every(bounds))
})
test('the college grant covers all nine campuses once, with lighter weekend demand', () => {
  const s = newGame()
  build(s, 'lavilla', 'uf-lavilla')
  const mon = metrics({ ...s, day: 3 }).byStop['uf-lavilla']
  assert.ok(metrics({ ...s, day: 1 }).byStop['uf-lavilla'] < mon * 0.5)
  s.cash = 250000000
  s.metroLevel = 3
  for (const route of ['north', 'west', 'south', 'arlington', 'southeast']) {
    const line = itineraries[route]
    for (let i = 1; i < line.length; i++) {
      if (!get(s, line[i])) build(s, line[i - 1], line[i])
    }
  }
  assert.ok(!s.completedMetro.includes('campuses'))
  assert.equal(campuses.length, 9)
  for (const id of campuses) assert.ok(commuteWeight(site(id)) > 0)
  const events = build(s, 'rosa', 'waters')
  assert.ok(events.some((e) => e.title.includes('Colleges') && e.reward === routeAward))
  assert.equal(s.completedMetro.length, 7)
  assert.deepEqual(checkGoals(s), [])
})
test('legacy saves keep their stops, grants and cash and begin a new ledger', () => {
  const s = newGame()
  build(s, 'central', 'stadium')
  advanceDay(s)
  for (const key of ['bestDay', 'metroLevel', 'fareCents', 'completedMetro']) delete s[key]
  const restored = recover(JSON.stringify(s))
  assert.equal(restored.cash, s.cash)
  assert.deepEqual(restored.stops, s.stops)
  assert.equal(restored.grants, s.grants)
  assert.equal(restored.fareCents, 0)
  assert.deepEqual(restored.completedMetro, [])
  advanceDay(restored)
  assert.ok(restored.fareCents > 0)
})
