import assert from 'node:assert/strict'
import test from 'node:test'
import { accessCost, checkGoals, get, newGame, proposals, survey } from '../src/game.js'
import { upgradeForecast } from '../src/advice.js'
import { projectForecast } from '../src/project-forecast.js'
import { awardStops, closeServiceDay, levels, regionalGoal } from '../src/metro.js'
import { buildView } from '../src/build-camera.js'
import { cityPlanner } from '../src/routing.js'
import { geo, isWater } from './shoreline.js'

const streets = cityPlanner(geo, newGame(), isWater)
const price = (s, from, id) => survey(s, from, proposals.find(p => p.id === id), [], 'elevated', isWater, streets)

test('the opening balance and grant gap match the road-aligned Brooklyn route', () => {
  const city = newGame()
  const q = price(city, 'lavilla', 'brooklyn')
  const before = structuredClone(q.next)
  const result = projectForecast(q.next, q.metrics)
  assert.equal(result.balance, 21_550_000)
  assert.equal(result.grant, 0)
  assert.equal(result.label, '1,715 more riders for $8M')
  assert.equal(result.goal.value, 5785)
  assert.deepEqual(q.next, before)

  const next = price(q.next, 'brooklyn', 'fivepoints').next
  const stop = get(next, 'fivepoints')
  const forecast = projectForecast({ ...next, cash: next.cash - accessCost }, upgradeForecast(next, stop))
  assert.equal(forecast.grant, 8_000_000)
  assert.equal(forecast.balance, 25_543_000)
  assert.equal(next.step, 0)
  stop.upgraded = true
  next.cash -= accessCost
  checkGoals(next)
  assert.equal(next.cash, forecast.balance)
  assert.equal(next.step, 1)
})

test('a stadium award cannot pay the up-front cost or be collected in a preview', () => {
  const city = newGame()
  const arena = price(city, 'central', 'arena').next
  const q = price(arena, 'arena', 'stadium')
  const before = structuredClone(q.next)
  const forecast = projectForecast(q.next, q.metrics)
  assert.ok(forecast.grant >= 4_000_000)
  assert.deepEqual(q.next, before)
  const short = projectForecast({ ...q.next, cash: -1 }, q.metrics)
  assert.equal(short.grant, 0)
  assert.equal(short.shortfall, 1)
  checkGoals(q.next)
  assert.equal(q.next.cash, forecast.balance)
})

test('the stadium forecast separates the last neighborhood award from the venue bonus', () => {
  let s = newGame()
  for (const [from, id] of [
    ['lavilla', 'brooklyn'], ['brooklyn', 'fivepoints'], ['fivepoints', 'avondale'],
    ['rosa', 'main'], ['sanmarco', 'square'], ['central', 'arena'],
  ]) {
    s = price(s, from, id).next
    checkGoals(s)
  }
  const q = price(s, 'arena', 'stadium')
  const forecast = projectForecast(q.next, q.metrics)
  assert.equal(forecast.label, 'Neighborhoods served')
  assert.equal(forecast.grant, 12_000_000)
  assert.deepEqual(forecast.awards.map(g => g.reward), [4_000_000, 8_000_000])
  assert.ok(q.metrics.unserved > 0)
})

test('after the city win the HUD follows service receipts, then outstanding routes', () => {
  const s = { ...newGame(), step: 4 }
  const first = regionalGoal(s)
  assert.equal(first.title, 'Arlington · fares')
  assert.equal(first.value, 0)
  s.cash = 50_000_000
  closeServiceDay(s, 15598)
  assert.equal(regionalGoal(s).value, 31196)
  closeServiceDay(s, 15598)
  assert.equal(regionalGoal(s).route, 'regency')
  s.fareCents = 15_000_000
  s.bestDay = 10500
  assert.equal(regionalGoal(s).tickets, false)
  for (let i = 0; i < levels.length - 1; i++) {
    s.metroLevel = i
    assert.equal(regionalGoal(s).tier, levels[i + 1])
  }
  s.metroLevel++
  s.completedMetro = Object.keys(awardStops).filter(id => id !== 'campuses')
  assert.equal(regionalGoal(s).route, 'campuses')
  assert.equal(regionalGoal(s).value, 9)
  s.completedMetro.push('campuses')
  assert.equal(regionalGoal(s), null)
})

test('station markers and the entire curved line fit between panels in portrait and landscape', () => {
  const path = price(newGame(), 'lavilla', 'brooklyn').path
  for (const [w, h, left, right, top, bottom] of [
    [320, 568, 0, 320, 107, 199],
    [390, 844, 0, 390, 107, 332],
    [844, 390, 336, 792, 78, 340],
    [1366, 768, 350, 1314, 64, 690],
  ]) {
    for (const rotation of [-0.65, 0, 1.25]) {
      const pitch = 0.56
      const view = buildView({ w, h, rotation, pitch }, path, 1, { left, right, top, bottom })
      for (const [i, p] of path.entries()) {
        const x = p.x - view.x, z = p.z - view.z
        const px = w / 2 + view.scale * (Math.cos(rotation) * x - Math.sin(rotation) * z)
        const py = h / 2 + view.scale * (Math.sin(pitch) * (Math.sin(rotation) * x + Math.cos(rotation) * z)
          - Math.cos(pitch) * (i === path.length - 1 ? 1 : 23))
        assert.ok(px > left + 15 && px < right - 15)
        assert.ok(py > top + 15 && py < bottom - 15)
      }
    }
  }
})
