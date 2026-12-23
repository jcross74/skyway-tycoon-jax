import test from 'node:test'
import assert from 'node:assert/strict'
import { advice, fareForecast } from '../src/advice.js'
import { itineraries } from '../src/metro.js'
import { cityPlanner } from '../src/routing.js'
import { geo, isWater } from './shoreline.js'
import {
  accessCost,
  advanceDay,
  checkGoals,
  customStop,
  districts,
  get,
  metrics,
  newGame,
  proposals,
  recover,
  survey,
  targets,
  trainCost,
} from '../src/game.js'

const site = (id) => proposals.find((p) => p.id === id)
const streets = cityPlanner(geo, newGame(), isWater)

function build(s, from, stop, planner) {
  const plan = survey(s, from, stop, [], 'elevated', planner ? isWater : () => false, planner)
  assert.equal(plan.error, undefined, from + ' → ' + stop.id + ' ' + plan.error)
  assert.ok(plan.price <= s.cash, stop.id + ' needs $' + plan.price + ', have $' + s.cash)
  Object.assign(s, plan.next)
  checkGoals(s)
}

// Follow the advisor until victory. The action limit catches loops.
function finishCity(s, planner) {
  const actions = []
  for (let i = 0; i < 25 && s.status === 'playing'; i++) {
    const step = advice(s, metrics(s), s.stops.at(-1))
    if (step.kind === 'link') {
      actions.push([step.from, step.stop.id])
      build(s, step.from, step.stop, planner)
    } else if (step.kind === 'upgrade') {
      actions.push(['upgrade', step.stop.id])
      assert.ok(!step.stop.upgraded && s.cash >= accessCost)
      step.stop.upgraded = true
      s.cash -= accessCost
      assert.equal(metrics(s).riders, step.count)
      checkGoals(s)
    } else if (step.kind === 'fleet') {
      actions.push(['fleet'])
      assert.ok(s.cash >= trainCost)
      s.trains++
      s.cash -= trainCost
      checkGoals(s)
    } else assert.fail('Advisor left the city campaign early for ' + step.kind)
  }
  assert.deepEqual(districts(s), targets)
  assert.equal(s.status, 'won')
  assert.equal(advice(s, metrics(s)).kind, 'metro')
  return actions
}

test('the guided first grant still follows Brooklyn and the Five Points upgrade', () => {
  const s = newGame()
  const before = structuredClone(s)
  advice(s, metrics(s))
  assert.deepEqual(s, before)
  assert.deepEqual(finishCity(s, streets).slice(0, 3), [
    ['lavilla', 'brooklyn'],
    ['brooklyn', 'fivepoints'],
    ['upgrade', 'fivepoints'],
  ])
})

test('a Memorial Park start can earn the grant without waiting for an unaffordable extension', () => {
  const s = newGame()
  build(s, 'lavilla', site('memorial'), streets)
  build(s, 'lavilla', site('brooklyn'), streets)
  build(s, 'memorial', site('avondale'), streets)
  build(s, 'rosa', site('main'), streets)
  const quote = survey(s, 'sanmarco', site('square'), [], 'elevated', isWater, streets)
  assert.ok(quote.price > s.cash && s.step === 0)
  const before = structuredClone(s)
  const first = advice(s, metrics(s), get(s, 'main'))
  assert.deepEqual(s, before)
  assert.equal(first.stop.id, 'avondale')
  assert.ok(first.count < 7500)
  assert.deepEqual(finishCity(s, streets).slice(0, 2), [
    ['upgrade', 'avondale'],
    ['upgrade', 'main'],
  ])
})

test('a $3.25 fare can still complete the mapped campaign on the starting budget and grants', () => {
  const s = newGame()
  s.fare = 3.25
  finishCity(s, streets)
  assert.ok(metrics(s).profit > 0)
})

