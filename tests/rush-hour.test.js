import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advanceTime,
  commuteWeight,
  metrics,
  newGame,
  proposals,
  recover,
  secondsPerDay,
  serviceClock,
  survey,
} from '../src/game.js'
import { stationFlow } from '../src/passengers.js'
import { platformHeight } from '../src/platform.js'
import { makeService, servicePose } from '../src/world.js'
import { fanOutfits } from '../src/riders.js'

const base = newGame()
const site = (id) => proposals.find((p) => p.id === id)
const station = (id) => base.stops.find((s) => s.id === id) || site(id)

test('clock follows the weekday schedule, including fractional frames, pauses and rollovers', () => {
  const s = newGame()
  assert.deepEqual(serviceClock(s), { minutes: 420, peak: 'morning' })
  for (let i = 0; i < 360; i++) advanceTime(s, 0.05)
  assert.deepEqual(serviceClock(s), { minutes: 600, peak: null })
  advanceTime(s, 36)
  assert.deepEqual(serviceClock(s), { minutes: 960, peak: 'evening' })
  const paused = structuredClone(s)
  assert.equal(advanceTime(s, 0), false)
  assert.deepEqual(s, paused)
  const profit = metrics(s).profit
  assert.equal(advanceTime(s, 18.25), true)
  assert.equal(s.earnings, Math.round(profit / 30))
  assert.equal(s.day, 1)
  assert.deepEqual(serviceClock(s), { minutes: 422, peak: null })
  for (const day of [1, 2, 8, 9]) {
    assert.equal(serviceClock({ day, elapsed: 10 }).peak, null)
    assert.equal(serviceClock({ day, elapsed: 63 }).peak, null)
  }
  advanceTime(s, 2 * secondsPerDay)
  assert.equal(s.day, 3)
  assert.equal(serviceClock(s).peak, 'morning')
})

test('old saves start at opening time and new saves retain the actual service minute', () => {
  const s = newGame()
  delete s.elapsed
  const restored = recover(JSON.stringify(s))
  assert.equal(restored.elapsed, 0)
  advanceTime(restored, 61.2)
  assert.deepEqual(recover(JSON.stringify(restored)), restored)
  assert.equal(serviceClock(restored).peak, 'evening')
  assert.equal(recover(JSON.stringify({ ...restored, elapsed: 1000 })).elapsed, 0)
})

function visit(stop, peak, served, fans = 0) {
  const group = stationFlow(0)
  const direction = commuteWeight(stop) * (peak === 'morning' ? 1 : peak === 'evening' ? -1 : 0)
  group.update(0, 0, served, fans, direction)
  const riders = []
  group.draw(3.5, (p, outfit, role) => riders.push({ ...p, outfit, role }))
  const off = riders.filter((p) => p.role === 'leave' && p.y >= platformHeight).length
  const on = riders.filter((p) => p.role === 'board').length
  assert.deepEqual(group.exchange, { off, on })
  return {
    off,
    on,
    platform: riders.filter((p) => p.role === 'platform').length,
    fans: riders.filter((p) => fanOutfits.includes(p.outfit)).length,
  }
}

test('the visible downtown flow reverses after work and the neighborhoods run the other way', () => {
  const { byStop } = metrics(base)
  for (const id of [
    'central',
    'johnson',
    'rosa',
    'eastbay',
    'riverplace',
    'kings',
    'lavilla',
    'fivepoints',
    'eighth',
    'avondale',
    'brooklyn',
  ]) {
    const stop = station(id),
      served = byStop[id] ?? stop.demand
    const am = visit(stop, 'morning', served),
      pm = visit(stop, 'evening', served)
    const mid = visit(stop, null, served)
    assert.equal(am.off, pm.on, id)
    assert.equal(am.on, pm.off, id)
    assert.equal(mid.on, mid.off, id)
    const office = ['central', 'johnson', 'rosa', 'eastbay', 'riverplace'].includes(id)
    assert.ok(office ? am.off > am.on : am.on > am.off, id)
    assert.ok(office ? am.platform < pm.platform : am.platform > pm.platform, id)
  }
})

test('peak changes do not interrupt boarding or create new daily revenue', () => {
  const s = newGame()
  const m = metrics(s),
    group = stationFlow(0)
  const served = m.byStop.central
  group.update(0, 0, served, 0, 1)
  const first = { ...group.exchange }
  group.update(3, 0, served, 0, -1)
  assert.deepEqual(group.exchange, first)
  group.update(6, null, served, 0, -1)
  assert.equal(group.exchange, null)
  group.update(60, 60, served, 0, -1)
  assert.deepEqual(group.exchange, { off: first.on, on: first.off })
  advanceTime(s, 60)
  assert.deepEqual(metrics(s), m)
  assert.equal(s.earnings, 0)
})

test('game-day crowds keep their own demand and the first shuttle can be several days away', () => {
  const s = survey(newGame(), 'central', site('stadium'), [], 'elevated', () => false).next
  const game = metrics({ ...s, day: 6 })
  const am = visit(site('stadium'), 'morning', game.byStop.stadium, game.fansByStop.stadium)
  assert.ok(am.fans > 0)
  assert.deepEqual(am, visit(site('stadium'), 'evening', game.byStop.stadium, game.fansByStop.stadium))
  const route = makeService(s, ['central', 'stadium'])
  const early = -6 * secondsPerDay
  const wrapped = early + 2 * route.time * Math.ceil(-early / (2 * route.time))
  assert.deepEqual(servicePose(route, early), servicePose(route, wrapped))
})