test('higher fares leave a profitable, voluntary route to the first grant and to victory', () => {
  const s = newGame()
  s.fare = 5
  for (const [from, to] of [
    ['lavilla', 'brooklyn'],
    ['brooklyn', 'fivepoints'],
    ['fivepoints', 'avondale'],
    ['rosa', 'main'],
    ['sanmarco', 'square'],
  ]) build(s, from, site(to), streets)
  const before = structuredClone(s)
  const tip = fareForecast(s)
  assert.deepEqual(s, before)
  assert.equal(tip.reward, 8_000_000)
  assert.ok(tip.profit > 0 && tip.riders >= 7500)
  assert.ok(metrics({ ...s, fare: tip.fare + 0.25 }).riders < 7500)
  s.fare = tip.fare
  assert.equal(checkGoals(s)[0].reward, tip.reward)
  assert.equal(metrics(s).riders, tip.riders)
  assert.equal(metrics(s).profit, tip.profit)
  assert.equal(fareForecast(s), null) // Serve six neighborhoods.
  finishCity(s, streets)
  assert.equal(fareForecast(s), null)

  const final = { ...s, status: 'playing', step: 3, fare: s.fare + 0.5 }
  const victory = fareForecast(final)
  assert.equal(victory.reward, 0)
  final.fare = victory.fare
  checkGoals(final)
  assert.equal(final.status, 'won')
})

test('fare tips never suggest taking a loss or selling more seats than the fleet can carry', () => {
  const s = newGame()
  build(s, 'sanmarco', site('memorial'), streets)
  build(s, 'lavilla', site('brooklyn'), streets)
  build(s, 'memorial', site('avondale'), streets)
  assert.ok(metrics({ ...s, fare: 0.5 }).riders >= 7500)
  assert.ok(metrics({ ...s, fare: 0.5 }).profit < 0)
  assert.equal(fareForecast(s), null)
  s.trains = 4
  assert.equal(fareForecast(s), null)
})

test('continue after city victory and earn all ten regional awards on the same map and budget', () => {
  const s = newGame()
  finishCity(s, streets)
  s.status = 'playing' // Continue building
  function extend(from, id) {
    if (get(s, id)) return
    // Run service until the next grant unlocks the route or pays for it.
    for (;;) {
      const quote = survey(s, from, site(id), [], 'elevated', isWater, streets)
      if (!quote.requiredLevel) {
        assert.equal(quote.error, undefined, from + ' → ' + id + ' ' + quote.error)
        if (quote.price <= s.cash) break
      }
      assert.ok(s.day < 30, 'Stalled before ' + id)
      advanceDay(s)
      checkGoals(s)
      assert.equal(s.status, 'playing')
    }
    build(s, from, site(id), streets)
    // Keep service within eight minutes while the fleet and budget allow.
    while (s.trains < 40 && s.cash >= trainCost) {
      const m = metrics(s)
      if (!m.unserved && m.wait <= 8) break
      s.trains++
      s.cash -= trainCost
      checkGoals(s)
    }
  }
  for (const route of ['arlington', 'regency', 'southeast', 'north', 'airport', 'west', 'cecil', 'beaches', 'south']) {
    const line = itineraries[route]
    for (let i = 1; i < line.length; i++) extend(line[i - 1], line[i])
  }
  extend('lavilla', 'uf-lavilla')
  extend('rosa', 'waters')
  assert.equal(s.metroLevel, 6)
  assert.deepEqual(s.completedMetro.toSorted(), Object.keys(itineraries).sort())
  assert.ok(s.cash > 0 && metrics(s).profit > 0)
  assert.deepEqual(recover(JSON.stringify(s)), s)
})

test('Arts Market serves Riverside and lets the player continue to Avondale and win', () => {
  const s = newGame()
  build(s, 'lavilla', site('arts'))
  const actions = finishCity(s)
  assert.ok(actions.some(([from, to]) => from === 'arts' && to === 'avondale'))
  assert.equal(get(s, 'fivepoints'), undefined)
})

test('an alternate Brooklyn platform can start the route to Five Points', () => {
  const s = newGame()
  const { x, z } = site('brooklyn')
  const alternative = customStop(s, { x: x + 60, z })
  build(s, 'lavilla', alternative)
  assert.deepEqual(finishCity(s)[0], [alternative.id, 'fivepoints'])
})

test('East Bay can replace the arena approach but only the stadium satisfies the grant', () => {
  const s = newGame()
  build(s, 'central', site('eastbay'))
  assert.deepEqual(districts(s), [])
  const actions = finishCity(s)
  assert.ok(actions.some(([from, to]) => from === 'eastbay' && to === 'stadium'))
  assert.equal(get(s, 'arena'), undefined)
  assert.ok(s.stadiumGrant)
})
